import type { Clock } from '../../common/clock';
import { ERROR_CODES } from '../../common/constants';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../common/errors';
import { calculateTotalPrice } from '../../common/money';
import { assertValidObjectId } from '../../common/validation';
import type { EventEntity, EventRepository, ReserveSeatsResult } from '../events/event.repository';
import type { BookingEntity, BookingRepository } from './booking.repository';

/**
 * Segregated event persistence contract required by BookingService (ISP/DIP).
 */
export type BookingEventStore = Pick<
  EventRepository,
  'findById' | 'findByIds' | 'reserveSeats' | 'releaseSeats'
>;

/**
 * Compact event details attached to each item returned by `GET /api/bookings/me`.
 */
export interface BookingEventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  dateTime: Date;
}

/**
 * User booking projection enriched with event summary and Clock-evaluated `canCancel` flag.
 */
export interface BookingWithEventSummary extends BookingEntity {
  event: BookingEventSummary;
  canCancel: boolean;
}

function toEventSummary(event: EventEntity): BookingEventSummary {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    dateTime: event.dateTime,
  };
}

function assertValidTicketCount(tickets: number): void {
  if (
    typeof tickets !== 'number' ||
    !Number.isFinite(tickets) ||
    !Number.isInteger(tickets) ||
    tickets < 1
  ) {
    throw new ValidationError(
      'Ticket count must be a whole number of at least 1',
      ERROR_CODES.INVALID_TICKET_COUNT,
    );
  }
}

function unwrapReservedEvent(reservation: ReserveSeatsResult): EventEntity {
  switch (reservation.status) {
    case 'reserved':
      return reservation.event;
    case 'not_found':
      throw new NotFoundError('Event not found', ERROR_CODES.EVENT_NOT_FOUND);
    case 'already_started':
      throw new ConflictError(
        'Cannot book tickets for an event that has already started',
        ERROR_CODES.EVENT_ALREADY_STARTED,
      );
    case 'insufficient_seats':
      throw new ConflictError('Not enough seats available', ERROR_CODES.INSUFFICIENT_SEATS);
  }
}

function assertCancellableBooking(booking: BookingEntity | null, userId: string): BookingEntity {
  if (!booking) {
    throw new NotFoundError('Booking not found', ERROR_CODES.BOOKING_NOT_FOUND);
  }
  if (booking.userId !== userId) {
    throw new ForbiddenError(
      'You are not authorized to cancel this booking',
      ERROR_CODES.NOT_BOOKING_OWNER,
    );
  }
  if (booking.status === 'cancelled') {
    throw new ConflictError('Booking is already cancelled', ERROR_CODES.BOOKING_ALREADY_CANCELLED);
  }
  return booking;
}

/**
 * Application service enforcing atomic ticket booking invariants and compensation rules.
 */
export class BookingService {
  constructor(
    private readonly bookingRepository: BookingRepository,
    private readonly eventRepository: BookingEventStore,
    private readonly clock: Clock,
  ) {}

  /**
   * Atomically reserves event seats and persists a confirmed booking with minor-unit total calculation.
   * Compensates by returning reserved seats if booking persistence fails.
   *
   * @param userId - Authenticated caller user id.
   * @param eventId - Target event ObjectId string.
   * @param tickets - Whole number of tickets (`>= 1`).
   * @returns Newly created confirmed booking entity.
   * @throws {ValidationError} When `eventId` is malformed (`VALIDATION_ERROR`) or `tickets` is invalid (`INVALID_TICKET_COUNT`).
   * @throws {NotFoundError} When no event matches `eventId` (`EVENT_NOT_FOUND`).
   * @throws {ConflictError} When the event has already started (`EVENT_ALREADY_STARTED`) or seats are insufficient (`INSUFFICIENT_SEATS`).
   */
  public async book(userId: string, eventId: string, tickets: number): Promise<BookingEntity> {
    assertValidObjectId(eventId, 'event');
    assertValidTicketCount(tickets);

    const now = this.clock.now();
    const reservation = await this.eventRepository.reserveSeats(eventId, tickets, now);
    const event = unwrapReservedEvent(reservation);
    const totalPrice = calculateTotalPrice(event.ticketPrice, tickets);

    try {
      return await this.bookingRepository.create({
        userId,
        eventId,
        tickets,
        pricePerTicket: event.ticketPrice,
        totalPrice,
        bookedAt: now,
        status: 'confirmed',
      });
    } catch (error) {
      await this.eventRepository.releaseSeats(eventId, tickets, now);
      throw error;
    }
  }

