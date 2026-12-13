import mongoose, { Schema, type Document, type Model } from 'mongoose';

/**
 * MIME content types supported for uploaded event cover images.
 */
export const ALLOWED_EVENT_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

/**
 * Union type of permitted event cover image MIME types.
 */
export type AllowedEventImageType = (typeof ALLOWED_EVENT_IMAGE_TYPES)[number];

/**
 * Mongoose document representation for a stored event cover image binary.
 */
export interface EventImageDocument extends Document {
  contentType: AllowedEventImageType;
  sizeBytes: number;
  data: Buffer;
  createdAt: Date;
}

const eventImageSchema = new Schema<EventImageDocument>(
  {
    contentType: {
      type: String,
      enum: ALLOWED_EVENT_IMAGE_TYPES,
      required: true,
    },
    sizeBytes: {
      type: Number,
      required: true,
      min: 1,
    },
    data: {
      type: Buffer,
      required: true,
    },
    createdAt: {
      type: Date,
      required: true,
    },
  },
  {
    versionKey: false,
  },
);

/**
 * Mongoose model for the `eventimages` collection persisting uploaded cover media.
 */
export const EventImageModel: Model<EventImageDocument> =
  (mongoose.models.EventImage as Model<EventImageDocument> | undefined) ??
  mongoose.model<EventImageDocument>('EventImage', eventImageSchema);
