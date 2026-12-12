import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app';
import { FixedClock } from '../../src/common/clock';
import { ERROR_CODES } from '../../src/common/constants';
import { AuthService } from '../../src/modules/auth/auth.service';
import { BcryptPasswordHasher } from '../../src/modules/auth/passwordHasher';
import { JwtTokenService } from '../../src/modules/auth/tokenService';
import { BookingModel } from '../../src/modules/bookings/booking.model';
import { MongoBookingRepository } from '../../src/modules/bookings/booking.repository';
import { BookingService } from '../../src/modules/bookings/booking.service';
import { EventModel } from '../../src/modules/events/event.model';
import { MongoEventRepository } from '../../src/modules/events/event.repository';
import { EventService } from '../../src/modules/events/event.service';
import { UserModel } from '../../src/modules/users/user.model';
import { MongoUserRepository } from '../../src/modules/users/user.repository';
import {
  clearTestDatabase,
  setupTestDatabase,
  teardownTestDatabase,
} from '../helpers/db';

describe('HTTP Security Hardening integration (real MongoDB)', () => {
  const fixedNow = new Date('2026-12-20T12:00:00.000Z');
  const futureDate = new Date('2026-12-28T18:00:00.000Z');
  const secret = 'security-integration-secret-at-least-32-chars';
  const userId = new mongoose.Types.ObjectId().toString();
  const adminId = new mongoose.Types.ObjectId().toString();

  function buildSecuredApp(options?: {
    nodeEnv?: 'test' | 'production' | 'development';
    authRateLimitMax?: number;
  }): {
    app: ReturnType<typeof createApp>;
    userToken: string;
    adminToken: string;
    eventRepo: MongoEventRepository;
  } {
    const clock = new FixedClock(fixedNow);
    const userRepo = new MongoUserRepository();
    const hasher = new BcryptPasswordHasher(4);
    const tokenService = new JwtTokenService({ secret, expiresIn: '1d' }, clock);
    const authService = new AuthService(userRepo, hasher, tokenService, clock);
    const eventRepo = new MongoEventRepository();
    const bookingRepo = new MongoBookingRepository();
    const eventService = new EventService(eventRepo, clock, bookingRepo);
    const bookingService = new BookingService(bookingRepo, eventRepo, clock);

    const app = createApp({
      env: {
        NODE_ENV: options?.nodeEnv ?? 'test',
        CORS_ORIGIN: 'http://localhost:5173',
      },
      clock,
      authService,
      authRateLimit: {
        windowMs: 60_000,
        max: options?.authRateLimitMax ?? 100,
      },
      tokenService,
      eventService,
      bookingService,
    });

    const userToken = tokenService.sign({ sub: userId, role: 'user' });
    const adminToken = tokenService.sign({ sub: adminId, role: 'admin' });
    return { app, userToken, adminToken, eventRepo };
  }

  beforeAll(async () => {
    await setupTestDatabase();
    await Promise.all([UserModel.init(), EventModel.init(), BookingModel.init()]);
  }, 15000);

  afterEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it('should attach helmet security headers and omit X-Powered-By', async () => {
    const { app } = buildSecuredApp();

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['x-dns-prefetch-control']).toBe('off');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('should enforce CORS_ORIGIN strict allow-list', async () => {
    const { app } = buildSecuredApp();

    const allowedRes = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    const blockedRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://attacker.example.com');

    expect(allowedRes.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(blockedRes.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('should reject payloads larger than 10kb with 413 PAYLOAD_TOO_LARGE', async () => {
    const { app } = buildSecuredApp();

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@b.com', password: 'x'.repeat(12_000) });

    expect(res.status).toBe(413);
    expect(res.body).toEqual({
      error: {
        code: ERROR_CODES.PAYLOAD_TOO_LARGE,
        message: expect.any(String),
      },
    });
  });

  it('should rate limit /api/auth requests and return 429 RATE_LIMIT_EXCEEDED', async () => {
    const { app } = buildSecuredApp({ authRateLimitMax: 2 });

    await request(app).post('/api/auth/login').send({ email: 'u@example.com', password: 'Password1' });
    await request(app).post('/api/auth/login').send({ email: 'u@example.com', password: 'Password1' });
    const limitedRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'u@example.com', password: 'Password1' });

    expect(limitedRes.status).toBe(429);
    expect(limitedRes.body.error.code).toBe(ERROR_CODES.RATE_LIMIT_EXCEEDED);
  });

  it('should reject NoSQL operator payloads on auth, events, search, add-seats, and book endpoints', async () => {
    const { app, userToken, adminToken } = buildSecuredApp();
    const seededEvent = await EventModel.create({
      eventCode: 'SEC-EVT-01',
      name: 'Security Conf',
      venue: 'Cyber Hall',
      category: 'conference',
      dateTime: futureDate,
      ticketPrice: 500,
      seatsAvailable: 20,
      createdAt: fixedNow,
      updatedAt: fixedNow,
    });
    const eventId = seededEvent._id.toString();

    const registerRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test User', email: { $ne: null }, password: 'Password1' });
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: { $gt: '' }, password: { $ne: '' } });
    const createEventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: { $gt: '' },
        name: 'Valid Name',
        venue: 'Valid Venue',
        category: 'concert',
        dateTime: futureDate.toISOString(),
        ticketPrice: 100,
        seatsAvailable: 10,
      });
    const updateEventRes = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: { $regex: '.*' } });
    const searchRes = await request(app)
      .get('/api/events/search?name[$ne]=x')
      .set('Authorization', `Bearer ${userToken}`);
    const addSeatsRes = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: { $gt: 0 } });
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: { $gt: 0 } });

    for (const res of [
      registerRes,
      loginRes,
      createEventRes,
      updateEventRes,
      searchRes,
      addSeatsRes,
    ]) {
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    }

    expect(bookRes.status).toBe(400);
    expect(bookRes.body.error.code).toBe(ERROR_CODES.INVALID_TICKET_COUNT);
  });

  it('should hide error message and stack trace on 500 responses when NODE_ENV=production', async () => {
    const { app, userToken, eventRepo } = buildSecuredApp({ nodeEnv: 'production' });
    jest
      .spyOn(eventRepo, 'findUpcoming')
      .mockRejectedValueOnce(new Error('INTERNAL_MONGODB_URI_LEAK'));
    const writeSpy = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);

    try {
      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        error: {
          code: ERROR_CODES.INTERNAL_ERROR,
          message: 'An unexpected error occurred',
        },
      });
      expect(JSON.stringify(res.body)).not.toContain('INTERNAL_MONGODB_URI_LEAK');
      expect(JSON.stringify(res.body)).not.toContain('stack');
    } finally {
      writeSpy.mockRestore();
    }
  });
});
