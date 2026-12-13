import express from 'express';
import multer from 'multer';
import request from 'supertest';
import { z } from 'zod';
import { ERROR_CODES } from '../../../src/common/constants';
import { ConflictError } from '../../../src/common/errors';
import { createErrorHandler, notFoundHandler } from '../../../src/middleware/errorHandler';

function buildTestApp(isProduction: boolean): express.Express {
  const app = express();
  app.use(express.json({ limit: '100b' }));

  app.post('/echo', (req, res) => {
    res.status(200).json({ data: req.body });
  });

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

  app.get('/payload-too-large-err', (_req, _res, next) => {
    const err = Object.assign(new Error('request entity too large'), {
      type: 'entity.too.large',
      status: 413,
    });
    next(err);
  });

  app.get('/unknown-error', (_req, _res, next) => {
    next(new Error('Database exploded internally'));
  });

  app.get('/multer-size-err', (_req, _res, next) => {
    next(new multer.MulterError('LIMIT_FILE_SIZE', 'image'));
  });

  app.get('/multer-field-err', (_req, _res, next) => {
    next(new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'other'));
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

  it('should map body-parser 413 entity.too.large errors to 413 PAYLOAD_TOO_LARGE', async () => {
    // Arrange
    const app = buildTestApp(true);

    // Act
    const middlewareRes = await request(app).get('/payload-too-large-err');
    const oversizedBodyRes = await request(app)
      .post('/echo')
      .send({ payload: 'x'.repeat(250) });

    // Assert
    for (const response of [middlewareRes, oversizedBodyRes]) {
      expect(response.status).toBe(413);
      expect(response.body).toEqual({
        error: {
          code: ERROR_CODES.PAYLOAD_TOO_LARGE,
          message: expect.any(String),
        },
      });
    }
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

  it('should map MulterError LIMIT_FILE_SIZE to 413 PAYLOAD_TOO_LARGE and other MulterError to 400 VALIDATION_ERROR', async () => {
    const app = buildTestApp(true);

    const sizeRes = await request(app).get('/multer-size-err');
    expect(sizeRes.status).toBe(413);
    expect(sizeRes.body).toEqual({
      error: {
        code: ERROR_CODES.PAYLOAD_TOO_LARGE,
        message: 'Image file exceeds maximum size limit',
      },
    });

    const fieldRes = await request(app).get('/multer-field-err');
    expect(fieldRes.status).toBe(400);
    expect(fieldRes.body).toEqual({
      error: {
        code: ERROR_CODES.VALIDATION_ERROR,
        message: expect.any(String),
      },
    });
  });
});
