import type {
  CreateEventImageRecord,
  EventImageEntity,
  EventImageRepository,
} from '../../src/modules/events/eventImage.repository';

/**
 * Deterministic in-memory EventImageRepository fake for unit tests.
 */
export class FakeEventImageRepository implements EventImageRepository {
  private readonly images: EventImageEntity[] = [];
  private sequence = 0;

  private nextObjectId(): string {
    this.sequence += 1;
    return this.sequence.toString(16).padStart(24, '0');
  }

  public async create(data: CreateEventImageRecord): Promise<EventImageEntity> {
    const entity: EventImageEntity = {
      id: this.nextObjectId(),
      contentType: data.contentType,
      sizeBytes: data.sizeBytes,
      data: Buffer.from(data.data),
      createdAt: new Date(data.createdAt.getTime()),
    };
    this.images.push(entity);
    return {
      ...entity,
      data: Buffer.from(entity.data),
      createdAt: new Date(entity.createdAt.getTime()),
    };
  }

  public async findById(id: string): Promise<EventImageEntity | null> {
    const found = this.images.find((item) => item.id === id);
    if (!found) {
      return null;
    }
    return {
      ...found,
      data: Buffer.from(found.data),
      createdAt: new Date(found.createdAt.getTime()),
    };
  }
}
