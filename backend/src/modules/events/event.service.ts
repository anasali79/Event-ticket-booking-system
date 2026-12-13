import type { Clock } from '../../common/clock';
import { DOMAIN_LIMITS, ERROR_CODES } from '../../common/constants';
import { ConflictError, NotFoundError, ValidationError } from '../../common/errors';
import { assertValidObjectId } from '../../common/validation';
import {
  normalizeEventCode,
  type EventEntity,
  type EventRepository,
  type EventSearchCriteria,
  type UpdateEventRecord,
} from './event.repository';
import type { CreateEventInput, UpdateEventInput } from './event.validators';

function assertFutureDateTime(dateTime: Date, now: Date): void {
  if (dateTime.getTime() <= now.getTime()) {
    throw new ValidationError('Event dateTime must be in the future', ERROR_CODES.VALIDATION_ERROR);
  }
}

function isInvalidNonNegativePrice(price: number | undefined): boolean {
  return price !== undefined && (!Number.isFinite(price) || price < 0);
}

function assertValidSearchCriteria(criteria: EventSearchCriteria): void {
  if (
    criteria.startDate !== undefined &&
    criteria.endDate !== undefined &&
    criteria.startDate.getTime() > criteria.endDate.getTime()
  ) {
    throw new ValidationError('startDate must not be after endDate', ERROR_CODES.VALIDATION_ERROR);
  }

  if (
    isInvalidNonNegativePrice(criteria.minPrice) ||
    isInvalidNonNegativePrice(criteria.maxPrice)
  ) {
    throw new ValidationError(
      'Price filters must be finite non-negative numbers',
      ERROR_CODES.VALIDATION_ERROR,
    );
  }

  if (
    criteria.minPrice !== undefined &&
    criteria.maxPrice !== undefined &&
    criteria.minPrice > criteria.maxPrice
  ) {
    throw new ValidationError('minPrice must not exceed maxPrice', ERROR_CODES.VALIDATION_ERROR);
  }
}

function assertValidSeatsCount(seats: number): void {
  if (!Number.isInteger(seats) || seats < 1 || seats > DOMAIN_LIMITS.MAX_SEATS) {
    throw new ValidationError(
      `Seats must be an integer between 1 and ${DOMAIN_LIMITS.MAX_SEATS}`,
      ERROR_CODES.VALIDATION_ERROR,
    );
  }
}

/**
 * Minimal booking existence lookup contract required by EventService (DIP).
 */
export interface EventBookingLookup {
  /** Returns true when at least one booking references the given event id. */
  existsForEvent(eventId: string): Promise<boolean>;
}

/**
 * Application service encapsulating event creation, listing, search, update, seat addition, and deletion rules.
 */
export class EventService {
  constructor(
    private readonly eventRepository: EventRepository,
    private readonly clock: Clock,
    private readonly bookingLookup: EventBookingLookup,
  ) {}

  private async assertUniqueEventCode(rawCode: string, excludeEventId?: string): Promise<string> {
    const normalizedCode = normalizeEventCode(rawCode);
    const existing = await this.eventRepository.findByEventCode(normalizedCode);
    if (existing && existing.id !== excludeEventId) {
      throw new ConflictError('Event code already exists', ERROR_CODES.DUPLICATE_EVENT_CODE);
    }
    return normalizedCode;
  }

  /**
   * Creates a new event after verifying future start time and unique normalized `eventCode`.
   *
   * @param input - Validated event creation payload.
   * @returns Newly persisted event entity.
   * @throws {ValidationError} When `dateTime` is not strictly in the future relative to `clock.now()`.
   * @throws {ConflictError} When `eventCode` already exists (case-insensitive).
   */
  public async createEvent(input: CreateEventInput): Promise<EventEntity> {
    const now = this.clock.now();
    assertFutureDateTime(input.dateTime, now);

    const normalizedCode = await this.assertUniqueEventCode(input.eventCode);

    return this.eventRepository.create({
      eventCode: normalizedCode,
      name: input.name.trim(),
      venue: input.venue.trim(),
      category: input.category,
      dateTime: input.dateTime,
      ticketPrice: input.ticketPrice,
      seatsAvailable: input.seatsAvailable,
      ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
      createdAt: now,
      updatedAt: now,
    });
  }

  /**
   * Lists all upcoming events (`dateTime > clock.now()`), sorted ascending by `dateTime`,
   * including sold-out events (`seatsAvailable === 0`).
   *
   * @returns Ordered array of upcoming events.
   */
  public async listUpcomingEvents(): Promise<EventEntity[]> {
    return this.eventRepository.findUpcoming(this.clock.now());
  }

