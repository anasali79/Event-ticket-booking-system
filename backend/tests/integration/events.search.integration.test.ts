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

describe('GET /api/events/search integration (real MongoDB)', () => {
  const fixedNow = new Date('2026-12-20T12:00:00.000Z');
  const secret = 'events-search-integration-secret-at-least-32-chars';

  function buildSearchTestApp(): {
    app: ReturnType<typeof createApp>;
    adminToken: string;
    userToken: string;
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

    const adminToken = tokenService.sign({ sub: 'admin-search-1', role: 'admin' });
    const userToken = tokenService.sign({ sub: 'user-search-1', role: 'user' });
    return { app, adminToken, userToken };
  }

  async function seedSearchCatalog(): Promise<void> {
    await EventModel.create([
      {
        eventCode: 'PAST-DEC10',
        name: 'Winter Past Gala',
        venue: 'Heritage Hall',
        category: 'theatre',
        dateTime: new Date('2026-12-10T00:00:00.000Z'),
        ticketPrice: 150,
        seatsAvailable: 20,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
      {
        eventCode: 'PAST-DEC15',
        name: 'Winter Rock Rewind',
        venue: 'Metro Stadium',
        category: 'concert',
        dateTime: new Date('2026-12-15T23:59:59.999Z'),
        ticketPrice: 300,
        seatsAvailable: 40,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
      {
        eventCode: 'EXACT-NOW',
        name: 'Winter Starting Now',
        venue: 'Metro Stadium',
        category: 'sports',
        dateTime: fixedNow,
        ticketPrice: 100,
        seatsAvailable: 10,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
      {
        eventCode: 'FUT-SOLDOUT',
        name: 'Rock .* (Unplugged)',
        venue: 'Grand Hall (North)',
        category: 'concert',
        dateTime: new Date('2026-12-22T18:00:00.000Z'),
        ticketPrice: 0,
        seatsAvailable: 0,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
      {
        eventCode: 'FUT-CONF-DEC25A',
        name: 'Winter Tech Summit',
        venue: 'Convention Center East',
        category: 'conference',
        dateTime: new Date('2026-12-25T00:00:00.000Z'),
        ticketPrice: 500,
        seatsAvailable: 120,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
      {
        eventCode: 'FUT-CONF-DEC25B',
        name: 'Winter Tech Expo',
        venue: 'Convention Center West',
        category: 'conference',
        dateTime: new Date('2026-12-25T23:59:59.999Z'),
        ticketPrice: 1200,
        seatsAvailable: 80,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
      {
        eventCode: 'FUT-DEC29',
        name: 'Year End Marathon',
        venue: 'City Olympic Park',
        category: 'sports',
        dateTime: new Date('2026-12-29T06:00:00.000Z'),
        ticketPrice: 250,
        seatsAvailable: 500,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
    ]);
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

  it('should return 401 UNAUTHORIZED without a token or with an invalid token', async () => {
    const { app } = buildSearchTestApp();

    const missingRes = await request(app).get('/api/events/search');
    const badRes = await request(app)
      .get('/api/events/search')
      .set('Authorization', 'Bearer malformed.token');

    for (const res of [missingRes, badRes]) {
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
    }
  });

  it('should mount /search before /:id and allow both user and admin roles', async () => {
    const { app, userToken, adminToken } = buildSearchTestApp();
    await seedSearchCatalog();

    const userRes = await request(app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${userToken}`);
    const adminRes = await request(app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(userRes.status).toBe(200);
    expect(adminRes.status).toBe(200);
    expect(userRes.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'FUT-SOLDOUT',
      'FUT-CONF-DEC25A',
      'FUT-CONF-DEC25B',
      'FUT-DEC29',
    ]);
    expect(adminRes.body.data).toHaveLength(4);
  });

  it('should treat empty query strings identically to omitted filters and return upcoming events ascending', async () => {
    const { app, userToken } = buildSearchTestApp();
    await seedSearchCatalog();

    const res = await request(app)
      .get(
        '/api/events/search?name=&venue=&category=&startDate=&endDate=&minPrice=&maxPrice=',
      )
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'FUT-SOLDOUT',
      'FUT-CONF-DEC25A',
      'FUT-CONF-DEC25B',
      'FUT-DEC29',
    ]);
  });

  it('should filter by partial case-insensitive name and venue while escaping regex metacharacters', async () => {
    const { app, userToken } = buildSearchTestApp();
    await seedSearchCatalog();

    const partialNameRes = await request(app)
      .get('/api/events/search?name=tech')
      .set('Authorization', `Bearer ${userToken}`);
    expect(partialNameRes.status).toBe(200);
    expect(partialNameRes.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'FUT-CONF-DEC25A',
      'FUT-CONF-DEC25B',
    ]);

    const partialVenueRes = await request(app)
      .get('/api/events/search?venue=convention')
      .set('Authorization', `Bearer ${userToken}`);
    expect(partialVenueRes.status).toBe(200);
    expect(partialVenueRes.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'FUT-CONF-DEC25A',
      'FUT-CONF-DEC25B',
    ]);

    const dotStarRes = await request(app)
      .get('/api/events/search?name=.*')
      .set('Authorization', `Bearer ${userToken}`);
    expect(dotStarRes.status).toBe(200);
    expect(dotStarRes.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'FUT-SOLDOUT',
    ]);

    const openParenRes = await request(app)
      .get('/api/events/search?name=(')
      .set('Authorization', `Bearer ${userToken}`);
    expect(openParenRes.status).toBe(200);
    expect(openParenRes.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'FUT-SOLDOUT',
    ]);
  });

  it('should filter by exact category and return 400 VALIDATION_ERROR for invalid category', async () => {
    const { app, userToken } = buildSearchTestApp();
    await seedSearchCatalog();

    const validRes = await request(app)
      .get('/api/events/search?category=sports')
      .set('Authorization', `Bearer ${userToken}`);
    expect(validRes.status).toBe(200);
    expect(validRes.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'FUT-DEC29',
    ]);

    const invalidRes = await request(app)
      .get('/api/events/search?category=CONCERT')
      .set('Authorization', `Bearer ${userToken}`);
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
  });

  it('should support inclusive YYYY-MM-DD and offset ISO dates, single-sided bounds, and past events when date filters are given', async () => {
    const { app, userToken } = buildSearchTestApp();
    await seedSearchCatalog();

    // Same-day YYYY-MM-DD covers 00:00:00.000Z through 23:59:59.999Z inclusively
    const singleDayRes = await request(app)
      .get('/api/events/search?startDate=2026-12-25&endDate=2026-12-25')
      .set('Authorization', `Bearer ${userToken}`);
    expect(singleDayRes.status).toBe(200);
    expect(singleDayRes.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'FUT-CONF-DEC25A',
      'FUT-CONF-DEC25B',
    ]);

    // Past range includes past events when date filter covers past
    const pastRangeRes = await request(app)
      .get('/api/events/search?startDate=2026-12-10&endDate=2026-12-15')
      .set('Authorization', `Bearer ${userToken}`);
    expect(pastRangeRes.status).toBe(200);
    expect(pastRangeRes.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'PAST-DEC10',
      'PAST-DEC15',
    ]);

    // Only startDate (includes past events >= startDate)
    const onlyStartRes = await request(app)
      .get('/api/events/search?startDate=2026-12-15T23:59:59.999Z')
      .set('Authorization', `Bearer ${userToken}`);
    expect(onlyStartRes.status).toBe(200);
    expect(onlyStartRes.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'PAST-DEC15',
      'EXACT-NOW',
      'FUT-SOLDOUT',
      'FUT-CONF-DEC25A',
      'FUT-CONF-DEC25B',
      'FUT-DEC29',
    ]);

    // Only endDate (includes past events <= endDate)
    const onlyEndRes = await request(app)
      .get('/api/events/search?endDate=2026-12-16T05:29:59.999%2B05%3A30')
      .set('Authorization', `Bearer ${userToken}`);
    expect(onlyEndRes.status).toBe(200);
    expect(onlyEndRes.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'PAST-DEC10',
      'PAST-DEC15',
    ]);
  });

  it('should return 400 VALIDATION_ERROR for invalid calendar dates, non-offset datetimes, or startDate > endDate', async () => {
    const { app, userToken } = buildSearchTestApp();

    const invalidDateUrls = [
      '/api/events/search?startDate=2026-02-30',
      '/api/events/search?endDate=not-a-date',
      '/api/events/search?startDate=2026-12-25T10:00:00',
      '/api/events/search?startDate=2026-12-26&endDate=2026-12-25',
      '/api/events/search?startDate=2026-12-25T12:00:01Z&endDate=2026-12-25T12:00:00Z',
    ];

    for (const url of invalidDateUrls) {
      const res = await request(app)
        .get(url)
        .set('Authorization', `Bearer ${userToken}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    }
  });

  it('should filter by inclusive minPrice and maxPrice and return 400 for negative, non-numeric, or minPrice > maxPrice', async () => {
    const { app, userToken } = buildSearchTestApp();
    await seedSearchCatalog();

    const rangeRes = await request(app)
      .get('/api/events/search?minPrice=0&maxPrice=500')
      .set('Authorization', `Bearer ${userToken}`);
    expect(rangeRes.status).toBe(200);
    expect(rangeRes.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'FUT-SOLDOUT',
      'FUT-CONF-DEC25A',
      'FUT-DEC29',
    ]);

    const onlyMinRes = await request(app)
      .get('/api/events/search?minPrice=500')
      .set('Authorization', `Bearer ${userToken}`);
    expect(onlyMinRes.status).toBe(200);
    expect(onlyMinRes.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'FUT-CONF-DEC25A',
      'FUT-CONF-DEC25B',
    ]);

    const onlyMaxRes = await request(app)
      .get('/api/events/search?maxPrice=0')
      .set('Authorization', `Bearer ${userToken}`);
    expect(onlyMaxRes.status).toBe(200);
    expect(onlyMaxRes.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'FUT-SOLDOUT',
    ]);

    const badPriceUrls = [
      '/api/events/search?minPrice=-1',
      '/api/events/search?maxPrice=abc',
      '/api/events/search?minPrice=NaN',
      '/api/events/search?minPrice=500&maxPrice=499',
    ];

    for (const url of badPriceUrls) {
      const res = await request(app)
        .get(url)
        .set('Authorization', `Bearer ${userToken}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    }
  });

  it('should combine all active filters with AND semantics, return 200 [] when nothing matches, and reject object injection', async () => {
    const { app, userToken } = buildSearchTestApp();
    await seedSearchCatalog();

    const combinedRes = await request(app)
      .get(
        '/api/events/search?name=winter&venue=convention&category=conference&startDate=2026-12-25&endDate=2026-12-25&minPrice=400&maxPrice=600',
      )
      .set('Authorization', `Bearer ${userToken}`);

    expect(combinedRes.status).toBe(200);
    expect(combinedRes.body.data.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'FUT-CONF-DEC25A',
    ]);

    const emptyRes = await request(app)
      .get('/api/events/search?name=nonexistent-show-xyz')
      .set('Authorization', `Bearer ${userToken}`);
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body.data).toEqual([]);

    const injectionUrls = [
      '/api/events/search?name[$ne]=x',
      '/api/events/search?venue[$regex]=.*',
      '/api/events/search?category[$in]=concert',
      '/api/events/search?minPrice[$gt]=0',
      '/api/events/search?name=Winter&name=Tech',
    ];

    for (const url of injectionUrls) {
      const res = await request(app)
        .get(url)
        .set('Authorization', `Bearer ${userToken}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    }
  });
});
