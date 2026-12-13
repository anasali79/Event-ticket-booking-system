import type { Clock } from '../../common/clock';
import { DOMAIN_LIMITS, ERROR_CODES } from '../../common/constants';
import { AppError, NotFoundError, ValidationError } from '../../common/errors';
import { assertValidObjectId } from '../../common/validation';
import type { AllowedEventImageType } from './eventImage.model';
import type { EventImageEntity, EventImageRepository } from './eventImage.repository';

/**
 * Public metadata returned after storing an uploaded event cover image.
 */
export interface UploadedImageMetadata {
  id: string;
  imageUrl: string;
  contentType: AllowedEventImageType;
  sizeBytes: number;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function hasPrefixBytes(buffer: Buffer, signature: readonly number[]): boolean {
  if (buffer.length < signature.length) {
    return false;
  }
  return signature.every((byte, idx) => buffer[idx] === byte);
}

/**
 * Inspects file magic bytes to detect valid PNG, JPEG, or WebP images without trusting extensions or headers.
 *
 * @param buffer - Raw binary bytes received from upload middleware.
 * @returns Matched MIME type or null when unrecognized.
 */
export function detectImageContentType(buffer: Buffer): AllowedEventImageType | null {
  if (hasPrefixBytes(buffer, PNG_SIGNATURE)) {
    return 'image/png';
  }
  if (hasPrefixBytes(buffer, [0xff, 0xd8, 0xff])) {
    return 'image/jpeg';
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

/**
 * Application service managing validation, persistence, and retrieval of uploaded event cover images.
 */
export class EventImageService {
  constructor(
    private readonly eventImageRepository: EventImageRepository,
    private readonly clock: Clock,
  ) {}

  /**
   * Validates image presence, size limit, and magic bytes before persisting it to storage.
   *
   * @param buffer - Raw uploaded binary bytes.
   * @returns Stored image metadata including relative serving URL.
   * @throws {ValidationError} When the file is missing, empty, or not PNG/JPEG/WebP.
   * @throws {AppError} With status 413 when payload exceeds `DOMAIN_LIMITS.MAX_EVENT_IMAGE_BYTES`.
   */
  public async uploadImage(buffer: Buffer | undefined): Promise<UploadedImageMetadata> {
    if (!buffer || buffer.length === 0) {
      throw new ValidationError('Image file is required', ERROR_CODES.VALIDATION_ERROR);
    }

    if (buffer.length > DOMAIN_LIMITS.MAX_EVENT_IMAGE_BYTES) {
      throw new AppError(
        413,
        ERROR_CODES.PAYLOAD_TOO_LARGE,
        'Image file exceeds maximum size limit',
      );
    }

    const contentType = detectImageContentType(buffer);
    if (!contentType) {
      throw new ValidationError(
        'Image must be a valid PNG, JPEG, or WebP file',
        ERROR_CODES.VALIDATION_ERROR,
      );
    }

    const stored = await this.eventImageRepository.create({
      contentType,
      sizeBytes: buffer.length,
      data: buffer,
      createdAt: this.clock.now(),
    });

    return {
      id: stored.id,
      imageUrl: `/api/events/images/${stored.id}`,
      contentType: stored.contentType,
      sizeBytes: stored.sizeBytes,
    };
  }

  /**
   * Loads a persisted event cover image by its ObjectId string.
   *
   * @param id - MongoDB ObjectId string.
   * @returns Stored image entity containing buffer and content type.
   * @throws {ValidationError} When `id` is not a valid 24-hex ObjectId.
   * @throws {NotFoundError} When no matching image exists.
   */
  public async getImageById(id: string): Promise<EventImageEntity> {
    assertValidObjectId(id, 'image');

    const image = await this.eventImageRepository.findById(id);
    if (!image) {
      throw new NotFoundError('Event image not found', ERROR_CODES.NOT_FOUND);
    }

    return image;
  }
}
