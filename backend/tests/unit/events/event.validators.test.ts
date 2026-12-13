import express from 'express';
import request from 'supertest';
import { DOMAIN_LIMITS, ERROR_CODES, EVENT_CATEGORIES } from '../../../src/common/constants';
import { createErrorHandler } from '../../../src/middleware/errorHandler';
import { validateBody } from '../../../src/middleware/validate';
import {
  addSeatsSchema,
  createEventSchema,
  eventSearchQuerySchema,
  updateEventSchema,
} from '../../../src/modules/events/event.validators';

describe('Event Zod validators', () => {
  const validCreatePayload = {
    eventCode: '  evt-2026-01  ',
    name: '  Winter Tech Summit  ',
    venue: '  Grand Auditorium  ',
    category: 'conference' as const,
    dateTime: '2026-12-25T18:00:00.000Z',
    ticketPrice: 499.95,
    seatsAvailable: 250,
  };

  describe('createEventSchema', () => {
    it('should accept valid event payload, trim fields, uppercase eventCode, parse ISO dateTime to UTC Date, and strip extra fields', () => {
      // Arrange
      const payload = {
        ...validCreatePayload,
        extraIgnored: 'should-be-stripped',
      };

      // Act
      const parsed = createEventSchema.parse(payload);

      // Assert
      expect(parsed).toEqual({
        eventCode: 'EVT-2026-01',
        name: 'Winter Tech Summit',
        venue: 'Grand Auditorium',
        category: 'conference',
        dateTime: new Date('2026-12-25T18:00:00.000Z'),
        ticketPrice: 499.95,
        seatsAvailable: 250,
      });
      expect(parsed.dateTime).toBeInstanceOf(Date);
      expect((parsed as Record<string, unknown>).extraIgnored).toBeUndefined();
    });

    it('should accept boundary values including 0 price, max price, 0 seats, max seats, and offset ISO strings converted to UTC Date', () => {
      const minBoundary = createEventSchema.parse({
        eventCode: 'ABC',
        name: 'AB',
        venue: 'CD',
        category: EVENT_CATEGORIES[0],
        dateTime: '2026-12-25T23:30:00+05:30',
        ticketPrice: 0,
        seatsAvailable: 0,
      });

      const maxBoundary = createEventSchema.parse({
        eventCode: 'A'.repeat(DOMAIN_LIMITS.EVENT_CODE_MAX),
        name: 'N'.repeat(DOMAIN_LIMITS.EVENT_NAME_MAX),
        venue: 'V'.repeat(DOMAIN_LIMITS.EVENT_NAME_MAX),
        category: EVENT_CATEGORIES[EVENT_CATEGORIES.length - 1],
        dateTime: '2026-12-25T18:00:00Z',
        ticketPrice: DOMAIN_LIMITS.MAX_TICKET_PRICE,
        seatsAvailable: DOMAIN_LIMITS.MAX_SEATS,
      });

      expect(minBoundary.dateTime.toISOString()).toBe('2026-12-25T18:00:00.000Z');
      expect(minBoundary.ticketPrice).toBe(0);
      expect(minBoundary.seatsAvailable).toBe(0);
      expect(maxBoundary.ticketPrice).toBe(1_000_000);
      expect(maxBoundary.seatsAvailable).toBe(100_000);
    });

    it('should reject invalid eventCode values and NoSQL operator objects', () => {
      const badCodes: unknown[] = ['AB', 'A'.repeat(21), 'evt_01', 'evt 01', 123, { $gt: '' }];
      for (const eventCode of badCodes) {
        expect(() => createEventSchema.parse({ ...validCreatePayload, eventCode })).toThrow();
      }
    });

    it('should reject invalid name and venue lengths or non-strings', () => {
      const badTexts: unknown[] = [' ', 'A', 'X'.repeat(121), 42, { $ne: null }];
      for (const bad of badTexts) {
        expect(() => createEventSchema.parse({ ...validCreatePayload, name: bad })).toThrow();
        expect(() => createEventSchema.parse({ ...validCreatePayload, venue: bad })).toThrow();
      }
    });

    it('should reject invalid categories', () => {
      for (const category of ['CONCERT', 'festival', '', 123, { $in: ['concert'] }]) {
        expect(() => createEventSchema.parse({ ...validCreatePayload, category })).toThrow();
      }
    });

    it('should reject invalid dateTime strings and non-strings', () => {
      const badDates: unknown[] = [
        'not-a-date',
        '2026-12-25',
        '2026-12-25T18:00:00',
        '2026-02-30T10:00:00Z',
        Date.now(),
        new Date('2026-12-25T18:00:00Z'),
        { $gt: '2026-01-01' },
      ];

      for (const dateTime of badDates) {
        expect(() => createEventSchema.parse({ ...validCreatePayload, dateTime })).toThrow();
      }
    });

    it('should reject non-number, out-of-range, non-finite, or >2-decimal ticketPrice values', () => {
      const badPrices: unknown[] = [
        '10',
        '499.95',
        -0.01,
        1_000_000.01,
        19.999,
        1.005,
        Number.NaN,
        Number.POSITIVE_INFINITY,
        null,
        { $gt: 0 },
      ];

      for (const ticketPrice of badPrices) {
        expect(() => createEventSchema.parse({ ...validCreatePayload, ticketPrice })).toThrow();
      }
    });

    it('should reject non-integer, negative, over-max, string, or missing seatsAvailable values', () => {
      const badSeats: unknown[] = ['10', 10.5, -1, 100_001, Number.NaN, null, undefined, { $gt: 0 }];

      for (const seatsAvailable of badSeats) {
        expect(() =>
          createEventSchema.parse({ ...validCreatePayload, seatsAvailable }),
        ).toThrow();
      }
    });
  });

  describe('updateEventSchema', () => {
    it('should accept partial valid updates, normalize values, and strip unknown keys', () => {
      const parsed = updateEventSchema.parse({
        eventCode: '  upd-100 ',
        ticketPrice: 120.5,
        unknownField: 'ignored',
      });

      expect(parsed).toEqual({
        eventCode: 'UPD-100',
        ticketPrice: 120.5,
      });
      expect((parsed as Record<string, unknown>).unknownField).toBeUndefined();
      expect((parsed as Record<string, unknown>).seatsAvailable).toBeUndefined();
    });

    it('should reject seatsAvailable in update body with 400 and explicit add-seats message', async () => {
      const app = express();
      app.use(express.json());
      app.put('/probe/:id', validateBody(updateEventSchema), (req, res) => {
        res.status(200).json({ data: req.body });
      });
      app.use(createErrorHandler({ isProduction: true }));

      for (const seatsValue of [10, 0, null, 'invalid']) {
        const res = await request(app)
          .put('/probe/507f1f77bcf86cd799439011')
          .send({ name: 'Valid Name', seatsAvailable: seatsValue });

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
        expect(JSON.stringify(res.body.error.details)).toContain(
          'Cannot update seatsAvailable directly; use the add-seats endpoint',
        );
      }
    });

    it('should reject invalid partial fields on update', () => {
      expect(() => updateEventSchema.parse({ ticketPrice: '50' })).toThrow();
      expect(() => updateEventSchema.parse({ ticketPrice: 12.345 })).toThrow();
      expect(() => updateEventSchema.parse({ dateTime: '2026-12-25' })).toThrow();
      expect(() => updateEventSchema.parse({ eventCode: 'a' })).toThrow();
      expect(() => updateEventSchema.parse({ name: 'A' })).toThrow();
    });
  });

  describe('eventSearchQuerySchema', () => {
    it('should treat omitted and empty-string query params uniformly as undefined', () => {
      const omitted = eventSearchQuerySchema.parse({});
      const blanks = eventSearchQuerySchema.parse({
        name: '',
        venue: '   ',
        category: '',
        startDate: '',
        endDate: '  ',
        minPrice: '',
        maxPrice: ' ',
      });

      expect(omitted).toEqual({});
      expect(blanks).toEqual({
        name: undefined,
        venue: undefined,
        category: undefined,
        startDate: undefined,
        endDate: undefined,
        minPrice: undefined,
        maxPrice: undefined,
      });
    });

    it('should accept trimmed single-char or regex-metacharacter name/venue and valid categories', () => {
      for (const category of EVENT_CATEGORIES) {
        const parsed = eventSearchQuerySchema.parse({
          name: '  (  ',
          venue: '  .*  ',
          category,
        });

        expect(parsed).toEqual({
          name: '(',
          venue: '.*',
          category,
        });
      }
    });

    it('should convert YYYY-MM-DD startDate to 00:00:00.000Z and endDate to 23:59:59.999Z inclusively', () => {
      const parsed = eventSearchQuerySchema.parse({
        startDate: '2026-12-25',
        endDate: '2026-12-25',
      });

      expect(parsed.startDate?.toISOString()).toBe('2026-12-25T00:00:00.000Z');
      expect(parsed.endDate?.toISOString()).toBe('2026-12-25T23:59:59.999Z');
    });

    it('should accept leap-year YYYY-MM-DD and full ISO-8601 datetimes with Z or +HH:MM offsets', () => {
      const leapDay = eventSearchQuerySchema.parse({
        startDate: '2024-02-29',
        endDate: '2024-02-29',
      });
      const isoWithOffsets = eventSearchQuerySchema.parse({
        startDate: '2026-12-25T10:00:00Z',
        endDate: '2026-12-25T23:30:00+05:30',
      });

      expect(leapDay.startDate?.toISOString()).toBe('2024-02-29T00:00:00.000Z');
      expect(leapDay.endDate?.toISOString()).toBe('2024-02-29T23:59:59.999Z');
      expect(isoWithOffsets.startDate?.toISOString()).toBe('2026-12-25T10:00:00.000Z');
      expect(isoWithOffsets.endDate?.toISOString()).toBe('2026-12-25T18:00:00.000Z');
    });

    it('should reject invalid calendar dates, non-offset datetimes, invalid categories, and startDate > endDate', () => {
      const badDates = [
        '2026-02-30',
        '2025-02-29',
        '2026-13-01',
        '2026-00-10',
        '2026-04-31',
        '0050-01-01',
        '2026-12-25T18:00:00',
        '2026-02-30T10:00:00Z',
        'not-a-date',
      ];

      for (const badDate of badDates) {
        expect(() => eventSearchQuerySchema.parse({ startDate: badDate })).toThrow();
        expect(() => eventSearchQuerySchema.parse({ endDate: badDate })).toThrow();
      }

      expect(() => eventSearchQuerySchema.parse({ category: 'CONCERT' })).toThrow();
      expect(() => eventSearchQuerySchema.parse({ category: 'festival' })).toThrow();
      expect(() =>
        eventSearchQuerySchema.parse({ startDate: '2026-12-26', endDate: '2026-12-25' }),
      ).toThrow();
      expect(() =>
        eventSearchQuerySchema.parse({
          startDate: '2026-12-25T18:00:01Z',
          endDate: '2026-12-25T18:00:00Z',
        }),
      ).toThrow();
    });

    it('should parse finite non-negative minPrice/maxPrice strings and reject invalid or inverted prices', () => {
      expect(eventSearchQuerySchema.parse({ minPrice: '0', maxPrice: '0' })).toEqual({
        minPrice: 0,
        maxPrice: 0,
      });
      expect(eventSearchQuerySchema.parse({ minPrice: '.5', maxPrice: '2000000.50' })).toEqual({
        minPrice: 0.5,
        maxPrice: 2_000_000.5,
      });

      const badPrices = ['-1', '-0.01', 'abc', '10abc', '0x10', 'NaN', 'Infinity', '1e400'];
      for (const badPrice of badPrices) {
        expect(() => eventSearchQuerySchema.parse({ minPrice: badPrice })).toThrow();
        expect(() => eventSearchQuerySchema.parse({ maxPrice: badPrice })).toThrow();
      }

      expect(() => eventSearchQuerySchema.parse({ minPrice: '500', maxPrice: '499.99' })).toThrow();
    });

    it('should reject NoSQL object-style query injection and array parameters across all query fields', () => {
      const injectionPayloads: unknown[] = [
        { name: { $ne: 'x' } },
        { venue: { $regex: '.*' } },
        { category: { $in: ['concert'] } },
        { startDate: { $gt: '2026-01-01' } },
        { endDate: { $lt: '2026-12-31' } },
        { minPrice: { $gt: '0' } },
        { maxPrice: { $lt: '100' } },
        { name: ['Rock', 'Jazz'] },
        { category: ['concert', 'sports'] },
        { minPrice: ['10', '20'] },
      ];

      for (const payload of injectionPayloads) {
        expect(() => eventSearchQuerySchema.parse(payload)).toThrow();
      }
    });
  });

  describe('addSeatsSchema', () => {
    it('should accept integer seats from 1 up to DOMAIN_LIMITS.MAX_SEATS and strip unknown fields', () => {
      expect(addSeatsSchema.parse({ seats: 1 })).toEqual({ seats: 1 });
      expect(addSeatsSchema.parse({ seats: 50, extraField: 'ignored' })).toEqual({ seats: 50 });
      expect(addSeatsSchema.parse({ seats: DOMAIN_LIMITS.MAX_SEATS })).toEqual({
        seats: DOMAIN_LIMITS.MAX_SEATS,
      });
    });

    it('should reject missing, zero, negative, float, string, null, non-finite, over-max, and object seats payloads', () => {
      const invalidPayloads: unknown[] = [
        {},
        { seats: undefined },
        { seats: 0 },
        { seats: -1 },
        { seats: -100 },
        { seats: 1.5 },
        { seats: '5' },
        { seats: null },
        { seats: DOMAIN_LIMITS.MAX_SEATS + 1 },
        { seats: Number.NaN },
        { seats: Number.POSITIVE_INFINITY },
        { seats: true },
        { seats: [5] },
        { seats: { $gt: 0 } },
        null,
      ];

      for (const payload of invalidPayloads) {
        expect(() => addSeatsSchema.parse(payload)).toThrow();
      }
    });

    it('should produce HTTP 400 VALIDATION_ERROR via validateBody for invalid add-seats inputs', async () => {
      const app = express();
      app.use(express.json());
      app.post('/probe/:id/add-seats', validateBody(addSeatsSchema), (req, res) => {
        res.status(200).json({ data: req.body });
      });
      app.use(createErrorHandler({ isProduction: true }));

      const badBodies: unknown[] = [
        {},
        { seats: 0 },
        { seats: -5 },
        { seats: 1.5 },
        { seats: '5' },
        { seats: null },
        { seats: 100_001 },
      ];

      for (const body of badBodies) {
        const res = await request(app)
          .post('/probe/507f1f77bcf86cd799439011/add-seats')
          .send(body as object);

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
      }
    });
  });

  describe('optional imageUrl field', () => {
    it('should accept uploaded /api/events/images/:id paths and https/http URLs on create and null on update', () => {
      const withUploaded = createEventSchema.parse({
        ...validCreatePayload,
        imageUrl: '  /api/events/images/507f1f77bcf86cd799439011  ',
      });
      const withHttps = createEventSchema.parse({
        ...validCreatePayload,
        imageUrl: 'https://cdn.example.com/posters/show.jpg',
      });
      const cleared = updateEventSchema.parse({
        imageUrl: null,
      });

      expect((withUploaded as Record<string, unknown>).imageUrl).toBe(
        '/api/events/images/507f1f77bcf86cd799439011',
      );
      expect((withHttps as Record<string, unknown>).imageUrl).toBe(
        'https://cdn.example.com/posters/show.jpg',
      );
      expect((cleared as Record<string, unknown>).imageUrl).toBeNull();
    });

    it('should reject unsafe schemes, oversized URLs, and non-string imageUrl values', () => {
      const badUrls: unknown[] = [
        '',
        'javascript:alert(1)',
        'data:image/png;base64,abc',
        '/api/events/images/not-an-objectid',
        `https://cdn.example.com/${'a'.repeat(500)}`,
        { $ne: '' },
      ];

      for (const imageUrl of badUrls) {
        expect(() => createEventSchema.parse({ ...validCreatePayload, imageUrl })).toThrow();
        expect(() => updateEventSchema.parse({ imageUrl })).toThrow();
      }
    });
  });
});
