import type { Clock } from '../../common/clock';
import { ERROR_CODES } from '../../common/constants';
import { ConflictError, NotFoundError, ValidationError } from '../../common/errors';
import { calculateTotalPrice } from '../../common/money';
import { assertValidObjectId } from '../../common/validation';
import type { EventEntity, EventRepository, ReserveSeatsResult } from '../events/event.repository';
import type { BookingEntity, BookingRepository } from './booking.repository';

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

/**
 * Application service enforcing atomic ticket booking invariants and compensation rules.
 */
export class BookingService {
  constructor(
    private readonly bookingRepository: BookingRepository,
    private readonly eventRepository: EventRepository,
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
}
