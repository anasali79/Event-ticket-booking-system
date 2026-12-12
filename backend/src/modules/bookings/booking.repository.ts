import type { BookingStatus } from '../../common/constants';
import { BookingModel, type BookingDocument } from './booking.model';

/**
 * Domain entity representing a persisted ticket booking.
 */
export interface BookingEntity {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  pricePerTicket: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
  cancelledAt?: Date;
}

/**
 * Input payload required to persist a new booking record.
 */
export interface CreateBookingRecord {
  userId: string;
  eventId: string;
  tickets: number;
  pricePerTicket: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
}

/**
 * Persistence contract for creating and querying bookings independent of Mongoose.
 */
export interface BookingRepository {
  /** Persists a new booking record. */
  create(data: CreateBookingRecord): Promise<BookingEntity>;
  /** Finds a booking by string ObjectId, or returns null when absent. */
  findById(id: string): Promise<BookingEntity | null>;
  /** Returns true if at least one booking (any status) references the given eventId. */
  existsForEvent(eventId: string): Promise<boolean>;
}

function toBookingEntity(doc: BookingDocument): BookingEntity {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    eventId: doc.eventId.toString(),
    tickets: doc.tickets,
    pricePerTicket: doc.pricePerTicket,
    totalPrice: doc.totalPrice,
    bookedAt: doc.bookedAt,
    status: doc.status,
    ...(doc.cancelledAt ? { cancelledAt: doc.cancelledAt } : {}),
  };
}

/**
 * MongoDB-backed BookingRepository implementation using Mongoose.
 */
export class MongoBookingRepository implements BookingRepository {
  /** @inheritdoc */
  public async create(data: CreateBookingRecord): Promise<BookingEntity> {
    const doc = await BookingModel.create(data);
    return toBookingEntity(doc);
  }

  /** @inheritdoc */
  public async findById(id: string): Promise<BookingEntity | null> {
    const doc = await BookingModel.findById(id).exec();
    return doc ? toBookingEntity(doc) : null;
  }

  /** @inheritdoc */
  public async existsForEvent(eventId: string): Promise<boolean> {
    const exists = await BookingModel.exists({ eventId });
    return exists !== null;
  }
}
