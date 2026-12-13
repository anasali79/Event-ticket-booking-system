import request from 'supertest';
import { createApp, parseCorsOrigins } from '../../src/app';
import { FixedClock } from '../../src/common/clock';

describe('parseCorsOrigins', () => {
  it('should split comma-separated origins, trim whitespace, drop empty entries, and strip trailing slashes', () => {
    // Arrange
    const raw =
      ' http://localhost:5173/ , , https://boxoffice.vercel.app/ , https://admin.example.com ';

    // Act
    const origins = parseCorsOrigins(raw);

    // Assert
    expect(origins).toEqual([
      'http://localhost:5173',
      'https://boxoffice.vercel.app',
      'https://admin.example.com',
    ]);
  });
});

describe('createApp', () => {
  const baseDeps = {
    env: {
      NODE_ENV: 'test' as const,
      CORS_ORIGIN: 'http://localhost:5173',
    },
    clock: new FixedClock(new Date('2026-12-20T10:00:00.000Z')),
  };

  it('should return 200 { data: { status: "ok" } } on GET /api/health', async () => {
    // Arrange
    const app = createApp(baseDeps);

    // Act
    const response = await request(app).get('/api/health');

    // Assert
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: { status: 'ok' } });
  });

  it('should apply helmet security headers and CORS allow-list from env', async () => {
    // Arrange
    const app = createApp(baseDeps);

    // Act
    const allowedRes = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    const disallowedRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');

    // Assert
    expect(allowedRes.headers['x-content-type-options']).toBe('nosniff');
    expect(allowedRes.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(disallowedRes.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('should accept comma-separated origins in CORS_ORIGIN and reject unlisted origins', async () => {
    // Arrange
    const writeSpy = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const app = createApp({
      ...baseDeps,
      env: {
        NODE_ENV: 'production',
        CORS_ORIGIN: 'http://localhost:5173, https://boxoffice.vercel.app',
      },
    });

    try {
      // Act
      const localRes = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
      const prodRes = await request(app)
        .get('/api/health')
        .set('Origin', 'https://boxoffice.vercel.app');
      const evilRes = await request(app)
        .get('/api/health')
        .set('Origin', 'https://evil.example.com');

      // Assert
      expect(localRes.headers['access-control-allow-origin']).toBe('http://localhost:5173');
      expect(prodRes.headers['access-control-allow-origin']).toBe('https://boxoffice.vercel.app');
      expect(evilRes.headers['access-control-allow-origin']).toBeUndefined();
    } finally {
      writeSpy.mockRestore();
    }
  });

  it('should configure Express trust proxy to 1 for hosted reverse proxies', () => {
    // Arrange
    const devApp = createApp(baseDeps);
    const prodApp = createApp({
      ...baseDeps,
      env: { NODE_ENV: 'production', CORS_ORIGIN: 'https://boxoffice.vercel.app' },
    });

    // Assert
    expect(devApp.get('trust proxy')).toBe(1);
    expect(prodApp.get('trust proxy')).toBe(1);
  });

  it('should return 404 ROUTE_NOT_FOUND for unregistered routes', async () => {
    // Arrange
    const app = createApp(baseDeps);

    // Act
    const response = await request(app).get('/api/does-not-exist');

    // Assert
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
  });

  it('should mount morgan request logger in non-test environments and skip it when NODE_ENV is test', async () => {
    const writeSpy = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);

    try {
      const testApp = createApp(baseDeps);
      await request(testApp).get('/api/health');
      const testLogs = writeSpy.mock.calls.map(([chunk]) => String(chunk)).join('');
      expect(testLogs).not.toContain('GET /api/health');

      writeSpy.mockClear();
      const devApp = createApp({
        ...baseDeps,
        env: { NODE_ENV: 'development', CORS_ORIGIN: 'http://localhost:5173' },
      });
      await request(devApp).get('/api/health');
      const devLogs = writeSpy.mock.calls.map(([chunk]) => String(chunk)).join('');
      expect(devLogs).toContain('GET /api/health');
      expect(devLogs).toContain('200');

      writeSpy.mockClear();
      const prodApp = createApp({
        ...baseDeps,
        env: { NODE_ENV: 'production', CORS_ORIGIN: 'http://localhost:5173' },
      });
      await request(prodApp).get('/api/health');
      const prodLogs = writeSpy.mock.calls.map(([chunk]) => String(chunk)).join('');
      expect(prodLogs).toContain('GET /api/health');
      expect(prodLogs).toContain('200');
    } finally {
      writeSpy.mockRestore();
    }
  });
});
