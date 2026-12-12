import express from 'express';
import request from 'supertest';
import { asyncHandler } from '../../../src/common/asyncHandler';
import { NotFoundError } from '../../../src/common/errors';
import { createErrorHandler } from '../../../src/middleware/errorHandler';

describe('asyncHandler', () => {
  it('should forward rejected promises to the Express error handler', async () => {
    // Arrange
    const app = express();
    app.get(
      '/async-fail',
      asyncHandler(async () => {
        await Promise.resolve();
        throw new NotFoundError('Missing entity', 'EVENT_NOT_FOUND');
      }),
    );
    app.use(createErrorHandler({ isProduction: true }));

    // Act
    const response = await request(app).get('/async-fail');

    // Assert
    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: 'EVENT_NOT_FOUND',
        message: 'Missing entity',
      },
    });
  });

  it('should allow resolved async handlers to send their normal response', async () => {
    // Arrange
    const app = express();
    app.get(
      '/async-ok',
      asyncHandler(async (_req, res) => {
        await Promise.resolve();
        res.status(200).json({ data: { ok: true } });
      }),
    );
    app.use(createErrorHandler({ isProduction: true }));

    // Act
    const response = await request(app).get('/async-ok');

    // Assert
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: { ok: true } });
  });
});
