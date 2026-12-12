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
});
