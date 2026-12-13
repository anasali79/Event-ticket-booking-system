import {
  EventImageModel,
  type AllowedEventImageType,
  type EventImageDocument,
} from './eventImage.model';

/**
 * Domain entity representing a persisted event cover image.
 */
export interface EventImageEntity {
  id: string;
  contentType: AllowedEventImageType;
  sizeBytes: number;
  data: Buffer;
  createdAt: Date;
}

/**
 * Input record required to persist an event cover image.
 */
export interface CreateEventImageRecord {
  contentType: AllowedEventImageType;
  sizeBytes: number;
  data: Buffer;
  createdAt: Date;
}

/**
 * Persistence contract for storing and retrieving uploaded event cover images.
 */
export interface EventImageRepository {
  /** Persists binary image data and metadata in storage. */
  create(data: CreateEventImageRecord): Promise<EventImageEntity>;
  /** Finds a stored image by string ObjectId, or returns null when absent. */
  findById(id: string): Promise<EventImageEntity | null>;
}

function toEventImageEntity(doc: EventImageDocument): EventImageEntity {
  return {
    id: doc._id.toString(),
    contentType: doc.contentType,
    sizeBytes: doc.sizeBytes,
    data: Buffer.from(doc.data),
    createdAt: doc.createdAt,
  };
}

/**
 * MongoDB-backed EventImageRepository storing uploaded images in the `eventimages` collection.
 */
export class MongoEventImageRepository implements EventImageRepository {
  /** @inheritdoc */
  public async create(data: CreateEventImageRecord): Promise<EventImageEntity> {
    const doc = await EventImageModel.create(data);
    return toEventImageEntity(doc);
  }

  /** @inheritdoc */
  public async findById(id: string): Promise<EventImageEntity | null> {
    const doc = await EventImageModel.findById(id).exec();
    return doc ? toEventImageEntity(doc) : null;
  }
}
