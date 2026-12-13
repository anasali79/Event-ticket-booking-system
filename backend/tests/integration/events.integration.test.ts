import request from 'supertest';
import { createApp } from '../../src/app';
import { FixedClock } from '../../src/common/clock';
import { ERROR_CODES } from '../../src/common/constants';
import { JwtTokenService } from '../../src/modules/auth/tokenService';
import { MongoBookingRepository } from '../../src/modules/bookings/booking.repository';
import { EventModel } from '../../src/modules/events/event.model';
import { MongoEventRepository } from '../../src/modules/events/event.repository';
import { EventService } from '../../src/modules/events/event.service';
import {
  clearTestDatabase,
  setupTestDatabase,
  teardownTestDatabase,
} from '../helpers/db';

describe('Events HTTP CRUD integration (real MongoDB)', () => {
  const fixedNow = new Date('2026-12-20T12:00:00.000Z');
  const secret = 'events-integration-secret-at-least-32-chars';
  const missingObjectId = '507f1f77bcf86cd799439011';

  const validPayload = {
    eventCode: '  evt-2026-01  ',
    name: '  Winter Tech Summit  ',
    venue: '  Convention Hall A  ',
    category: 'conference' as const,
    dateTime: '2026-12-25T18:00:00.000Z',
    ticketPrice: 799.5,
    seatsAvailable: 120,
  };

  function buildEventsTestApp(): {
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

    const adminToken = tokenService.sign({ sub: 'admin-user-1', role: 'admin' });
    const userToken = tokenService.sign({ sub: 'regular-user-1', role: 'user' });
    return { app, clock, adminToken, userToken, eventRepo };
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

  describe('Authentication (401) and RBAC (403)', () => {
    it('should allow public GET /api/events without token and return 401 UNAUTHORIZED for mutating event routes', async () => {
      const { app } = buildEventsTestApp();

      const getRes = await request(app).get('/api/events');
      expect(getRes.status).toBe(200);
      expect(getRes.body.data).toEqual([]);

      const postRes = await request(app).post('/api/events').send(validPayload);
      const putRes = await request(app)
        .put(`/api/events/${missingObjectId}`)
        .send({ name: 'New' });
      const deleteRes = await request(app).delete(`/api/events/${missingObjectId}`);
      const badTokenPostRes = await request(app)
        .post('/api/events')
        .set('Authorization', 'Bearer invalid.jwt.token')
        .send(validPayload);

      for (const res of [postRes, putRes, deleteRes, badTokenPostRes]) {
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
      }
    });

    it('should return 403 FORBIDDEN when non-admin user calls POST, PUT, or DELETE /api/events', async () => {
      const { app, userToken } = buildEventsTestApp();

      const postRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(validPayload);
      const putRes = await request(app)
        .put(`/api/events/${missingObjectId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Attempted Edit' });
      const deleteRes = await request(app)
        .delete(`/api/events/${missingObjectId}`)
        .set('Authorization', `Bearer ${userToken}`);

      for (const res of [postRes, putRes, deleteRes]) {
        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe(ERROR_CODES.FORBIDDEN);
      }
    });
  });

  describe('POST /api/events', () => {
    it('should create an event as admin, normalize eventCode, set Clock timestamps, and persist in MongoDB', async () => {
      const { app, adminToken, eventRepo } = buildEventsTestApp();

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload);

      expect(res.status).toBe(201);
      expect(res.body.data).toMatchObject({
        eventCode: 'EVT-2026-01',
        name: 'Winter Tech Summit',
        venue: 'Convention Hall A',
        category: 'conference',
        dateTime: '2026-12-25T18:00:00.000Z',
        ticketPrice: 799.5,
        seatsAvailable: 120,
        createdAt: fixedNow.toISOString(),
        updatedAt: fixedNow.toISOString(),
      });
      expect(res.body.data.id).toEqual(expect.any(String));

      const persisted = await eventRepo.findById(res.body.data.id);
      expect(persisted?.eventCode).toBe('EVT-2026-01');
      expect(await eventRepo.findById(missingObjectId)).toBeNull();
    });

    it('should return 400 VALIDATION_ERROR for past dateTime, invalid price/seats, or NoSQL operator objects', async () => {
      const { app, adminToken } = buildEventsTestApp();

      const pastRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validPayload, dateTime: '2026-12-20T12:00:00.000Z' });
      const stringPriceRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validPayload, ticketPrice: '10' });
      const threeDecimalsRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validPayload, ticketPrice: 10.999 });
      const nosqlRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validPayload, eventCode: { $gt: '' } });

      for (const res of [pastRes, stringPriceRes, threeDecimalsRes, nosqlRes]) {
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
      }
    });

    it('should return 409 DUPLICATE_EVENT_CODE on sequential and parallel duplicate eventCode race [201, 409]', async () => {
      const { app, adminToken } = buildEventsTestApp();

      const [first, second] = await Promise.all([
        request(app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ ...validPayload, eventCode: 'race-evt-01' }),
        request(app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ ...validPayload, eventCode: 'RACE-EVT-01' }),
      ]);

      expect([first.status, second.status].sort()).toEqual([201, 409]);
      const conflictRes = first.status === 409 ? first : second;
      expect(conflictRes.body.error.code).toBe(ERROR_CODES.DUPLICATE_EVENT_CODE);
    });

    it('should enforce unique eventCode index directly in MongoEventRepository.create with 409', async () => {
      const { eventRepo } = buildEventsTestApp();
      await eventRepo.create({
        eventCode: 'IDX-DUP-01',
        name: 'First',
        venue: 'Hall 1',
        category: 'concert',
        dateTime: new Date('2026-12-25T18:00:00.000Z'),
        ticketPrice: 100,
        seatsAvailable: 10,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      });

      await expect(
        eventRepo.create({
          eventCode: 'idx-dup-01',
          name: 'Second',
          venue: 'Hall 2',
          category: 'concert',
          dateTime: new Date('2026-12-26T18:00:00.000Z'),
          ticketPrice: 100,
          seatsAvailable: 10,
          createdAt: fixedNow,
          updatedAt: fixedNow,
        }),
      ).rejects.toMatchObject({
        statusCode: 409,
        code: ERROR_CODES.DUPLICATE_EVENT_CODE,
      });
    });
  });

  describe('GET /api/events', () => {
    it('should return upcoming events sorted ascending by dateTime, including sold-out, while excluding past events', async () => {
      const { app, userToken } = buildEventsTestApp();

      // Insert past, boundary (equal to clock.now()), and future events directly via EventModel.create
      await EventModel.create([
        {
          eventCode: 'PAST-01',
          name: 'Past Event',
          venue: 'Old Arena',
          category: 'other',
          dateTime: new Date('2026-12-19T12:00:00.000Z'),
          ticketPrice: 50,
          seatsAvailable: 20,
          createdAt: fixedNow,
          updatedAt: fixedNow,
        },
        {
          eventCode: 'EXACT-NOW',
          name: 'Starting Now',
          venue: 'Arena Zero',
          category: 'sports',
          dateTime: fixedNow,
          ticketPrice: 50,
          seatsAvailable: 20,
          createdAt: fixedNow,
          updatedAt: fixedNow,
        },
        {
          eventCode: 'UP-LATE',
          name: 'Later Concert',
          venue: 'Arena Two',
          category: 'concert',
          dateTime: new Date('2026-12-29T18:00:00.000Z'),
          ticketPrice: 150,
          seatsAvailable: 45,
          createdAt: fixedNow,
          updatedAt: fixedNow,
        },
        {
          eventCode: 'UP-SOLDOUT',
          name: 'Sooner Sold-Out Theatre',
          venue: 'Theatre One',
          category: 'theatre',
          dateTime: new Date('2026-12-22T18:00:00.000Z'),
          ticketPrice: 200,
          seatsAvailable: 0,
          createdAt: fixedNow,
          updatedAt: fixedNow,
        },
      ]);

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'UP-SOLDOUT',
        'UP-LATE',
      ]);
      expect(res.body.data[0].seatsAvailable).toBe(0);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('should update partial and full mutable fields as admin and advance updatedAt', async () => {
      const { app, clock, adminToken } = buildEventsTestApp();

      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload);
      const eventId = createRes.body.data.id as string;

      clock.advanceMs(30 * 60 * 1000);
      const updateRes = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: ' evt-2026-01 ',
          name: 'Updated Tech Summit',
          venue: 'Main Auditorium',
          category: 'other',
          dateTime: '2026-12-27T20:00:00.000Z',
          ticketPrice: 999.99,
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data).toMatchObject({
        id: eventId,
        eventCode: 'EVT-2026-01',
        name: 'Updated Tech Summit',
        venue: 'Main Auditorium',
        category: 'other',
        dateTime: '2026-12-27T20:00:00.000Z',
        ticketPrice: 999.99,
        seatsAvailable: 120,
        createdAt: fixedNow.toISOString(),
        updatedAt: new Date(fixedNow.getTime() + 30 * 60 * 1000).toISOString(),
      });
    });

    it('should allow updating a past event when dateTime is omitted or unchanged', async () => {
      const { app, adminToken } = buildEventsTestApp();
      const pastDate = new Date('2026-12-15T18:00:00.000Z');
      const pastDoc = await EventModel.create({
        eventCode: 'PAST-UPD',
        name: 'Past Show',
        venue: 'Old Hall',
        category: 'theatre',
        dateTime: pastDate,
        ticketPrice: 100,
        seatsAvailable: 15,
        createdAt: pastDate,
        updatedAt: pastDate,
      });
      const pastId = pastDoc._id.toString();

      const omitDateRes = await request(app)
        .put(`/api/events/${pastId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Past Show Renamed' });

      const unchangedDateRes = await request(app)
        .put(`/api/events/${pastId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          dateTime: pastDate.toISOString(),
          venue: 'Renovated Old Hall',
        });

      expect(omitDateRes.status).toBe(200);
      expect(omitDateRes.body.data.name).toBe('Past Show Renamed');
      expect(unchangedDateRes.status).toBe(200);
      expect(unchangedDateRes.body.data.venue).toBe('Renovated Old Hall');
    });

    it('should reject changing dateTime to a past value with 400 VALIDATION_ERROR', async () => {
      const { app, adminToken } = buildEventsTestApp();
      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload);
      const eventId = createRes.body.data.id as string;

      const res = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ dateTime: '2026-12-19T12:00:00.000Z' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    });

    it('should reject seatsAvailable in PUT body with 400 and add-seats message', async () => {
      const { app, adminToken } = buildEventsTestApp();
      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload);
      const eventId = createRes.body.data.id as string;

      const res = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Valid Name', seatsAvailable: 200 });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
      expect(JSON.stringify(res.body.error.details)).toContain(
        'Cannot update seatsAvailable directly; use the add-seats endpoint',
      );
    });

    it('should return 400 for malformed id and 404 EVENT_NOT_FOUND for missing id', async () => {
      const { app, adminToken } = buildEventsTestApp();

      const badIdRes = await request(app)
        .put('/api/events/abcdefghijkl')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'New Name' });
      const missingRes = await request(app)
        .put(`/api/events/${missingObjectId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'New Name' });

      expect(badIdRes.status).toBe(400);
      expect(badIdRes.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
      expect(missingRes.status).toBe(404);
      expect(missingRes.body.error.code).toBe(ERROR_CODES.EVENT_NOT_FOUND);
    });

    it('should return 409 DUPLICATE_EVENT_CODE on update conflict via HTTP and directly in MongoEventRepository.updateById', async () => {
      const { app, adminToken, eventRepo } = buildEventsTestApp();

      const firstRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validPayload, eventCode: 'CODE-ONE' });
      const secondRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validPayload, eventCode: 'CODE-TWO' });
      const secondId = secondRes.body.data.id as string;

      const conflictHttp = await request(app)
        .put(`/api/events/${secondId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: firstRes.body.data.eventCode.toLowerCase() });

      expect(conflictHttp.status).toBe(409);
      expect(conflictHttp.body.error.code).toBe(ERROR_CODES.DUPLICATE_EVENT_CODE);

      await expect(
        eventRepo.updateById(secondId, {
          eventCode: 'CODE-ONE',
          updatedAt: fixedNow,
        }),
      ).rejects.toMatchObject({
        statusCode: 409,
        code: ERROR_CODES.DUPLICATE_EVENT_CODE,
      });

      expect(
        await eventRepo.updateById(missingObjectId, {
          name: 'Does Not Exist',
          updatedAt: fixedNow,
        }),
      ).toBeNull();
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('should delete an existing event as admin and return 204', async () => {
      const { app, adminToken, userToken, eventRepo } = buildEventsTestApp();

      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload);
      const eventId = createRes.body.data.id as string;

      const deleteRes = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(deleteRes.status).toBe(204);
      expect(deleteRes.text).toBe('');
      expect(await eventRepo.findById(eventId)).toBeNull();

      const listRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(listRes.body.data).toEqual([]);
    });

    it('should return 400 for malformed id and 404 EVENT_NOT_FOUND for missing id', async () => {
      const { app, adminToken } = buildEventsTestApp();

      const badIdRes = await request(app)
        .delete('/api/events/not-valid-id')
        .set('Authorization', `Bearer ${adminToken}`);
      const missingRes = await request(app)
        .delete(`/api/events/${missingObjectId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(badIdRes.status).toBe(400);
      expect(badIdRes.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
      expect(missingRes.status).toBe(404);
      expect(missingRes.body.error.code).toBe(ERROR_CODES.EVENT_NOT_FOUND);
    });
  });
});
