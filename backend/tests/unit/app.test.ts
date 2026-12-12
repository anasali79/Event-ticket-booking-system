import request from 'supertest';
import { createApp } from '../../src/app';
import { FixedClock } from '../../src/common/clock';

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
    const allowedRes = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    const disallowedRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');

    // Assert
    expect(allowedRes.headers['x-content-type-options']).toBe('nosniff');
    expect(allowedRes.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(disallowedRes.headers['access-control-allow-origin']).toBeUndefined();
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