  /**
   * Lists all bookings owned by the caller newest-first, enriched with event summary
   * details and a deterministic `canCancel` flag evaluated against `clock.now()`.
   *
   * @param userId - Authenticated caller user id.
   * @returns Bookings owned by `userId`, ordered newest-first (`bookedAt` descending).
   * @throws {NotFoundError} When a booking references a missing event.
   */
  public async listMyBookings(userId: string): Promise<BookingWithEventSummary[]> {
    const bookings = await this.bookingRepository.findByUserId(userId);
    if (bookings.length === 0) {
      return [];
    }

    const events = await this.eventRepository.findByIds(bookings.map((b) => b.eventId));
    const eventsById = new Map(events.map((event) => [event.id, event]));
    const nowMs = this.clock.now().getTime();

    return bookings.map((booking) => {
      const event = eventsById.get(booking.eventId);
      if (!event) {
        throw new NotFoundError('Event not found', ERROR_CODES.EVENT_NOT_FOUND);
      }

      return {
        ...booking,
        event: toEventSummary(event),
        canCancel: booking.status === 'confirmed' && event.dateTime.getTime() > nowMs,
      };
    });
  }

  /**
   * Cancels a confirmed booking owned by the caller before the event starts.
   * Atomically claims status `'confirmed' -> 'cancelled'` before releasing seats, and
   * reverts the claim if seat restoration fails.
   *
   * @param userId - Authenticated caller user id (must match `booking.userId`).
   * @param bookingId - Target booking ObjectId string.
   * @returns Updated cancelled booking entity.
   * @throws {ValidationError} When `bookingId` is malformed (`VALIDATION_ERROR`).
   * @throws {NotFoundError} When booking or event is missing (`BOOKING_NOT_FOUND` / `EVENT_NOT_FOUND`).
   * @throws {ForbiddenError} When caller does not own the booking (`NOT_BOOKING_OWNER`).
   * @throws {ConflictError} When already cancelled (`BOOKING_ALREADY_CANCELLED`) or event already started (`EVENT_ALREADY_STARTED`).
   */
  public async cancelBooking(userId: string, bookingId: string): Promise<BookingEntity> {
    assertValidObjectId(bookingId, 'booking');

    const booking = assertCancellableBooking(
      await this.bookingRepository.findById(bookingId),
      userId,
    );
    const now = this.clock.now();
    await this.assertEventNotStarted(booking.eventId, now);

    const claimed = await this.bookingRepository.claimCancellation(bookingId, userId, now);
    if (!claimed) {
      throw new ConflictError(
        'Booking is already cancelled',
        ERROR_CODES.BOOKING_ALREADY_CANCELLED,
      );
    }

    await this.releaseSeatsWithCompensation(bookingId, userId, claimed, now);
    return claimed;
  }

  private async assertEventNotStarted(eventId: string, now: Date): Promise<void> {
    const event = await this.eventRepository.findById(eventId);
    if (!event) {
      throw new NotFoundError('Event not found', ERROR_CODES.EVENT_NOT_FOUND);
    }
    if (event.dateTime.getTime() <= now.getTime()) {
      throw new ConflictError(
        'Cannot cancel booking after the event has started',
        ERROR_CODES.EVENT_ALREADY_STARTED,
      );
    }
  }

  private async releaseSeatsWithCompensation(
    bookingId: string,
    userId: string,
    claimed: BookingEntity,
    now: Date,
  ): Promise<void> {
    try {
      const released = await this.eventRepository.releaseSeats(
        claimed.eventId,
        claimed.tickets,
        now,
      );
      if (!released) {
        throw new NotFoundError('Event not found', ERROR_CODES.EVENT_NOT_FOUND);
      }
    } catch (error) {
      await this.bookingRepository.revertCancellation(bookingId, userId);
      throw error;
    }
  }
}
