import express from 'express';
import request from 'supertest';
import { FixedClock } from '../../../src/common/clock';
import { ERROR_CODES } from '../../../src/common/constants';
import { authenticate } from '../../../src/middleware/authenticate';
import { authorize } from '../../../src/middleware/authorize';
import { createErrorHandler } from '../../../src/middleware/errorHandler';
import { JwtTokenService } from '../../../src/modules/auth/tokenService';

describe('authenticate and authorize middleware', () => {
  const secret = 'middleware-test-secret-at-least-32-chars';
  const baseTime = new Date('2026-12-20T10:00:00.000Z');

  function buildMiddlewareTestApp(): {
    app: express.Express;
    clock: FixedClock;
    tokenService: JwtTokenService;
  } {
    const clock = new FixedClock(baseTime);
    const tokenService = new JwtTokenService({ secret, expiresIn: '1h' }, clock);
    const app = express();

    // Throw-away protected routes strictly inside this test file (never in production code).
    app.get('/probe-auth', authenticate(tokenService), (req, res) => {
      res.status(200).json({ data: { user: req.user } });
    });

    app.get('/probe-admin', authenticate(tokenService), authorize('admin'), (req, res) => {
      res.status(200).json({ data: { user: req.user } });
    });

    app.get('/probe-authorize-only', authorize('admin'), (_req, res) => {
      res.status(200).json({ data: { ok: true } });
    });

    app.use(createErrorHandler({ isProduction: true }));
    return { app, clock, tokenService };
  }

  describe('authenticate', () => {
    it('should return 401 UNAUTHORIZED when Authorization header is missing', async () => {
      const { app } = buildMiddlewareTestApp();

      const res = await request(app).get('/probe-auth');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
    });

    it('should return 401 UNAUTHORIZED for non-Bearer header or empty Bearer token', async () => {
      const { app } = buildMiddlewareTestApp();

      const basicRes = await request(app)
        .get('/probe-auth')
        .set('Authorization', 'Basic dXNlcjpwYXNz');
      const emptyBearerRes = await request(app)
        .get('/probe-auth')
        .set('Authorization', 'Bearer   ');

      expect(basicRes.status).toBe(401);
      expect(basicRes.body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
      expect(emptyBearerRes.status).toBe(401);
      expect(emptyBearerRes.body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
    });

    it('should return 401 UNAUTHORIZED for malformed, wrong-secret, or expired tokens', async () => {
      const { app, clock, tokenService } = buildMiddlewareTestApp();
      const otherService = new JwtTokenService(
        { secret: 'other-secret-key-with-32-plus-characters', expiresIn: '1h' },
        clock,
      );
      const wrongSecretToken = otherService.sign({ sub: 'u1', role: 'user' });
      const validToken = tokenService.sign({ sub: 'u1', role: 'user' });

      const malformedRes = await request(app)
        .get('/probe-auth')
        .set('Authorization', 'Bearer not.a.jwt');
      const wrongSecretRes = await request(app)
        .get('/probe-auth')
        .set('Authorization', `Bearer ${wrongSecretToken}`);

      clock.advanceMs(2 * 60 * 60 * 1000);
      const expiredRes = await request(app)
        .get('/probe-auth')
        .set('Authorization', `Bearer ${validToken}`);

      expect(malformedRes.status).toBe(401);
      expect(wrongSecretRes.status).toBe(401);
      expect(expiredRes.status).toBe(401);
      expect(expiredRes.body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
    });

    it('should populate req.user with id and role for a valid Bearer token', async () => {
      const { app, tokenService } = buildMiddlewareTestApp();
      const token = tokenService.sign({ sub: 'user-42', role: 'user' });

      const res = await request(app)
        .get('/probe-auth')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        data: {
          user: {
            id: 'user-42',
            role: 'user',
          },
        },
      });
    });
  });

  describe('authorize', () => {
    it('should return 403 FORBIDDEN when user role is not allowed or req.user is missing', async () => {
      const { app, tokenService } = buildMiddlewareTestApp();
      const userToken = tokenService.sign({ sub: 'user-1', role: 'user' });

      const forbiddenRes = await request(app)
        .get('/probe-admin')
        .set('Authorization', `Bearer ${userToken}`);
      const noUserRes = await request(app).get('/probe-authorize-only');

      expect(forbiddenRes.status).toBe(403);
      expect(forbiddenRes.body.error.code).toBe(ERROR_CODES.FORBIDDEN);
      expect(noUserRes.status).toBe(403);
      expect(noUserRes.body.error.code).toBe(ERROR_CODES.FORBIDDEN);
    });

    it('should allow access when user has an authorized role', async () => {
      const { app, tokenService } = buildMiddlewareTestApp();
      const adminToken = tokenService.sign({ sub: 'admin-1', role: 'admin' });

      const res = await request(app)
        .get('/probe-admin')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        data: {
          user: {
            id: 'admin-1',
            role: 'admin',
          },
        },
      });
    });
  });
});
