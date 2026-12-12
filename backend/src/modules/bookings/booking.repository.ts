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
 * Persistence contract for creating, querying, and cancelling bookings independent of Mongoose.
 */
export interface BookingRepository {
  /** Persists a new booking record. */
  create(data: CreateBookingRecord): Promise<BookingEntity>;
  /** Finds a booking by string ObjectId, or returns null when absent. */
  findById(id: string): Promise<BookingEntity | null>;
  /** Returns all bookings made by `userId`, ordered newest-first (`bookedAt` descending). */
  findByUserId(userId: string): Promise<BookingEntity[]>;
  /** Atomically transitions a confirmed booking owned by `userId` to cancelled. */
  claimCancellation(
    bookingId: string,
    userId: string,
    cancelledAt: Date,
  ): Promise<BookingEntity | null>;
  /** Compensating action reverting a claimed cancellation back to confirmed when seat release fails. */
  revertCancellation(bookingId: string, userId: string): Promise<void>;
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
  public async findByUserId(userId: string): Promise<BookingEntity[]> {
    const docs = await BookingModel.find({ userId })
      .sort({ bookedAt: -1, _id: -1 })
      .exec();
    return docs.map(toBookingEntity);
  }

  /** @inheritdoc */
  public async claimCancellation(
    bookingId: string,
    userId: string,
    cancelledAt: Date,
  ): Promise<BookingEntity | null> {
    const doc = await BookingModel.findOneAndUpdate(
      { _id: bookingId, userId, status: 'confirmed' },
      { $set: { status: 'cancelled', cancelledAt } },
      { new: true },
    ).exec();
    return doc ? toBookingEntity(doc) : null;
  }

  /** @inheritdoc */
  public async revertCancellation(bookingId: string, userId: string): Promise<void> {
    await BookingModel.findOneAndUpdate(
      { _id: bookingId, userId, status: 'cancelled' },
      { $set: { status: 'confirmed' }, $unset: { cancelledAt: 1 } },
    ).exec();
  }

  /** @inheritdoc */
  public async existsForEvent(eventId: string): Promise<boolean> {
    const exists = await BookingModel.exists({ eventId });
    return exists !== null;
  }
}