  /**
   * Searches events using optional text, category, date range, and price filters.
   * Defaults to upcoming events only when neither `startDate` nor `endDate` is provided.
   *
   * @param criteria - Normalized search criteria.
   * @returns Matching events ordered ascending by `dateTime`.
   * @throws {ValidationError} When date or price range bounds are invalid or inverted.
   */
  public async searchEvents(criteria: EventSearchCriteria): Promise<EventEntity[]> {
    assertValidSearchCriteria(criteria);
    return this.eventRepository.search(criteria, this.clock.now());
  }

  /**
   * Updates mutable fields of an existing event.
   * Enforces ObjectId validity, existence, future-date checks only when `dateTime` actually changes,
   * and `eventCode` uniqueness against other events.
   *
   * @param id - Target event ObjectId string.
   * @param input - Partial update payload.
   * @returns Updated event entity.
   * @throws {ValidationError} When `id` is malformed, `seatsAvailable` is supplied, or changed `dateTime` is not in the future.
   * @throws {NotFoundError} When no event matches `id`.
   * @throws {ConflictError} When the updated `eventCode` belongs to another event.
   */
  public async updateEvent(id: string, input: UpdateEventInput): Promise<EventEntity> {
    assertValidObjectId(id, 'event');

    if ('seatsAvailable' in input) {
      throw new ValidationError(
        'Cannot update seatsAvailable directly; use the add-seats endpoint',
        ERROR_CODES.VALIDATION_ERROR,
      );
    }

    const existing = await this.eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found', ERROR_CODES.EVENT_NOT_FOUND);
    }

    const now = this.clock.now();
    if (input.dateTime !== undefined && input.dateTime.getTime() !== existing.dateTime.getTime()) {
      assertFutureDateTime(input.dateTime, now);
    }

    const normalizedCode =
      input.eventCode !== undefined
        ? await this.assertUniqueEventCode(input.eventCode, id)
        : undefined;

    const updatePayload: UpdateEventRecord = {
      ...(normalizedCode !== undefined ? { eventCode: normalizedCode } : {}),
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.venue !== undefined ? { venue: input.venue.trim() } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.dateTime !== undefined ? { dateTime: input.dateTime } : {}),
      ...(input.ticketPrice !== undefined ? { ticketPrice: input.ticketPrice } : {}),
      ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
      updatedAt: now,
    };

    const updated = await this.eventRepository.updateById(id, updatePayload);
    if (!updated) {
      throw new NotFoundError('Event not found', ERROR_CODES.EVENT_NOT_FOUND);
    }
    return updated;
  }

  /**
   * Deletes an event by its ObjectId when no bookings exist for it.
   *
   * @param id - Target event ObjectId string.
   * @throws {ValidationError} When `id` is malformed.
   * @throws {ConflictError} When one or more bookings reference the event (`EVENT_HAS_BOOKINGS`).
   * @throws {NotFoundError} When no event matches `id`.
   */
  public async deleteEvent(id: string): Promise<void> {
    assertValidObjectId(id, 'event');

    const hasBookings = await this.bookingLookup.existsForEvent(id);
    if (hasBookings) {
      throw new ConflictError(
        'Cannot delete event with existing bookings',
        ERROR_CODES.EVENT_HAS_BOOKINGS,
      );
    }

    const deleted = await this.eventRepository.deleteById(id);
    if (!deleted) {
      throw new NotFoundError('Event not found', ERROR_CODES.EVENT_NOT_FOUND);
    }
  }

  /**
   * Atomically increments `seatsAvailable` for an existing event while enforcing
   * ObjectId validity, positive integer bounds, and `DOMAIN_LIMITS.MAX_SEATS`.
   *
   * @param id - Target event ObjectId string.
   * @param seats - Whole number of seats to add (`1..DOMAIN_LIMITS.MAX_SEATS`).
   * @returns Updated event entity.
   * @throws {ValidationError} When `id` is malformed, `seats` is out of bounds, or total exceeds `DOMAIN_LIMITS.MAX_SEATS`.
   * @throws {NotFoundError} When no event matches `id`.
   */
  public async addSeats(id: string, seats: number): Promise<EventEntity> {
    assertValidObjectId(id, 'event');
    assertValidSeatsCount(seats);

    const result = await this.eventRepository.addSeats(id, seats, this.clock.now());
    if (result.status === 'not_found') {
      throw new NotFoundError('Event not found', ERROR_CODES.EVENT_NOT_FOUND);
    }
    if (result.status === 'max_seats_exceeded') {
      throw new ValidationError(
        `Total seats available cannot exceed ${DOMAIN_LIMITS.MAX_SEATS}`,
        ERROR_CODES.VALIDATION_ERROR,
      );
    }
    return result.event;
  }
}
