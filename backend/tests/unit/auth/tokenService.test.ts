import jwt from 'jsonwebtoken';
import { FixedClock } from '../../../src/common/clock';
import { UnauthorizedError } from '../../../src/common/errors';
import { JwtTokenService } from '../../../src/modules/auth/tokenService';

describe('JwtTokenService', () => {
  const secret = 'test-secret-key-with-at-least-32-characters';
  const baseTime = new Date('2026-12-20T10:00:00.000Z');

  it('should sign a token containing sub and role claims', () => {
    // Arrange
    const clock = new FixedClock(baseTime);
    const service = new JwtTokenService({ secret, expiresIn: '1h' }, clock);

    // Act
    const token = service.sign({ sub: 'user-123', role: 'user' });
    const decoded = jwt.decode(token) as jwt.JwtPayload;

    // Assert
    expect(typeof token).toBe('string');
    expect(decoded.sub).toBe('user-123');
    expect(decoded.role).toBe('user');
    expect(decoded.exp).toBe(Math.floor(baseTime.getTime() / 1000) + 3600);
  });

  it('should verify a valid token and return its payload', () => {
    // Arrange
    const clock = new FixedClock(baseTime);
    const service = new JwtTokenService({ secret, expiresIn: '1d' }, clock);
    const token = service.sign({ sub: 'admin-1', role: 'admin' });

    // Act
    clock.advanceMs(60 * 60 * 1000);
    const payload = service.verify(token);

    // Assert
    expect(payload).toEqual({ sub: 'admin-1', role: 'admin' });
  });

  it('should reject a tampered token', () => {
    // Arrange
    const clock = new FixedClock(baseTime);
    const service = new JwtTokenService({ secret, expiresIn: '1d' }, clock);
    const token = service.sign({ sub: 'user-1', role: 'user' });
    const parts = token.split('.');
    const tampered = `${parts[0]}.${parts[1]}.tampered-signature`;

    // Act & Assert
    expect(() => service.verify(tampered)).toThrow(UnauthorizedError);
  });

  it('should reject a token signed with a different secret', () => {
    // Arrange
    const clock = new FixedClock(baseTime);
    const issuer = new JwtTokenService(
      { secret: 'another-secret-key-at-least-32-chars-long', expiresIn: '1d' },
      clock,
    );
    const verifier = new JwtTokenService({ secret, expiresIn: '1d' }, clock);
    const token = issuer.sign({ sub: 'user-1', role: 'user' });

    // Act & Assert
    expect(() => verifier.verify(token)).toThrow(UnauthorizedError);
  });

  it('should reject an expired token based on injected Clock time', () => {
    // Arrange
    const clock = new FixedClock(baseTime);
    const service = new JwtTokenService({ secret, expiresIn: '1h' }, clock);
    const token = service.sign({ sub: 'user-1', role: 'user' });

    // Act
    clock.advanceMs(60 * 60 * 1000 + 1000);

    // Assert
    expect(() => service.verify(token)).toThrow(UnauthorizedError);
  });

  it('should reject a token with malformed payload claims and invalid expiresIn config', () => {
    const clock = new FixedClock(baseTime);
    const service = new JwtTokenService({ secret, expiresIn: '30m' }, clock);
    const numericSecondsService = new JwtTokenService({ secret, expiresIn: '60' }, clock);
    const badClaimsToken = jwt.sign({ sub: 123, role: 'superadmin' }, secret);

    const numericToken = numericSecondsService.sign({ sub: 'u2', role: 'user' });
    expect(numericSecondsService.verify(numericToken)).toEqual({ sub: 'u2', role: 'user' });
    expect(() => service.verify(badClaimsToken)).toThrow(UnauthorizedError);
    expect(() => new JwtTokenService({ secret, expiresIn: 'invalid' }, clock)).toThrow(
      /JWT_EXPIRES_IN|duration/i,
    );
    expect(() => new JwtTokenService({ secret, expiresIn: '0s' }, clock)).toThrow(
      /JWT_EXPIRES_IN|positive/i,
    );
  });
});
