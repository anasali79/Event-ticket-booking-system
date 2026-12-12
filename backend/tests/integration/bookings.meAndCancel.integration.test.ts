import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app';
import { FixedClock } from '../../src/common/clock';
import { ERROR_CODES } from '../../src/common/constants';
import { JwtTokenService } from '../../src/modules/auth/tokenService';
import { BookingModel } from '../../src/modules/bookings/booking.model';
import { MongoBookingRepository } from '../../src/modules/bookings/booking.repository';
import { BookingService } from '../../src/modules/bookings/booking.service';
import { EventModel } from '../../src/modules/events/event.model';
import { MongoEventRepository } from '../../src/modules/events/event.repository';
import { EventService } from '../../src/modules/events/event.service';
import {
  clearTestDatabase,
  setupTestDatabase,
  teardownTestDatabase,
} from '../helpers/db';

describe('GET /api/bookings/me and POST /api/bookings/:id/cancel integration (real MongoDB)', () => {
  const fixedNow = new Date('2026-12-20T12:00:00.000Z');
  const soonerDate = new Date('2026-12-20T14:00:00.000Z');
  const laterDate = new Date('2026-12-20T18:00:00.000Z');
  const secret = 'bookings-me-cancel-integration-secret-32';
  const missingObjectId = '507f1f77bcf86cd799439011';
  const userAId = new mongoose.Types.ObjectId().toString();
  const userBId = new mongoose.Types.ObjectId().toString();
  const adminId = new mongoose.Types.ObjectId().toString();

  function buildTestApp(): {
    app: ReturnType<typeof createApp>;
    clock: FixedClock;
    userAToken: string;
    userBToken: string;
    adminToken: string;
    eventRepo: MongoEventRepository;
    bookingRepo: MongoBookingRepository;
  } {
    const clock = new FixedClock(fixedNow);
    const tokenService = new JwtTokenService({ secret, expiresIn: '1d' }, clock);
    const eventRepo = new MongoEventRepository();
    const bookingRepo = new MongoBookingRepository();
    const eventService = new EventService(eventRepo, clock, bookingRepo);
    const bookingService = new BookingService(bookingRepo, eventRepo, clock);

    const app = createApp({
      env: {
        NODE_ENV: 'test',
        CORS_ORIGIN: 'http://localhost:5173',
      },
      clock,
      tokenService,
      eventService,
      bookingService,
    });

    const userAToken = tokenService.sign({ sub: userAId, role: 'user' });
    const userBToken = tokenService.sign({ sub: userBId, role: 'user' });
    const adminToken = tokenService.sign({ sub: adminId, role: 'admin' });
    return { app, clock, userAToken, userBToken, adminToken, eventRepo, bookingRepo };
  }

  async function seedEvent(overrides?: {
    eventCode?: string;
    name?: string;
    venue?: string;
    dateTime?: Date;
    ticketPrice?: number;
    seatsAvailable?: number;
  }): Promise<{ id: string }> {
    const doc = await EventModel.create({
      eventCode: overrides?.eventCode ?? 'ME-EVT-01',
      name: overrides?.name ?? 'Bengaluru Tech Gala',
      venue: overrides?.venue ?? 'Palace Grounds',
      category: 'conference',
      dateTime: overrides?.dateTime ?? laterDate,
      ticketPrice: overrides?.ticketPrice ?? 499.5,
      seatsAvailable: overrides?.seatsAvailable ?? 10,
      createdAt: fixedNow,
      updatedAt: fixedNow,
    });
    return { id: doc._id.toString() };
  }

  beforeAll(async () => {
    await setupTestDatabase();
    await Promise.all([EventModel.init(), BookingModel.init()]);
  }, 15000);

  afterEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it('should return 401 UNAUTHORIZED when Authorization token is missing or invalid', async () => {
    const { app } = buildTestApp();

    const meMissing = await request(app).get('/api/bookings/me');
    const meInvalid = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', 'Bearer bad.token');
    const cancelMissing = await request(app).post(`/api/bookings/${missingObjectId}/cancel`);
    const cancelInvalid = await request(app)
      .post(`/api/bookings/${missingObjectId}/cancel`)
      .set('Authorization', 'Bearer bad.token');

    for (const res of [meMissing, meInvalid, cancelMissing, cancelInvalid]) {
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
    }
  });

  describe('GET /api/bookings/me', () => {
    it('should return 200 { data: [] } when caller has no bookings', async () => {
      const { app, userAToken, eventRepo } = buildTestApp();

      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userAToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ data: [] });
      expect(await eventRepo.findByIds([])).toEqual([]);
    });

    it('should return only caller bookings newest-first with event summary and FixedClock canCancel boundaries', async () => {
      const { app, clock, userAToken, userBToken } = buildTestApp();
      const eventA = await seedEvent({
        eventCode: 'SOON-01',
        name: 'Sooner Jazz',
        venue: 'Hall One',
        dateTime: soonerDate,
      });
      const eventB = await seedEvent({
        eventCode: 'LATE-02',
        name: 'Later Summit',
        venue: 'Hall Two',
        dateTime: laterDate,
      });

      const firstBook = await request(app)
        .post(`/api/events/${eventA.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 1 });

      clock.advanceMs(60_000);
      await request(app)
        .post(`/api/events/${eventA.id}/book`)
        .set('Authorization', `Bearer ${userBToken}`)
        .send({ tickets: 2 });

      clock.advanceMs(60_000);
      const secondBook = await request(app)
        .post(`/api/events/${eventB.id}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 3 });

      // Before eventA starts -> both canCancel: true, ordered newest-first
      const beforeStartRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userAToken}`);

      expect(beforeStartRes.status).toBe(200);
      expect(beforeStartRes.body.data).toHaveLength(2);
      expect(beforeStartRes.body.data.map((b: { id: string }) => b.id)).toEqual([
        secondBook.body.data.id,
        firstBook.body.data.id,
      ]);
      expect(beforeStartRes.body.data[0]).toMatchObject({
        id: secondBook.body.data.id,
        userId: userAId,
        eventId: eventB.id,
        tickets: 3,
        status: 'confirmed',
        canCancel: true,
        event: {
          id: eventB.id,
          eventCode: 'LATE-02',
          name: 'Later Summit',
          venue: 'Hall Two',
          dateTime: laterDate.toISOString(),
        },
      });
      expect(beforeStartRes.body.data[0].event.seatsAvailable).toBeUndefined();
      expect(beforeStartRes.body.data[1].canCancel).toBe(true);

      // Advance clock to exact start time of eventA -> eventA canCancel becomes false
      clock.setTime(soonerDate);
      const atStartRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userAToken}`);

      expect(atStartRes.status).toBe(200);
      expect(atStartRes.body.data[0].canCancel).toBe(true);
      expect(atStartRes.body.data[1].canCancel).toBe(false);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('should cancel a booking (book 3 of 10 -> seats 7 -> cancel -> seats 10) and reflect in GET /api/bookings/me', async () => {
      const { app, clock, userAToken, eventRepo } = buildTestApp();
      const { id: eventId } = await seedEvent({ seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 3 });
      expect(bookRes.status).toBe(201);
      expect((await eventRepo.findById(eventId))?.seatsAvailable).toBe(7);

      clock.advanceMs(10 * 60 * 1000);
      const cancelTimeIso = new Date(fixedNow.getTime() + 10 * 60 * 1000).toISOString();

      const bookingId = bookRes.body.data.id as string;
      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.data).toEqual({
        id: bookingId,
        userId: userAId,
        eventId,
        tickets: 3,
        pricePerTicket: 499.5,
        totalPrice: 1498.5,
        bookedAt: fixedNow.toISOString(),
        status: 'cancelled',
        cancelledAt: cancelTimeIso,
      });
      expect((await eventRepo.findById(eventId))?.seatsAvailable).toBe(10);

      const meRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userAToken}`);
      expect(meRes.status).toBe(200);
      expect(meRes.body.data[0]).toMatchObject({
        id: bookingId,
        status: 'cancelled',
        cancelledAt: cancelTimeIso,
        canCancel: false,
      });
    });

    it('should return 400 VALIDATION_ERROR for malformed booking id and 404 BOOKING_NOT_FOUND for unknown ObjectId', async () => {
      const { app, userAToken } = buildTestApp();

      const badIdRes = await request(app)
        .post('/api/bookings/not-valid-id/cancel')
        .set('Authorization', `Bearer ${userAToken}`);
      const missingRes = await request(app)
        .post(`/api/bookings/${missingObjectId}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`);

      expect(badIdRes.status).toBe(400);
      expect(badIdRes.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
      expect(missingRes.status).toBe(404);
      expect(missingRes.body.error.code).toBe(ERROR_CODES.BOOKING_NOT_FOUND);
    });

    it('should return 403 NOT_BOOKING_OWNER for non-owner user and non-owner admin leaving booking and seats unchanged', async () => {
      const { app, userAToken, userBToken, adminToken, eventRepo, bookingRepo } = buildTestApp();
      const { id: eventId } = await seedEvent({ seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.data.id as string;

      const otherUserRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userBToken}`);
      const otherAdminRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`);

      for (const res of [otherUserRes, otherAdminRes]) {
        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe(ERROR_CODES.NOT_BOOKING_OWNER);
      }
      expect((await bookingRepo.findById(bookingId))?.status).toBe('confirmed');
      expect((await eventRepo.findById(eventId))?.seatsAvailable).toBe(8);
    });

    it('should return 409 BOOKING_ALREADY_CANCELLED on second cancel without returning seats twice', async () => {
      const { app, userAToken, eventRepo } = buildTestApp();
      const { id: eventId } = await seedEvent({ seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.data.id as string;

      const firstCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`);
      const secondCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`);

      expect(firstCancel.status).toBe(200);
      expect(secondCancel.status).toBe(409);
      expect(secondCancel.body.error.code).toBe(ERROR_CODES.BOOKING_ALREADY_CANCELLED);
      expect((await eventRepo.findById(eventId))?.seatsAvailable).toBe(10);
    });

    it('should return 409 EVENT_ALREADY_STARTED when event has started (dateTime <= now), leaving booking confirmed and seats unchanged', async () => {
      const { app, clock, userAToken, eventRepo, bookingRepo } = buildTestApp();
      const { id: eventId } = await seedEvent({ dateTime: soonerDate, seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.data.id as string;

      // Exact boundary: clock reaches event start time
      clock.setTime(soonerDate);
      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userAToken}`);

      expect(cancelRes.status).toBe(409);
      expect(cancelRes.body.error.code).toBe(ERROR_CODES.EVENT_ALREADY_STARTED);
      expect((await bookingRepo.findById(bookingId))?.status).toBe('confirmed');
      expect((await eventRepo.findById(eventId))?.seatsAvailable).toBe(8);
    });

    it('should handle 2 parallel cancel requests atomically (one 200, one 409 BOOKING_ALREADY_CANCELLED, seats returned once)', async () => {
      const { app, userAToken, eventRepo } = buildTestApp();
      const { id: eventId } = await seedEvent({ seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ tickets: 3 });
      const bookingId = bookRes.body.data.id as string;
      expect((await eventRepo.findById(eventId))?.seatsAvailable).toBe(7);

      const [first, second] = await Promise.all([
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${userAToken}`),
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${userAToken}`),
      ]);

      expect([first.status, second.status].sort()).toEqual([200, 409]);
      const conflict = first.status === 409 ? first : second;
      expect(conflict.body.error.code).toBe(ERROR_CODES.BOOKING_ALREADY_CANCELLED);
      expect((await eventRepo.findById(eventId))?.seatsAvailable).toBe(10);
    });

    it('should support MongoBookingRepository.revertCancellation and MongoEventRepository.releaseSeats missing-event check', async () => {
      const { clock, bookingRepo, eventRepo } = buildTestApp();
      const { id: eventId } = await seedEvent({ seatsAvailable: 10 });
      const booking = await bookingRepo.create({
        userId: userAId,
        eventId,
        tickets: 2,
        pricePerTicket: 100,
        totalPrice: 200,
        bookedAt: fixedNow,
        status: 'confirmed',
      });

      const claimed = await bookingRepo.claimCancellation(booking.id, userAId, clock.now());
      expect(claimed?.status).toBe('cancelled');
      expect(await bookingRepo.claimCancellation(booking.id, userAId, clock.now())).toBeNull();

      await bookingRepo.revertCancellation(booking.id, userAId);
      const reverted = await bookingRepo.findById(booking.id);
      expect(reverted?.status).toBe('confirmed');
      expect(reverted?.cancelledAt).toBeUndefined();

      expect(await eventRepo.releaseSeats(missingObjectId, 2, clock.now())).toBeNull();
    });
  });
});
