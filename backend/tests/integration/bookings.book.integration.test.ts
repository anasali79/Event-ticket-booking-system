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
import { clearTestDatabase, setupTestDatabase, teardownTestDatabase } from '../helpers/db';

describe('POST /api/events/:id/book integration (real MongoDB)', () => {
  const fixedNow = new Date('2026-12-20T12:00:00.000Z');
  const futureDate = new Date('2026-12-28T18:00:00.000Z');
  const secret = 'bookings-book-integration-secret-at-least-32';
  const missingObjectId = '507f1f77bcf86cd799439011';
  const regularUserId = new mongoose.Types.ObjectId().toString();
  const adminUserId = new mongoose.Types.ObjectId().toString();

  function buildBookTestApp(): {
    app: ReturnType<typeof createApp>;
    clock: FixedClock;
    userToken: string;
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

    const userToken = tokenService.sign({ sub: regularUserId, role: 'user' });
    const adminToken = tokenService.sign({ sub: adminUserId, role: 'admin' });
    return { app, clock, userToken, adminToken, eventRepo, bookingRepo };
  }

  async function seedEvent(overrides?: {
    eventCode?: string;
    dateTime?: Date;
    ticketPrice?: number;
    seatsAvailable?: number;
  }): Promise<{ id: string }> {
    const doc = await EventModel.create({
      eventCode: overrides?.eventCode ?? 'BOOK-EVT-01',
      name: 'Mumbai Jazz Showcase',
      venue: 'NCPA Tata Theatre',
      category: 'concert',
      dateTime: overrides?.dateTime ?? futureDate,
      ticketPrice: overrides?.ticketPrice ?? 19.99,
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
    const { app } = buildBookTestApp();
    const { id } = await seedEvent();

    const missingRes = await request(app).post(`/api/events/${id}/book`).send({ tickets: 1 });
    const invalidRes = await request(app)
      .post(`/api/events/${id}/book`)
      .set('Authorization', 'Bearer bad.jwt.token')
      .send({ tickets: 1 });

    for (const res of [missingRes, invalidRes]) {
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
    }
  });

  it('should allow both user and admin to book tickets, compute minor-unit totalPrice, and decrement seatsAvailable', async () => {
    const { app, clock, userToken, adminToken, eventRepo, bookingRepo } = buildBookTestApp();
    const { id } = await seedEvent({ ticketPrice: 19.99, seatsAvailable: 10 });

    clock.advanceMs(5 * 60 * 1000);
    const bookedAtIso = new Date(fixedNow.getTime() + 5 * 60 * 1000).toISOString();

    const userRes = await request(app)
      .post(`/api/events/${id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    const adminRes = await request(app)
      .post(`/api/events/${id}/book`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tickets: 2 });

    expect(userRes.status).toBe(201);
    expect(userRes.body.data).toEqual({
      id: expect.any(String),
      userId: regularUserId,
      eventId: id,
      tickets: 3,
      pricePerTicket: 19.99,
      totalPrice: 59.97,
      bookedAt: bookedAtIso,
      status: 'confirmed',
    });

    expect(adminRes.status).toBe(201);
    expect(adminRes.body.data).toMatchObject({
      userId: adminUserId,
      eventId: id,
      tickets: 2,
      pricePerTicket: 19.99,
      totalPrice: 39.98,
      status: 'confirmed',
    });

    const persistedEvent = await eventRepo.findById(id);
    expect(persistedEvent?.seatsAvailable).toBe(5);
    expect(await bookingRepo.findById(userRes.body.data.id)).not.toBeNull();
    expect(await bookingRepo.findById(missingObjectId)).toBeNull();
  });

  it('should preserve pricePerTicket snapshot after event price changes', async () => {
    const { app, userToken, adminToken, bookingRepo } = buildBookTestApp();
    const { id } = await seedEvent({ ticketPrice: 19.99, seatsAvailable: 10 });

    const firstBookRes = await request(app)
      .post(`/api/events/${id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    const priceUpdateRes = await request(app)
      .put(`/api/events/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 49.99 });

    const secondBookRes = await request(app)
      .post(`/api/events/${id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });

    expect(firstBookRes.status).toBe(201);
    expect(priceUpdateRes.status).toBe(200);
    expect(secondBookRes.status).toBe(201);
    expect(secondBookRes.body.data.pricePerTicket).toBe(49.99);
    expect(secondBookRes.body.data.totalPrice).toBe(99.98);

    const firstBookingDb = await bookingRepo.findById(firstBookRes.body.data.id);
    expect(firstBookingDb?.pricePerTicket).toBe(19.99);
    expect(firstBookingDb?.totalPrice).toBe(59.97);
  });

  it('should support booking a free event (ticketPrice: 0) and dateTime = now + 1s boundary', async () => {
    const { app, userToken } = buildBookTestApp();
    const { id } = await seedEvent({
      eventCode: 'FREE-BOUNDARY',
      ticketPrice: 0,
      seatsAvailable: 5,
      dateTime: new Date(fixedNow.getTime() + 1_000),
    });

    const res = await request(app)
      .post(`/api/events/${id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });

    expect(res.status).toBe(201);
    expect(res.body.data.pricePerTicket).toBe(0);
    expect(res.body.data.totalPrice).toBe(0);
  });

  it('should reject dateTime == now and past events with 409 EVENT_ALREADY_STARTED without modifying seats', async () => {
    const { app, userToken, eventRepo } = buildBookTestApp();
    const nowEvent = await seedEvent({
      eventCode: 'START-NOW',
      dateTime: fixedNow,
      seatsAvailable: 8,
    });
    const pastEvent = await seedEvent({
      eventCode: 'START-PAST',
      dateTime: new Date(fixedNow.getTime() - 60_000),
      seatsAvailable: 8,
    });

    for (const evt of [nowEvent, pastEvent]) {
      const res = await request(app)
        .post(`/api/events/${evt.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe(ERROR_CODES.EVENT_ALREADY_STARTED);
      expect((await eventRepo.findById(evt.id))?.seatsAvailable).toBe(8);
    }
    expect(await BookingModel.countDocuments()).toBe(0);
  });

  it('should return 400 INVALID_TICKET_COUNT for invalid ticket payloads without changing seats', async () => {
    const { app, userToken, eventRepo } = buildBookTestApp();
    const { id } = await seedEvent({ seatsAvailable: 10 });

    const invalidBodies: unknown[] = [
      {},
      { tickets: 0 },
      { tickets: -1 },
      { tickets: 1.5 },
      { tickets: '2' },
      { tickets: null },
      { tickets: { $gt: 0 } },
    ];

    for (const body of invalidBodies) {
      const res = await request(app)
        .post(`/api/events/${id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(body as object);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe(ERROR_CODES.INVALID_TICKET_COUNT);
    }

    expect((await eventRepo.findById(id))?.seatsAvailable).toBe(10);
    expect(await BookingModel.countDocuments()).toBe(0);
  });

  it('should return 400 VALIDATION_ERROR for malformed eventId and 404 EVENT_NOT_FOUND for unknown ObjectId', async () => {
    const { app, userToken } = buildBookTestApp();

    const badIdRes = await request(app)
      .post('/api/events/not-a-valid-id/book')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    const missingRes = await request(app)
      .post(`/api/events/${missingObjectId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });

    expect(badIdRes.status).toBe(400);
    expect(badIdRes.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error.code).toBe(ERROR_CODES.EVENT_NOT_FOUND);
  });

  it('should return 409 INSUFFICIENT_SEATS when requested tickets exceed available seats or event is sold out', async () => {
    const { app, userToken, eventRepo } = buildBookTestApp();
    const limited = await seedEvent({ eventCode: 'LIM-INT', seatsAvailable: 3 });
    const soldOut = await seedEvent({ eventCode: 'SOLD-INT', seatsAvailable: 0 });

    const overRes = await request(app)
      .post(`/api/events/${limited.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 4 });
    const soldOutRes = await request(app)
      .post(`/api/events/${soldOut.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });

    expect(overRes.status).toBe(409);
    expect(overRes.body.error.code).toBe(ERROR_CODES.INSUFFICIENT_SEATS);
    expect(soldOutRes.status).toBe(409);
    expect(soldOutRes.body.error.code).toBe(ERROR_CODES.INSUFFICIENT_SEATS);
    expect((await eventRepo.findById(limited.id))?.seatsAvailable).toBe(3);
    expect((await eventRepo.findById(soldOut.id))?.seatsAvailable).toBe(0);
    expect(await BookingModel.countDocuments()).toBe(0);
  });

  it('should handle 10 parallel bookings of 1 ticket on 5 seats atomically (5 succeed 201, 5 get 409, seats === 0)', async () => {
    const { app, userToken, eventRepo } = buildBookTestApp();
    const { id } = await seedEvent({
      eventCode: 'RACE-BOOK-5',
      seatsAvailable: 5,
      ticketPrice: 100,
    });

    const responses = await Promise.all(
      Array.from({ length: 10 }, () =>
        request(app)
          .post(`/api/events/${id}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: 1 }),
      ),
    );

    const successes = responses.filter((res) => res.status === 201);
    const rejections = responses.filter((res) => res.status === 409);

    expect(successes).toHaveLength(5);
    expect(rejections).toHaveLength(5);
    for (const rej of rejections) {
      expect(rej.body.error.code).toBe(ERROR_CODES.INSUFFICIENT_SEATS);
    }

    expect((await eventRepo.findById(id))?.seatsAvailable).toBe(0);
    expect(await BookingModel.countDocuments({ eventId: id })).toBe(5);
  });

  it('should return 409 EVENT_HAS_BOOKINGS when admin calls DELETE /api/events/:id on an event with bookings', async () => {
    const { app, userToken, adminToken, eventRepo } = buildBookTestApp();
    const { id } = await seedEvent({ eventCode: 'DEL-GUARD-01', seatsAvailable: 10 });

    const bookRes = await request(app)
      .post(`/api/events/${id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(bookRes.status).toBe(201);

    const deleteRes = await request(app)
      .delete(`/api/events/${id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(409);
    expect(deleteRes.body.error.code).toBe(ERROR_CODES.EVENT_HAS_BOOKINGS);
    expect(await eventRepo.findById(id)).not.toBeNull();
  });
});
