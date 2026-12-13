import { DOMAIN_LIMITS, ERROR_CODES, type EventCategory } from '../../common/constants';
import { rethrowDuplicateKeyConflict } from '../../common/mongoErrors';
import { EventModel, type EventDocument } from './event.model';
import { buildEventSearchFilter, type EventSearchCriteria } from './eventSearchFilter';

export type { EventSearchCriteria };

/**
 * Domain entity representing a persisted event.
 */
export interface EventEntity {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
  imageUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Input payload required to persist a new event record.
 */
export interface CreateEventRecord {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
  imageUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Input payload for updating mutable fields of an existing event record.
 * Excludes `seatsAvailable` so seat inventory can only change via dedicated endpoints.
 */
export interface UpdateEventRecord {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  dateTime?: Date;
  ticketPrice?: number;
  imageUrl?: string | null;
  updatedAt: Date;
}

/**
 * Outcome of an atomic conditional seat-increment operation.
 */
export type AddSeatsResult =
  | { status: 'updated'; event: EventEntity }
  | { status: 'not_found' }
  | { status: 'max_seats_exceeded' };

/**
 * Outcome of an atomic conditional seat-reservation operation for ticket booking.
 */
export type ReserveSeatsResult =
  | { status: 'reserved'; event: EventEntity }
  | { status: 'not_found' }
  | { status: 'already_started' }
  | { status: 'insufficient_seats' };

/**
 * Persistence contract for reading, creating, updating, deleting events, and updating seat inventory.
 */
export interface EventRepository {
  /** Persists a new event and maps unique `eventCode` violations to ConflictError. */
  create(data: CreateEventRecord): Promise<EventEntity>;
  /** Finds an event by string ObjectId, or returns null when absent. */
  findById(id: string): Promise<EventEntity | null>;
  /** Finds events matching a list of string ObjectIds. */
  findByIds(ids: string[]): Promise<EventEntity[]>;
  /** Finds an event by normalized `eventCode`, or returns null when absent. */
  findByEventCode(eventCode: string): Promise<EventEntity | null>;
  /** Returns events with `dateTime > now`, sorted ascending by `dateTime`. */
  findUpcoming(now: Date): Promise<EventEntity[]>;
  /** Searches events matching the provided criteria, sorted ascending by `dateTime`. */
  search(criteria: EventSearchCriteria, now: Date): Promise<EventEntity[]>;
  /** Updates an event by id, returning the updated entity or null if not found. */
  updateById(id: string, data: UpdateEventRecord): Promise<EventEntity | null>;
  /** Deletes an event by id, returning true when a document was deleted. */
  deleteById(id: string): Promise<boolean>;
  /** Atomically increments `seatsAvailable` when total stays within `DOMAIN_LIMITS.MAX_SEATS`. */
  addSeats(id: string, seats: number, updatedAt: Date): Promise<AddSeatsResult>;
  /** Atomically decrements `seatsAvailable` only when event has not started and enough seats remain. */
  reserveSeats(id: string, tickets: number, now: Date): Promise<ReserveSeatsResult>;
  /** Atomically returns seats to `seatsAvailable` during booking compensation or cancellation. */
  releaseSeats(id: string, tickets: number, now: Date): Promise<EventEntity | null>;
}

/**
 * Normalizes an event code by trimming surrounding whitespace and uppercasing.
 *
 * @param eventCode - Raw event code string.
 * @returns Normalized uppercase event code.
 */
export function normalizeEventCode(eventCode: string): string {
  return eventCode.trim().toUpperCase();
}

function toEventEntity(doc: EventDocument): EventEntity {
  return {
    id: doc._id.toString(),
    eventCode: doc.eventCode,
    name: doc.name,
    venue: doc.venue,
    category: doc.category,
    dateTime: doc.dateTime,
    ticketPrice: doc.ticketPrice,
    seatsAvailable: doc.seatsAvailable,
    ...(doc.imageUrl ? { imageUrl: doc.imageUrl } : {}),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function buildUpdateOperation(data: UpdateEventRecord): {
  $set: Record<string, unknown>;
  $unset?: Record<string, 1>;
} {
  const $set: Record<string, unknown> = {
    updatedAt: data.updatedAt,
    ...(data.eventCode !== undefined ? { eventCode: normalizeEventCode(data.eventCode) } : {}),
    ...(data.name !== undefined ? { name: data.name } : {}),
    ...(data.venue !== undefined ? { venue: data.venue } : {}),
    ...(data.category !== undefined ? { category: data.category } : {}),
    ...(data.dateTime !== undefined ? { dateTime: data.dateTime } : {}),
    ...(data.ticketPrice !== undefined ? { ticketPrice: data.ticketPrice } : {}),
    ...(typeof data.imageUrl === 'string' ? { imageUrl: data.imageUrl } : {}),
  };

  if (data.imageUrl === null) {
    return {
      $set,
      $unset: { imageUrl: 1 },
    };
  }

  return { $set };
}

/**
 * MongoDB-backed EventRepository implementation using Mongoose.
 */
export class MongoEventRepository implements EventRepository {
  /** @inheritdoc */
  public async create(data: CreateEventRecord): Promise<EventEntity> {
    try {
      const doc = await EventModel.create({
        ...data,
        eventCode: normalizeEventCode(data.eventCode),
      });
      return toEventEntity(doc);
    } catch (error) {
      rethrowDuplicateKeyConflict(
        error,
        'Event code already exists',
        ERROR_CODES.DUPLICATE_EVENT_CODE,
        'eventCode',
      );
    }
  }

  /** @inheritdoc */
  public async findById(id: string): Promise<EventEntity | null> {
    const doc = await EventModel.findById(id).exec();
    return doc ? toEventEntity(doc) : null;
  }

  /** @inheritdoc */
  public async findByIds(ids: string[]): Promise<EventEntity[]> {
    const uniqueIds = Array.from(new Set(ids));
    if (uniqueIds.length === 0) {
      return [];
    }
    const docs = await EventModel.find({ _id: { $in: uniqueIds } }).exec();
    return docs.map(toEventEntity);
  }

  /** @inheritdoc */
  public async findByEventCode(eventCode: string): Promise<EventEntity | null> {
    const doc = await EventModel.findOne({ eventCode: normalizeEventCode(eventCode) }).exec();
    return doc ? toEventEntity(doc) : null;
  }

  /** @inheritdoc */
  public async findUpcoming(now: Date): Promise<EventEntity[]> {
    const docs = await EventModel.find({ dateTime: { $gt: now } })
      .sort({ dateTime: 1 })
      .exec();
    return docs.map(toEventEntity);
  }

  /** @inheritdoc */
  public async search(criteria: EventSearchCriteria, now: Date): Promise<EventEntity[]> {
    const filter = buildEventSearchFilter(criteria, now);
    const docs = await EventModel.find(filter).sort({ dateTime: 1 }).exec();
    return docs.map(toEventEntity);
  }

  /** @inheritdoc */
  public async updateById(id: string, data: UpdateEventRecord): Promise<EventEntity | null> {
    try {
      const doc = await EventModel.findByIdAndUpdate(id, buildUpdateOperation(data), {
        new: true,
        runValidators: true,
      }).exec();
      return doc ? toEventEntity(doc) : null;
    } catch (error) {
      rethrowDuplicateKeyConflict(
        error,
        'Event code already exists',
        ERROR_CODES.DUPLICATE_EVENT_CODE,
        'eventCode',
      );
    }
  }

  /** @inheritdoc */
  public async deleteById(id: string): Promise<boolean> {
    const doc = await EventModel.findByIdAndDelete(id).exec();
    return doc !== null;
  }

  /** @inheritdoc */
  public async addSeats(id: string, seats: number, updatedAt: Date): Promise<AddSeatsResult> {
    const doc = await EventModel.findOneAndUpdate(
      {
        _id: id,
        seatsAvailable: { $lte: DOMAIN_LIMITS.MAX_SEATS - seats },
      },
      {
        $inc: { seatsAvailable: seats },
        $set: { updatedAt },
      },
      { new: true },
    ).exec();

    if (doc) {
      return { status: 'updated', event: toEventEntity(doc) };
    }

    const exists = await EventModel.exists({ _id: id });
    return exists ? { status: 'max_seats_exceeded' } : { status: 'not_found' };
  }

  /** @inheritdoc */
  public async reserveSeats(id: string, tickets: number, now: Date): Promise<ReserveSeatsResult> {
    const doc = await EventModel.findOneAndUpdate(
      {
        _id: id,
        seatsAvailable: { $gte: tickets },
        dateTime: { $gt: now },
      },
      {
        $inc: { seatsAvailable: -tickets },
        $set: { updatedAt: now },
      },
      { new: true },
    ).exec();

    if (doc) {
      return { status: 'reserved', event: toEventEntity(doc) };
    }

    const existing = await EventModel.findById(id).select('dateTime').exec();
    if (!existing) {
      return { status: 'not_found' };
    }
    if (existing.dateTime.getTime() <= now.getTime()) {
      return { status: 'already_started' };
    }
    return { status: 'insufficient_seats' };
  }

  /** @inheritdoc */
  public async releaseSeats(id: string, tickets: number, now: Date): Promise<EventEntity | null> {
    const doc = await EventModel.findOneAndUpdate(
      { _id: id },
      {
        $inc: { seatsAvailable: tickets },
        $set: { updatedAt: now },
      },
      { new: true },
    ).exec();

    return doc ? toEventEntity(doc) : null;
  }
}
