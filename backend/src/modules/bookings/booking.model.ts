import mongoose, { Schema, type Document, type Model } from 'mongoose';
import { BOOKING_STATUSES, type BookingStatus } from '../../common/constants';

/**
 * Mongoose document representation for a persisted ticket booking.
 */
export interface BookingDocument extends Document {
  userId: mongoose.Types.ObjectId;
  eventId: mongoose.Types.ObjectId;
  tickets: number;
  pricePerTicket: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
  cancelledAt?: Date;
}

const bookingSchema = new Schema<BookingDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    tickets: {
      type: Number,
      required: true,
      min: 1,
    },
    pricePerTicket: {
      type: Number,
      required: true,
      min: 0,
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    bookedAt: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      required: true,
      default: 'confirmed',
    },
    cancelledAt: {
      type: Date,
      required: false,
    },
  },
  {
    versionKey: false,
  },
);

bookingSchema.index({ userId: 1, bookedAt: -1 });
bookingSchema.index({ eventId: 1 });

/**
 * Mongoose model for the `bookings` collection.
 */
export const BookingModel: Model<BookingDocument> =
  (mongoose.models.Booking as Model<BookingDocument> | undefined) ??
  mongoose.model<BookingDocument>('Booking', bookingSchema);
