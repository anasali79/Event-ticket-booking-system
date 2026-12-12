import express from 'express';
import request from 'supertest';
import { ERROR_CODES } from '../../../src/common/constants';
import { createErrorHandler } from '../../../src/middleware/errorHandler';
import { validateBody } from '../../../src/middleware/validate';
import { bookTicketsSchema } from '../../../src/modules/bookings/booking.validators';

describe('Booking Zod validators', () => {
  describe('bookTicketsSchema', () => {
    it('should accept whole JSON numbers >= 1 and strip unknown fields', () => {
      expect(bookTicketsSchema.parse({ tickets: 1 })).toEqual({ tickets: 1 });
      expect(bookTicketsSchema.parse({ tickets: 5, extra: 'ignored' })).toEqual({ tickets: 5 });
      expect(bookTicketsSchema.parse({ tickets: 100_001 })).toEqual({ tickets: 100_001 });
    });

    it('should reject missing, zero, negative, float, string, null, non-finite, array, and object ticket counts', () => {
      const invalidPayloads: unknown[] = [
        {},
        { tickets: undefined },
        { tickets: 0 },
        { tickets: -1 },
        { tickets: -10 },
        { tickets: 1.5 },
        { tickets: '2' },
        { tickets: null },
        { tickets: Number.NaN },
        { tickets: Number.POSITIVE_INFINITY },
        { tickets: true },
        { tickets: [2] },
        { tickets: { $gt: 0 } },
        null,
      ];

      for (const payload of invalidPayloads) {
        expect(() => bookTicketsSchema.parse(payload)).toThrow();
      }
    });

    it('should produce HTTP 400 INVALID_TICKET_COUNT via validateBody for invalid ticket payloads', async () => {
      const app = express();
      app.use(express.json());
      app.post(
        '/probe/:id/book',
        validateBody(bookTicketsSchema, ERROR_CODES.INVALID_TICKET_COUNT),
        (req, res) => {
          res.status(200).json({ data: req.body });
        },
      );
      app.use(createErrorHandler({ isProduction: true }));

      const invalidBodies: unknown[] = [
        {},
        { tickets: 0 },
        { tickets: -1 },
        { tickets: 1.5 },
        { tickets: '2' },
        { tickets: null },
        { tickets: { $gte: 1 } },
      ];

      for (const body of invalidBodies) {
        const res = await request(app)
          .post('/probe/507f1f77bcf86cd799439011/book')
          .send(body as object);

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe(ERROR_CODES.INVALID_TICKET_COUNT);
      }
    });
  });
});
