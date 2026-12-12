import { ERROR_CODES, type EventCategory } from '../../common/constants';
import { ConflictError } from '../../common/errors';
import { EventModel, type EventDocument } from './event.model';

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
  updatedAt: Date;
}

/**
 * Persistence contract for reading, creating, updating, and deleting events.
 */
export interface EventRepository {
  /** Persists a new event and maps unique `eventCode` violations to ConflictError. */
  create(data: CreateEventRecord): Promise<EventEntity>;
  /** Finds an event by string ObjectId, or returns null when absent. */
  findById(id: string): Promise<EventEntity | null>;
  /** Finds an event by normalized `eventCode`, or returns null when absent. */
  findByEventCode(eventCode: string): Promise<EventEntity | null>;
  /** Returns events with `dateTime > now`, sorted ascending by `dateTime`. */
  findUpcoming(now: Date): Promise<EventEntity[]>;
  /** Updates an event by id, returning the updated entity or null if not found. */
  updateById(id: string, data: UpdateEventRecord): Promise<EventEntity | null>;
  /** Deletes an event by id, returning true when a document was deleted. */
  deleteById(id: string): Promise<boolean>;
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
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function isDuplicateEventCodeError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return false;
  }
  const mongoErr = error as {
    code?: number;
    keyPattern?: Record<string, unknown>;
  };
  if (mongoErr.code !== 11000) {
    return false;
  }
  return mongoErr.keyPattern ? 'eventCode' in mongoErr.keyPattern : true;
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
        eventCode: data.eventCode.trim().toUpperCase(),
      });
      return toEventEntity(doc);
    } catch (error) {
      if (isDuplicateEventCodeError(error)) {
        throw new ConflictError('Event code already exists', ERROR_CODES.DUPLICATE_EVENT_CODE);
      }
      throw error;
    }
  }

  /** @inheritdoc */
  public async findById(id: string): Promise<EventEntity | null> {
    const doc = await EventModel.findById(id).exec();
    return doc ? toEventEntity(doc) : null;
  }

  /** @inheritdoc */
  public async findByEventCode(eventCode: string): Promise<EventEntity | null> {
    const doc = await EventModel.findOne({ eventCode: eventCode.trim().toUpperCase() }).exec();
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
  public async updateById(id: string, data: UpdateEventRecord): Promise<EventEntity | null> {
    const updateFields: Record<string, unknown> = {
      updatedAt: data.updatedAt,
      ...(data.eventCode !== undefined
        ? { eventCode: data.eventCode.trim().toUpperCase() }
        : {}),
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.venue !== undefined ? { venue: data.venue } : {}),
      ...(data.category !== undefined ? { category: data.category } : {}),
      ...(data.dateTime !== undefined ? { dateTime: data.dateTime } : {}),
      ...(data.ticketPrice !== undefined ? { ticketPrice: data.ticketPrice } : {}),
    };

    try {
      const doc = await EventModel.findByIdAndUpdate(
        id,
        { $set: updateFields },
        { new: true, runValidators: true },
      ).exec();
      return doc ? toEventEntity(doc) : null;
    } catch (error) {
      if (isDuplicateEventCodeError(error)) {
        throw new ConflictError('Event code already exists', ERROR_CODES.DUPLICATE_EVENT_CODE);
      }
      throw error;
    }
  }

  /** @inheritdoc */
  public async deleteById(id: string): Promise<boolean> {
    const doc = await EventModel.findByIdAndDelete(id).exec();
    return doc !== null;
  }
}
