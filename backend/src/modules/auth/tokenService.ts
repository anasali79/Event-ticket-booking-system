import jwt from 'jsonwebtoken';
import type { Clock } from '../../common/clock';
import { ERROR_CODES, USER_ROLES, type UserRole } from '../../common/constants';
import { UnauthorizedError } from '../../common/errors';

/**
 * Claims stored inside application JWT access tokens.
 */
export interface AuthTokenPayload {
  /** Subject identifier matching the authenticated user's id. */
  sub: string;
  /** Role authorized for RBAC checks. */
  role: UserRole;
}

/**
 * Configuration required by JwtTokenService.
 */
export interface TokenServiceConfig {
  /** Signing secret (at least 32 characters, supplied from validated env). */
  secret: string;
  /** Duration string such as '1d', '1h', '30m', '60s', or integer seconds. */
  expiresIn: string;
}

/**
 * Abstraction for issuing and verifying authentication tokens.
 */
export interface TokenService {
  /**
   * Signs an authentication token containing `sub` and `role`.
   */
  sign(payload: AuthTokenPayload): string;

  /**
   * Verifies a token and returns its validated claims or throws UnauthorizedError.
   */
  verify(token: string): AuthTokenPayload;
}

const DURATION_UNIT_SECONDS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 3600,
  d: 86400,
};

function parseDurationSeconds(expiresIn: string): number {
  const match = /^(\d+)([smhd]?)$/.exec(expiresIn.trim());
  if (!match) {
    throw new Error(`Invalid JWT_EXPIRES_IN duration format: "${expiresIn}"`);
  }
  const amount = Number(match[1]);
  const unit = match[2] || 's';
  const seconds = amount * DURATION_UNIT_SECONDS[unit];
  if (seconds <= 0) {
    throw new Error(`JWT_EXPIRES_IN duration must be positive: "${expiresIn}"`);
  }
  return seconds;
}

function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);
}

/**
 * JWT token service using HS256 signing and an injected Clock for deterministic expiry checks.
 */
export class JwtTokenService implements TokenService {
  private readonly secret: string;
  private readonly expiresInSeconds: number;
  private readonly clock: Clock;

  /**
   * Creates a JWT token service.
   *
   * @param config - JWT secret and expiry duration.
   * @param clock - Clock source used for `iat`, `exp`, and verification timestamp.
   */
  constructor(config: TokenServiceConfig, clock: Clock) {
    this.secret = config.secret;
    this.expiresInSeconds = parseDurationSeconds(config.expiresIn);
    this.clock = clock;
  }

  /** @inheritdoc */
  public sign(payload: AuthTokenPayload): string {
    const iat = Math.floor(this.clock.now().getTime() / 1000);
    const exp = iat + this.expiresInSeconds;
    return jwt.sign({ sub: payload.sub, role: payload.role, iat, exp }, this.secret);
  }

  /** @inheritdoc */
  public verify(token: string): AuthTokenPayload {
    const clockTimestamp = Math.floor(this.clock.now().getTime() / 1000);
    let decoded: string | jwt.JwtPayload;
    try {
      decoded = jwt.verify(token, this.secret, { clockTimestamp });
    } catch {
      throw new UnauthorizedError('Invalid or expired token', ERROR_CODES.UNAUTHORIZED);
    }

    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      typeof decoded.sub !== 'string' ||
      !decoded.sub ||
      !isUserRole(decoded.role)
    ) {
      throw new UnauthorizedError('Invalid or expired token', ERROR_CODES.UNAUTHORIZED);
    }

    return {
      sub: decoded.sub,
      role: decoded.role,
    };
  }
}
