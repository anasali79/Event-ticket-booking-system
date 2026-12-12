import request from 'supertest';
import { createApp } from '../../src/app';
import { FixedClock } from '../../src/common/clock';
import { DOMAIN_LIMITS, ERROR_CODES } from '../../src/common/constants';
import { JwtTokenService } from '../../src/modules/auth/tokenService';
import { MongoBookingRepository } from '../../src/modules/bookings/booking.repository';
import { EventModel } from '../../src/modules/events/event.model';
import { MongoEventRepository } from '../../src/modules/events/event.repository';
import { EventService } from '../../src/modules/events/event.service';
import { clearTestDatabase, setupTestDatabase, teardownTestDatabase } from '../helpers/db';

describe('POST /api/events/:id/add-seats integration (real MongoDB)', () => {
  const fixedNow = new Date('2026-12-20T12:00:00.000Z');
  const futureDate = new Date('2026-12-28T18:00:00.000Z');
  const secret = 'events-add-seats-integration-secret-at-least-32';
  const missingObjectId = '507f1f77bcf86cd799439011';

  function buildAddSeatsTestApp(): {
    app: ReturnType<typeof createApp>;
    clock: FixedClock;
    adminToken: string;
    userToken: string;
    eventRepo: MongoEventRepository;
  } {
    const clock = new FixedClock(fixedNow);
    const tokenService = new JwtTokenService({ secret, expiresIn: '1d' }, clock);
    const eventRepo = new MongoEventRepository();
    const bookingRepo = new MongoBookingRepository();
    const eventService = new EventService(eventRepo, clock, bookingRepo);

    const app = createApp({
      env: {
        NODE_ENV: 'test',
        CORS_ORIGIN: 'http://localhost:5173',
      },
      clock,
      tokenService,
      eventService,
    });

    const adminToken = tokenService.sign({ sub: 'admin-add-seats-1', role: 'admin' });
    const userToken = tokenService.sign({ sub: 'user-add-seats-1', role: 'user' });
    return { app, clock, adminToken, userToken, eventRepo };
  }

  async function seedEvent(
    seatsAvailable: number,
    eventCode = 'SEAT-EVT-01',
  ): Promise<{ id: string }> {
    const doc = await EventModel.create({
      eventCode,
      name: 'Live Symphony Night',
      venue: 'City Philharmonic Hall',
      category: 'concert',
      dateTime: futureDate,
      ticketPrice: 450,
      seatsAvailable,
      createdAt: fixedNow,
      updatedAt: fixedNow,
    });
    return { id: doc._id.toString() };
  }

  beforeAll(async () => {
    await setupTestDatabase();
    await EventModel.init();
  }, 15000);

  afterEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it('should return 401 UNAUTHORIZED when Authorization token is missing or invalid', async () => {
    const { app } = buildAddSeatsTestApp();
    const { id } = await seedEvent(20);

    const missingRes = await request(app).post(`/api/events/${id}/add-seats`).send({ seats: 10 });
    const invalidRes = await request(app)
      .post(`/api/events/${id}/add-seats`)
      .set('Authorization', 'Bearer malformed.jwt.token')
      .send({ seats: 10 });

    for (const res of [missingRes, invalidRes]) {
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
    }
  });

  it('should return 403 FORBIDDEN when a non-admin user attempts to add seats', async () => {
    const { app, userToken, eventRepo } = buildAddSeatsTestApp();
    const { id } = await seedEvent(20);

    const res = await request(app)
      .post(`/api/events/${id}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 10 });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe(ERROR_CODES.FORBIDDEN);
    expect((await eventRepo.findById(id))?.seatsAvailable).toBe(20);
  });

  it('should increment seats as admin, advance updatedAt from Clock, and return 200 { data: updatedEvent }', async () => {
    const { app, clock, adminToken, eventRepo } = buildAddSeatsTestApp();
    const { id } = await seedEvent(25);

    clock.advanceMs(20 * 60 * 1000);
    const expectedUpdatedAt = new Date(fixedNow.getTime() + 20 * 60 * 1000).toISOString();

    const res = await request(app)
      .post(`/api/events/${id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 15 });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      id,
      eventCode: 'SEAT-EVT-01',
      name: 'Live Symphony Night',
      venue: 'City Philharmonic Hall',
      category: 'concert',
      dateTime: futureDate.toISOString(),
      ticketPrice: 450,
      seatsAvailable: 40,
      createdAt: fixedNow.toISOString(),
      updatedAt: expectedUpdatedAt,
    });

    const persisted = await eventRepo.findById(id);
    expect(persisted?.seatsAvailable).toBe(40);
    expect(persisted?.updatedAt.toISOString()).toBe(expectedUpdatedAt);
  });

  it('should allow adding seats to a sold-out event (0 -> n) and up to exact MAX_SEATS (100000)', async () => {
    const { app, adminToken, eventRepo } = buildAddSeatsTestApp();
    const soldOut = await seedEvent(0, 'SOLD-OUT-01');
    const nearCap = await seedEvent(DOMAIN_LIMITS.MAX_SEATS - 10, 'NEAR-CAP-01');

    const restockRes = await request(app)
      .post(`/api/events/${soldOut.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });

    const capRes = await request(app)
      .post(`/api/events/${nearCap.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 });

    expect(restockRes.status).toBe(200);
    expect(restockRes.body.data.seatsAvailable).toBe(50);
    expect((await eventRepo.findById(soldOut.id))?.seatsAvailable).toBe(50);

    expect(capRes.status).toBe(200);
    expect(capRes.body.data.seatsAvailable).toBe(DOMAIN_LIMITS.MAX_SEATS);
    expect((await eventRepo.findById(nearCap.id))?.seatsAvailable).toBe(DOMAIN_LIMITS.MAX_SEATS);
  });

  it('should return 400 VALIDATION_ERROR for missing, 0, negative, float, string, null, >100000, or NoSQL operator seats inputs', async () => {
    const { app, adminToken, eventRepo } = buildAddSeatsTestApp();
    const { id } = await seedEvent(30);

    const invalidBodies: unknown[] = [
      {},
      { seats: 0 },
      { seats: -5 },
      { seats: 1.5 },
      { seats: '5' },
      { seats: null },
      { seats: DOMAIN_LIMITS.MAX_SEATS + 1 },
      { seats: { $gt: 0 } },
    ];

    for (const body of invalidBodies) {
      const res = await request(app)
        .post(`/api/events/${id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(body as object);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    }

    expect((await eventRepo.findById(id))?.seatsAvailable).toBe(30);
  });

  it('should return 400 VALIDATION_ERROR for malformed id and 404 EVENT_NOT_FOUND for unknown ObjectId', async () => {
    const { app, adminToken } = buildAddSeatsTestApp();

    const badIdRes = await request(app)
      .post('/api/events/not-valid-id/add-seats')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 5 });
    const twelveCharRes = await request(app)
      .post('/api/events/abcdefghijkl/add-seats')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 5 });
    const unknownRes = await request(app)
      .post(`/api/events/${missingObjectId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 5 });

    expect(badIdRes.status).toBe(400);
    expect(badIdRes.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(twelveCharRes.status).toBe(400);
    expect(twelveCharRes.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(unknownRes.status).toBe(404);
    expect(unknownRes.body.error.code).toBe(ERROR_CODES.EVENT_NOT_FOUND);
  });

  it('should atomically apply 10 parallel requests adding 5 seats each without lost updates (+50 total)', async () => {
    const { app, adminToken, eventRepo } = buildAddSeatsTestApp();
    const { id } = await seedEvent(10, 'PARALLEL-50');

    const responses = await Promise.all(
      Array.from({ length: 10 }, () =>
        request(app)
          .post(`/api/events/${id}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ seats: 5 }),
      ),
    );

    for (const res of responses) {
      expect(res.status).toBe(200);
    }

    const persisted = await eventRepo.findById(id);
    expect(persisted?.seatsAvailable).toBe(60);
  });

  it('should atomically reject exceeding MAX_SEATS (100000) sequentially and under parallel contention', async () => {
    const { app, adminToken, eventRepo } = buildAddSeatsTestApp();
    const nearMax = await seedEvent(99_990, 'CAP-SEQ-01');

    const overCapRes = await request(app)
      .post(`/api/events/${nearMax.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 11 });

    expect(overCapRes.status).toBe(400);
    expect(overCapRes.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(overCapRes.body.error.message).toContain(`${DOMAIN_LIMITS.MAX_SEATS}`);
    expect((await eventRepo.findById(nearMax.id))?.seatsAvailable).toBe(99_990);

    const raceCap = await seedEvent(99_980, 'CAP-RACE-01');
    const raceResponses = await Promise.all(
      Array.from({ length: 10 }, () =>
        request(app)
          .post(`/api/events/${raceCap.id}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ seats: 5 }),
      ),
    );

    const successes = raceResponses.filter((r) => r.status === 200);
    const rejections = raceResponses.filter((r) => r.status === 400);

    expect(successes).toHaveLength(4);
    expect(rejections).toHaveLength(6);
    for (const rej of rejections) {
      expect(rej.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    }
    expect((await eventRepo.findById(raceCap.id))?.seatsAvailable).toBe(DOMAIN_LIMITS.MAX_SEATS);
  });
});
