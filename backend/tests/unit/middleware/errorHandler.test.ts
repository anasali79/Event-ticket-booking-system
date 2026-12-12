import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { ConflictError } from '../../../src/common/errors';
import { createErrorHandler, notFoundHandler } from '../../../src/middleware/errorHandler';

function buildTestApp(isProduction: boolean): express.Express {
  const app = express();

  app.get('/app-error', (_req, _res, next) => {
    next(new ConflictError('Duplicate code', 'DUPLICATE_EVENT_CODE', { eventCode: 'EVT-1' }));
  });

  app.get('/zod-error', (_req, _res, next) => {
    const schema = z.object({ tickets: z.number().int().min(1) });
    try {
      schema.parse({ tickets: 0 });
    } catch (err) {
      next(err);
    }
  });

  app.get('/unknown-error', (_req, _res, next) => {
    next(new Error('Database exploded internally'));
  });

  app.use(notFoundHandler);
  app.use(createErrorHandler({ isProduction }));
  return app;
}

describe('errorHandler and notFoundHandler', () => {
  it('should serialize AppError with its statusCode, code, message, and details', async () => {
    // Arrange
    const app = buildTestApp(false);

    // Act
    const response = await request(app).get('/app-error');

    // Assert
    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: {
        code: 'DUPLICATE_EVENT_CODE',
        message: 'Duplicate code',
        details: { eventCode: 'EVT-1' },
      },
    });
  });

  it('should map ZodError to 400 VALIDATION_ERROR with issue details', async () => {
    // Arrange
    const app = buildTestApp(false);

    // Act
    const response = await request(app).get('/zod-error');

    // Assert
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.message).toBe('Validation failed');
    expect(Array.isArray(response.body.error.details)).toBe(true);
    expect(response.body.error.details.length).toBeGreaterThan(0);
  });

  it('should return 500 INTERNAL_ERROR without a stack trace in production', async () => {
    // Arrange
    const app = buildTestApp(true);

    // Act
    const response = await request(app).get('/unknown-error');

    // Assert
    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
      },
    });
    expect(JSON.stringify(response.body)).not.toContain('Database exploded internally');
    expect(JSON.stringify(response.body)).not.toContain('stack');
  });

  it('should include error details in non-production for unknown errors', async () => {
    // Arrange
    const app = buildTestApp(false);

    // Act
    const response = await request(app).get('/unknown-error');

    // Assert
    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe('INTERNAL_ERROR');
    expect(response.body.error.details).toBeDefined();
  });

  it('should return 404 ROUTE_NOT_FOUND for unknown routes', async () => {
    // Arrange
    const app = buildTestApp(false);

    // Act
    const response = await request(app).get('/does-not-exist');

    // Assert
    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'Route GET /does-not-exist not found',
      },
    });
  });
});
