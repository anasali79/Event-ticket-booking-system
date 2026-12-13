import { DOMAIN_LIMITS, ERROR_CODES } from '../../src/common/constants';
import { ConflictError } from '../../src/common/errors';
import type {
  AddSeatsResult,
  CreateEventRecord,
  EventEntity,
  EventRepository,
  EventSearchCriteria,
  ReserveSeatsResult,
  UpdateEventRecord,
} from '../../src/modules/events/event.repository';
import { escapeRegExp } from '../../src/modules/events/eventSearchFilter';

function cloneEvent(event: EventEntity): EventEntity {
  return {
    ...event,
    dateTime: new Date(event.dateTime.getTime()),
    createdAt: new Date(event.createdAt.getTime()),
    updatedAt: new Date(event.updatedAt.getTime()),
  };
}

/**
 * Deterministic in-memory EventRepository fake for unit tests (never used as production/integration DB).
 */
export class FakeEventRepository implements EventRepository {
  private readonly events: EventEntity[] = [];
  private sequence = 0;

  /**
   * Generates a valid 24-character hex ObjectId string deterministically from the internal sequence.
   */
  private nextObjectId(): string {
    this.sequence += 1;
    return this.sequence.toString(16).padStart(24, '0');
  }

  /**
   * Seeds an event directly into the fake store (for past events, duplicates, or pre-existing records).
   */
  public seed(record: CreateEventRecord, customId?: string): EventEntity {
    const entity: EventEntity = {
      id: customId ?? this.nextObjectId(),
      ...record,
      eventCode: record.eventCode.trim().toUpperCase(),
      dateTime: new Date(record.dateTime.getTime()),
      createdAt: new Date(record.createdAt.getTime()),
      updatedAt: new Date(record.updatedAt.getTime()),
    };
    this.events.push(entity);
    return cloneEvent(entity);
  }

  public async create(data: CreateEventRecord): Promise<EventEntity> {
    const normalizedCode = data.eventCode.trim().toUpperCase();
    const duplicate = this.events.some((event) => event.eventCode === normalizedCode);
    if (duplicate) {
      throw new ConflictError('Event code already exists', ERROR_CODES.DUPLICATE_EVENT_CODE);
    }
    return this.seed({ ...data, eventCode: normalizedCode });
  }

  public async findById(id: string): Promise<EventEntity | null> {
    const found = this.events.find((event) => event.id === id);
    return found ? cloneEvent(found) : null;
  }

  public async findByIds(ids: string[]): Promise<EventEntity[]> {
    const idSet = new Set(ids);
    return this.events.filter((event) => idSet.has(event.id)).map(cloneEvent);
  }

  public async findByEventCode(eventCode: string): Promise<EventEntity | null> {
    const normalizedCode = eventCode.trim().toUpperCase();
    const found = this.events.find((event) => event.eventCode === normalizedCode);
    return found ? cloneEvent(found) : null;
  }

