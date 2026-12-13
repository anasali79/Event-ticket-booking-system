import { FixedClock } from '../../../src/common/clock';
import { DOMAIN_LIMITS, ERROR_CODES } from '../../../src/common/constants';
import { AppError, NotFoundError, ValidationError } from '../../../src/common/errors';
import {
  detectImageContentType,
  EventImageService,
} from '../../../src/modules/events/eventImage.service';
import { FakeEventImageRepository } from '../../helpers/fakeEventImageRepository';

const PNG_HEADER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const JPEG_HEADER = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const WEBP_HEADER = Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ', 'latin1');

describe('EventImageService', () => {
  const fixedNow = new Date('2026-12-20T12:00:00.000Z');

  it('should detect PNG, JPEG, and WebP magic bytes and reject non-image buffers', () => {
    expect(detectImageContentType(PNG_HEADER)).toBe('image/png');
    expect(detectImageContentType(JPEG_HEADER)).toBe('image/jpeg');
    expect(detectImageContentType(WEBP_HEADER)).toBe('image/webp');
    expect(detectImageContentType(Buffer.from('<svg></svg>', 'utf8'))).toBeNull();
    expect(detectImageContentType(Buffer.from('RIFF\x00\x00\x00\x00WAVE', 'latin1'))).toBeNull();
    expect(detectImageContentType(Buffer.alloc(2))).toBeNull();
  });

  it('should store a valid PNG, JPEG, or WebP buffer and return its relative /api/events/images/:id URL', async () => {
    const repo = new FakeEventImageRepository();
    const service = new EventImageService(repo, new FixedClock(fixedNow));

    const pngResult = await service.uploadImage(PNG_HEADER);
    const jpegResult = await service.uploadImage(JPEG_HEADER);
    const webpResult = await service.uploadImage(WEBP_HEADER);

    expect(pngResult).toEqual({
      id: pngResult.id,
      imageUrl: `/api/events/images/${pngResult.id}`,
      contentType: 'image/png',
      sizeBytes: PNG_HEADER.length,
    });
    expect(jpegResult.contentType).toBe('image/jpeg');
    expect(webpResult.contentType).toBe('image/webp');

    const stored = await service.getImageById(pngResult.id);
    expect(stored.data.equals(PNG_HEADER)).toBe(true);
    expect(stored.createdAt).toEqual(fixedNow);
  });

  it('should reject missing, empty, invalid-format, and oversized buffers', async () => {
    const repo = new FakeEventImageRepository();
    const service = new EventImageService(repo, new FixedClock(fixedNow));

    await expect(service.uploadImage(undefined)).rejects.toThrow(ValidationError);
    await expect(service.uploadImage(Buffer.alloc(0))).rejects.toThrow(ValidationError);
    await expect(service.uploadImage(Buffer.from('<html>not-an-image</html>'))).rejects.toMatchObject(
      {
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
      },
    );

    const oversized = Buffer.concat([
      PNG_HEADER,
      Buffer.alloc(DOMAIN_LIMITS.MAX_EVENT_IMAGE_BYTES + 1),
    ]);
    await expect(service.uploadImage(oversized)).rejects.toThrow(AppError);
    await expect(service.uploadImage(oversized)).rejects.toMatchObject({
      statusCode: 413,
      code: ERROR_CODES.PAYLOAD_TOO_LARGE,
    });
  });

  it('should validate ObjectId and throw NotFoundError when image ID does not exist', async () => {
    const repo = new FakeEventImageRepository();
    const service = new EventImageService(repo, new FixedClock(fixedNow));

    await expect(service.getImageById('not-an-id')).rejects.toMatchObject({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
    });
    await expect(service.getImageById('507f1f77bcf86cd799439011')).rejects.toThrow(NotFoundError);
    await expect(service.getImageById('507f1f77bcf86cd799439011')).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
    });
  });
});
