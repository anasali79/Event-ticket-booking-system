import request from 'supertest';
import { createApp } from '../../src/app';
import { FixedClock } from '../../src/common/clock';
import { DOMAIN_LIMITS, ERROR_CODES } from '../../src/common/constants';
import { JwtTokenService } from '../../src/modules/auth/tokenService';
import { MongoBookingRepository } from '../../src/modules/bookings/booking.repository';
import { EventModel } from '../../src/modules/events/event.model';
import { MongoEventRepository } from '../../src/modules/events/event.repository';
import { EventService } from '../../src/modules/events/event.service';
import { EventImageModel } from '../../src/modules/events/eventImage.model';
import { MongoEventImageRepository } from '../../src/modules/events/eventImage.repository';
import { EventImageService } from '../../src/modules/events/eventImage.service';
import {
  clearTestDatabase,
  setupTestDatabase,
  teardownTestDatabase,
} from '../helpers/db';

const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

describe('Events Image Upload integration (real MongoDB)', () => {
  const fixedNow = new Date('2026-12-20T12:00:00.000Z');
  const secret = 'events-image-upload-secret-at-least-32-chars';

  function buildTestApp(): {
    app: ReturnType<typeof createApp>;
    adminToken: string;
    userToken: string;
  } {
    const clock = new FixedClock(fixedNow);
    const tokenService = new JwtTokenService({ secret, expiresIn: '1d' }, clock);
    const eventRepo = new MongoEventRepository();
    const bookingRepo = new MongoBookingRepository();
    const eventService = new EventService(eventRepo, clock, bookingRepo);
    const imageRepo = new MongoEventImageRepository();
    const eventImageService = new EventImageService(imageRepo, clock);

    const app = createApp({
      env: {
        NODE_ENV: 'test',
        CORS_ORIGIN: 'http://localhost:5173',
      },
      clock,
      tokenService,
      eventService,
      eventImageService,
    } as Parameters<typeof createApp>[0]);

    return {
      app,
      adminToken: tokenService.sign({ sub: 'admin-1', role: 'admin' }),
      userToken: tokenService.sign({ sub: 'user-1', role: 'user' }),
    };
  }

  beforeAll(async () => {
    await setupTestDatabase();
    await Promise.all([EventModel.init(), EventImageModel.init()]);
  }, 15000);

  afterEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it('should enforce 401/403, store valid PNG in MongoDB on POST /upload-image, serve binary publicly on GET /images/:id, and link to event create/update', async () => {
    const { app, adminToken, userToken } = buildTestApp();

    const unauthRes = await request(app)
      .post('/api/events/upload-image')
      .attach('image', PNG_BYTES, 'cover.png');
    expect(unauthRes.status).toBe(401);

    const userRes = await request(app)
      .post('/api/events/upload-image')
      .set('Authorization', `Bearer ${userToken}`)
      .attach('image', PNG_BYTES, 'cover.png');
    expect(userRes.status).toBe(403);

    const uploadRes = await request(app)
      .post('/api/events/upload-image')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('image', PNG_BYTES, 'cover.png');

    expect(uploadRes.status).toBe(201);
    const { id, imageUrl, contentType, sizeBytes } = uploadRes.body.data as {
      id: string;
      imageUrl: string;
      contentType: string;
      sizeBytes: number;
    };
    expect(imageUrl).toBe(`/api/events/images/${id}`);
    expect(contentType).toBe('image/png');
    expect(sizeBytes).toBe(PNG_BYTES.length);

    const fetchImgRes = await request(app).get(imageUrl);
    expect(fetchImgRes.status).toBe(200);
    expect(fetchImgRes.headers['content-type']).toContain('image/png');
    expect(fetchImgRes.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(Buffer.isBuffer(fetchImgRes.body) && fetchImgRes.body.equals(PNG_BYTES)).toBe(true);

    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'IMG-2026',
        name: 'Custom Poster Concert',
        venue: 'Jio Gardens, Mumbai',
        category: 'concert',
        dateTime: '2026-12-25T18:00:00.000Z',
        ticketPrice: 1200,
        seatsAvailable: 80,
        imageUrl,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.imageUrl).toBe(imageUrl);

    const listRes = await request(app).get('/api/events');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data[0].imageUrl).toBe(imageUrl);

    const clearRes = await request(app)
      .put(`/api/events/${createRes.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ imageUrl: null });
    expect(clearRes.status).toBe(200);
    expect(clearRes.body.data.imageUrl).toBeUndefined();
  });

  it('should reject missing files, spoofed non-image files, oversized files, and unknown/malformed image IDs', async () => {
    const { app, adminToken } = buildTestApp();

    const noFileRes = await request(app)
      .post('/api/events/upload-image')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(noFileRes.status).toBe(400);
    expect(noFileRes.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);

    const spoofedRes = await request(app)
      .post('/api/events/upload-image')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('image', Buffer.from('<script>alert(1)</script>'), 'cover.png');
    expect(spoofedRes.status).toBe(400);
    expect(spoofedRes.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);

    const hugeBuffer = Buffer.concat([
      PNG_BYTES,
      Buffer.alloc(DOMAIN_LIMITS.MAX_EVENT_IMAGE_BYTES + 128),
    ]);
    const oversizedRes = await request(app)
      .post('/api/events/upload-image')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('image', hugeBuffer, 'huge.png');
    expect(oversizedRes.status).toBe(413);
    expect(oversizedRes.body.error.code).toBe(ERROR_CODES.PAYLOAD_TOO_LARGE);

    const badIdRes = await request(app).get('/api/events/images/invalid-id');
    expect(badIdRes.status).toBe(400);

    const missingIdRes = await request(app).get('/api/events/images/507f1f77bcf86cd799439011');
    expect(missingIdRes.status).toBe(404);
  });
});
