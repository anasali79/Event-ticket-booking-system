import request from 'supertest';
import { createApp } from '../../src/app';
import { FixedClock } from '../../src/common/clock';
import { ERROR_CODES } from '../../src/common/constants';
import { AuthService } from '../../src/modules/auth/auth.service';
import { BcryptPasswordHasher } from '../../src/modules/auth/passwordHasher';
import { JwtTokenService } from '../../src/modules/auth/tokenService';
import { UserModel } from '../../src/modules/users/user.model';
import { MongoUserRepository } from '../../src/modules/users/user.repository';
import {
  clearTestDatabase,
  setupTestDatabase,
  teardownTestDatabase,
} from '../helpers/db';

describe('Auth HTTP endpoints integration (real MongoDB)', () => {
  const fixedNow = new Date('2026-12-20T12:00:00.000Z');
  const secret = 'integration-test-secret-at-least-32-chars';

  function buildAuthTestApp(rateLimitMax = 100): ReturnType<typeof createApp> {
    const clock = new FixedClock(fixedNow);
    const userRepo = new MongoUserRepository();
    const hasher = new BcryptPasswordHasher(4);
    const tokenService = new JwtTokenService({ secret, expiresIn: '1d' }, clock);
    const authService = new AuthService(userRepo, hasher, tokenService, clock);

    return createApp({
      env: {
        NODE_ENV: 'test',
        CORS_ORIGIN: 'http://localhost:5173',
      },
      clock,
      authService,
      authRateLimit: {
        windowMs: 60_000,
        max: rateLimitMax,
      },
    });
  }

  beforeAll(async () => {
    await setupTestDatabase();
    await UserModel.init();
  }, 15000);

  afterEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  describe('POST /api/auth/register', () => {
    it('should register a new user, return 201 with user + token, and ignore role in body', async () => {
      // Arrange
      const app = buildAuthTestApp();

      // Act
      const res = await request(app).post('/api/auth/register').send({
        name: 'Anas Ali',
        email: 'Anas.Ali@Example.com',
        password: 'Password1',
        role: 'admin',
      });

      // Assert
      expect(res.status).toBe(201);
      expect(res.body.data.token).toEqual(expect.any(String));
      expect(res.body.data.user).toMatchObject({
        name: 'Anas Ali',
        email: 'anas.ali@example.com',
        role: 'user',
      });
      expect(res.body.data.user.id).toEqual(expect.any(String));
      expect(res.body.data.user.passwordHash).toBeUndefined();

      const repo = new MongoUserRepository();
      const fetched = await repo.findById(res.body.data.user.id);
      const missing = await repo.findById('507f1f77bcf86cd799439011');
      expect(fetched?.email).toBe('anas.ali@example.com');
      expect(missing).toBeNull();
    });

    it('should enforce unique email index directly at MongoUserRepository.create with 409', async () => {
      const repo = new MongoUserRepository();
      await repo.create({
        name: 'First',
        email: 'unique-index@example.com',
        passwordHash: 'hashed',
        role: 'user',
        createdAt: fixedNow,
      });

      await expect(
        repo.create({
          name: 'Second',
          email: 'UNIQUE-INDEX@example.com',
          passwordHash: 'hashed',
          role: 'user',
          createdAt: fixedNow,
        }),
      ).rejects.toMatchObject({
        statusCode: 409,
        code: ERROR_CODES.EMAIL_ALREADY_REGISTERED,
      });
    });

    it('should return 400 VALIDATION_ERROR for invalid fields or NoSQL operator objects', async () => {
      const app = buildAuthTestApp();

      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'A', email: { $gt: '' }, password: 'weak' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    });

    it('should return 409 EMAIL_ALREADY_REGISTERED for duplicate email (case-insensitive & parallel)', async () => {
      const app = buildAuthTestApp();

      const [first, second] = await Promise.all([
        request(app).post('/api/auth/register').send({
          name: 'First User',
          email: 'race@example.com',
          password: 'Password1',
        }),
        request(app).post('/api/auth/register').send({
          name: 'Second User',
          email: 'RACE@Example.com',
          password: 'Password1',
        }),
      ]);

      const statuses = [first.status, second.status].sort();
      expect(statuses).toEqual([201, 409]);
      const conflictRes = first.status === 409 ? first : second;
      expect(conflictRes.body.error.code).toBe(ERROR_CODES.EMAIL_ALREADY_REGISTERED);
    });
  });

  describe('POST /api/auth/login', () => {
    it('should return 200 with user + token for valid credentials and never expose passwordHash', async () => {
      const app = buildAuthTestApp();
      await request(app).post('/api/auth/register').send({
        name: 'Login User',
        email: 'login@example.com',
        password: 'Password1',
      });

      const res = await request(app).post('/api/auth/login').send({
        email: ' LOGIN@example.com ',
        password: 'Password1',
      });

      expect(res.status).toBe(200);
      expect(res.body.data.user.email).toBe('login@example.com');
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(res.body.data.token).toEqual(expect.any(String));
    });

    it('should return identical 401 INVALID_CREDENTIALS for unknown email and wrong password', async () => {
      const app = buildAuthTestApp();
      await request(app).post('/api/auth/register').send({
        name: 'Login User',
        email: 'login@example.com',
        password: 'Password1',
      });

      const unknownRes = await request(app)
        .post('/api/auth/login')
        .send({ email: 'unknown@example.com', password: 'Password1' });
      const wrongPassRes = await request(app)
        .post('/api/auth/login')
        .send({ email: 'login@example.com', password: 'WrongPassword1' });

      expect(unknownRes.status).toBe(401);
      expect(wrongPassRes.status).toBe(401);
      expect(unknownRes.body.error.code).toBe(ERROR_CODES.INVALID_CREDENTIALS);
      expect(wrongPassRes.body.error.code).toBe(ERROR_CODES.INVALID_CREDENTIALS);
      expect(unknownRes.body.error.message).toBe(wrongPassRes.body.error.message);
    });

    it('should return 400 VALIDATION_ERROR on invalid login payload', async () => {
      const app = buildAuthTestApp();

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'not-email', password: '' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    });
  });

  describe('Auth rate limiting', () => {
    it('should mount default auth rate limit when no override is supplied', async () => {
      const clock = new FixedClock(fixedNow);
      const userRepo = new MongoUserRepository();
      const hasher = new BcryptPasswordHasher(4);
      const tokenService = new JwtTokenService({ secret, expiresIn: '1d' }, clock);
      const authService = new AuthService(userRepo, hasher, tokenService, clock);
      const app = createApp({
        env: { NODE_ENV: 'test', CORS_ORIGIN: 'http://localhost:5173' },
        clock,
        authService,
      });

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'a@b.com', password: 'Password1' });

      expect(res.status).toBe(401);
      expect(res.headers['ratelimit-limit']).toBeDefined();
    });

    it('should return 429 RATE_LIMIT_EXCEEDED in standard error format when auth limit is exceeded', async () => {
      const app = buildAuthTestApp(2);

      await request(app).post('/api/auth/login').send({ email: 'a@b.com', password: 'Password1' });
      await request(app).post('/api/auth/login').send({ email: 'a@b.com', password: 'Password1' });
      const blocked = await request(app)
        .post('/api/auth/login')
        .send({ email: 'a@b.com', password: 'Password1' });

      expect(blocked.status).toBe(429);
      expect(blocked.body.error.code).toBe(ERROR_CODES.RATE_LIMIT_EXCEEDED);
    });
  });
});