  public async findUpcoming(now: Date): Promise<EventEntity[]> {
    const nowMs = now.getTime();
    return this.events
      .filter((event) => event.dateTime.getTime() > nowMs)
      .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime())
      .map(cloneEvent);
  }

  public async search(criteria: EventSearchCriteria, now: Date): Promise<EventEntity[]> {
    const trimmedName = criteria.name?.trim();
    const trimmedVenue = criteria.venue?.trim();
    const nameRegex = trimmedName ? new RegExp(escapeRegExp(trimmedName), 'i') : null;
    const venueRegex = trimmedVenue ? new RegExp(escapeRegExp(trimmedVenue), 'i') : null;
    const nowMs = now.getTime();

    return this.events
      .filter((event) => {
        if (nameRegex && !nameRegex.test(event.name)) {
          return false;
        }
        if (venueRegex && !venueRegex.test(event.venue)) {
          return false;
        }
        if (criteria.category !== undefined && event.category !== criteria.category) {
          return false;
        }

        const eventMs = event.dateTime.getTime();
        if (criteria.startDate === undefined && criteria.endDate === undefined) {
          if (eventMs <= nowMs) {
            return false;
          }
        } else {
          if (criteria.startDate !== undefined && eventMs < criteria.startDate.getTime()) {
            return false;
          }
          if (criteria.endDate !== undefined && eventMs > criteria.endDate.getTime()) {
            return false;
          }
        }

        if (criteria.minPrice !== undefined && event.ticketPrice < criteria.minPrice) {
          return false;
        }
        if (criteria.maxPrice !== undefined && event.ticketPrice > criteria.maxPrice) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime())
      .map(cloneEvent);
  }

  public async updateById(id: string, data: UpdateEventRecord): Promise<EventEntity | null> {
    const index = this.events.findIndex((event) => event.id === id);
    if (index === -1) {
      return null;
    }

    const current = this.events[index];
    const nextCode =
      data.eventCode !== undefined ? data.eventCode.trim().toUpperCase() : current.eventCode;

    if (
      data.eventCode !== undefined &&
      this.events.some((event) => event.id !== id && event.eventCode === nextCode)
    ) {
      throw new ConflictError('Event code already exists', ERROR_CODES.DUPLICATE_EVENT_CODE);
    }

    const updated: EventEntity = {
      ...current,
      ...(data.eventCode !== undefined ? { eventCode: nextCode } : {}),
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.venue !== undefined ? { venue: data.venue } : {}),
      ...(data.category !== undefined ? { category: data.category } : {}),
      ...(data.dateTime !== undefined ? { dateTime: new Date(data.dateTime.getTime()) } : {}),
      ...(data.ticketPrice !== undefined ? { ticketPrice: data.ticketPrice } : {}),
      ...(typeof data.imageUrl === 'string' ? { imageUrl: data.imageUrl } : {}),
      updatedAt: new Date(data.updatedAt.getTime()),
    };

    if (data.imageUrl === null) {
      delete updated.imageUrl;
    }

    this.events[index] = updated;
    return cloneEvent(updated);
  }

  public async deleteById(id: string): Promise<boolean> {
    const index = this.events.findIndex((event) => event.id === id);
    if (index === -1) {
      return false;
    }
    this.events.splice(index, 1);
    return true;
  }

  public async addSeats(id: string, seats: number, updatedAt: Date): Promise<AddSeatsResult> {
    const index = this.events.findIndex((event) => event.id === id);
    if (index === -1) {
      return { status: 'not_found' };
    }

    const current = this.events[index];
    if (current.seatsAvailable > DOMAIN_LIMITS.MAX_SEATS - seats) {
      return { status: 'max_seats_exceeded' };
    }

    const updated: EventEntity = {
      ...current,
      seatsAvailable: current.seatsAvailable + seats,
      updatedAt: new Date(updatedAt.getTime()),
    };
    this.events[index] = updated;
    return { status: 'updated', event: cloneEvent(updated) };
  }

  public async reserveSeats(id: string, tickets: number, now: Date): Promise<ReserveSeatsResult> {
    const index = this.events.findIndex((event) => event.id === id);
    if (index === -1) {
      return { status: 'not_found' };
    }

    const current = this.events[index];
    if (current.dateTime.getTime() <= now.getTime()) {
      return { status: 'already_started' };
    }
    if (current.seatsAvailable < tickets) {
      return { status: 'insufficient_seats' };
    }

    const updated: EventEntity = {
      ...current,
      seatsAvailable: current.seatsAvailable - tickets,
      updatedAt: new Date(now.getTime()),
    };
    this.events[index] = updated;
    return { status: 'reserved', event: cloneEvent(updated) };
  }

  public async releaseSeats(id: string, tickets: number, now: Date): Promise<EventEntity | null> {
    const index = this.events.findIndex((event) => event.id === id);
    if (index === -1) {
      return null;
    }

    const current = this.events[index];
    const updated: EventEntity = {
      ...current,
      seatsAvailable: current.seatsAvailable + tickets,
      updatedAt: new Date(now.getTime()),
    };
    this.events[index] = updated;
    return cloneEvent(updated);
  }
}
