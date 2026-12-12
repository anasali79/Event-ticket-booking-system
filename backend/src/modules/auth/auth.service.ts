import type { Clock } from '../../common/clock';
import { ERROR_CODES } from '../../common/constants';
import { ConflictError, UnauthorizedError } from '../../common/errors';
import type { PublicUser, UserEntity, UserRepository } from '../users/user.repository';
import type { PasswordHasher } from './passwordHasher';
import type { TokenService } from './tokenService';
import type { LoginInput, RegisterInput } from './validators';

/**
 * Result returned after successful registration or login.
 */
export interface AuthResult {
  user: PublicUser;
  token: string;
}

function toPublicUser(user: UserEntity): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

/**
 * Application service encapsulating user registration and credential authentication rules.
 */
export class AuthService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
    private readonly clock: Clock,
  ) {}

  /**
   * Registers a new standard `'user'` account (ignoring any role supplied by caller).
   *
   * @param input - Validated registration fields.
   * @returns Public user record and signed JWT access token.
   * @throws {ConflictError} When the email is already registered (case-insensitive).
   */
  public async register(input: RegisterInput): Promise<AuthResult> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.userRepository.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictError('Email is already registered', ERROR_CODES.EMAIL_ALREADY_REGISTERED);
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    const created = await this.userRepository.create({
      name: input.name.trim(),
      email: normalizedEmail,
      passwordHash,
      // Enforce privilege boundary in the service layer regardless of request payload.
      role: 'user',
      createdAt: this.clock.now(),
    });

    const token = this.tokenService.sign({ sub: created.id, role: created.role });
    return {
      user: toPublicUser(created),
      token,
    };
  }

  /**
   * Authenticates an existing user and issues a fresh JWT token.
   * Always returns the same generic 401 error for unknown email or wrong password.
   *
   * @param input - Validated login credentials.
   * @returns Public user record and signed JWT access token.
   * @throws {UnauthorizedError} When credentials do not match any user.
   */
  public async login(input: LoginInput): Promise<AuthResult> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await this.userRepository.findByEmail(normalizedEmail);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password', ERROR_CODES.INVALID_CREDENTIALS);
    }

    const passwordMatches = await this.passwordHasher.compare(input.password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedError('Invalid email or password', ERROR_CODES.INVALID_CREDENTIALS);
    }

    const token = this.tokenService.sign({ sub: user.id, role: user.role });
    return {
      user: toPublicUser(user),
      token,
    };
  }
}
