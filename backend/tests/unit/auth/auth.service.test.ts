import { FixedClock } from '../../../src/common/clock';
import { ERROR_CODES } from '../../../src/common/constants';
import { ConflictError, UnauthorizedError } from '../../../src/common/errors';
import { AuthService } from '../../../src/modules/auth/auth.service';
import { BcryptPasswordHasher } from '../../../src/modules/auth/passwordHasher';
import { JwtTokenService } from '../../../src/modules/auth/tokenService';
import { FakeUserRepository } from '../../helpers/fakeUserRepository';

describe('AuthService (unit)', () => {
  const fixedDate = new Date('2026-12-20T09:00:00.000Z');
  const secret = 'test-secret-key-with-at-least-32-characters';

  function createSut(): {
    service: AuthService;
    userRepo: FakeUserRepository;
    tokenService: JwtTokenService;
    hasher: BcryptPasswordHasher;
    clock: FixedClock;
  } {
    const userRepo = new FakeUserRepository();
    const clock = new FixedClock(fixedDate);
    const hasher = new BcryptPasswordHasher(4);
    const tokenService = new JwtTokenService({ secret, expiresIn: '1d' }, clock);
    const service = new AuthService(userRepo, hasher, tokenService, clock);
    return { service, userRepo, tokenService, hasher, clock };
  }

  describe('register', () => {
    it('should create a user with role "user", hashed password, and token without exposing passwordHash', async () => {
      // Arrange
      const { service, userRepo, tokenService, hasher } = createSut();

      // Act
      const result = await service.register({
        name: 'Anas Ali',
        email: 'Anas@Example.com',
        password: 'Password1',
      });

      // Assert
      expect(result.user).toEqual({
        id: expect.any(String),
        name: 'Anas Ali',
        email: 'anas@example.com',
        role: 'user',
        createdAt: fixedDate,
      });
      expect((result.user as unknown as Record<string, unknown>).passwordHash).toBeUndefined();

      const stored = await userRepo.findByEmail('anas@example.com');
      expect(stored).not.toBeNull();
      expect(stored!.passwordHash).not.toBe('Password1');
      expect(await hasher.compare('Password1', stored!.passwordHash)).toBe(true);
      expect(tokenService.verify(result.token)).toEqual({
        sub: result.user.id,
        role: 'user',
      });
    });

    it('should ignore any role passed at runtime so nobody can self-register as admin', async () => {
      // Arrange
      const { service } = createSut();
      const inputWithRole = {
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'Password1',
        role: 'admin',
      } as Parameters<AuthService['register']>[0];

      // Act
      const result = await service.register(inputWithRole);

      // Assert
      expect(result.user.role).toBe('user');
    });

    it('should reject duplicate email case-insensitively with 409 EMAIL_ALREADY_REGISTERED', async () => {
      // Arrange
      const { service } = createSut();
      await service.register({
        name: 'First User',
        email: 'dup@example.com',
        password: 'Password1',
      });

      // Act & Assert
      try {
        await service.register({
          name: 'Second User',
          email: '  DUP@Example.COM ',
          password: 'Password1',
        });
        fail('Expected ConflictError');
      } catch (err) {
        expect(err).toBeInstanceOf(ConflictError);
        expect((err as ConflictError).statusCode).toBe(409);
        expect((err as ConflictError).code).toBe(ERROR_CODES.EMAIL_ALREADY_REGISTERED);
      }
    });
  });

  describe('login', () => {
    it('should return public user and valid token for valid credentials', async () => {
      // Arrange
      const { service, tokenService } = createSut();
      await service.register({
        name: 'Anas Ali',
        email: 'anas@example.com',
        password: 'Password1',
      });

      // Act
      const result = await service.login({
        email: ' ANAS@example.com ',
        password: 'Password1',
      });

      // Assert
      expect(result.user.email).toBe('anas@example.com');
      expect((result.user as unknown as Record<string, unknown>).passwordHash).toBeUndefined();
      expect(tokenService.verify(result.token)).toEqual({
        sub: result.user.id,
        role: 'user',
      });
    });

    it('should return the exact same 401 INVALID_CREDENTIALS error for unknown email and wrong password', async () => {
      // Arrange
      const { service } = createSut();
      await service.register({
        name: 'Anas Ali',
        email: 'anas@example.com',
        password: 'Password1',
      });

      // Act
      let unknownEmailErr: unknown;
      try {
        await service.login({ email: 'nobody@example.com', password: 'Password1' });
      } catch (err) {
        unknownEmailErr = err;
      }

      let wrongPasswordErr: unknown;
      try {
        await service.login({ email: 'anas@example.com', password: 'WrongPassword1' });
      } catch (err) {
        wrongPasswordErr = err;
      }

      // Assert
      expect(unknownEmailErr).toBeInstanceOf(UnauthorizedError);
      expect(wrongPasswordErr).toBeInstanceOf(UnauthorizedError);
      expect((unknownEmailErr as UnauthorizedError).statusCode).toBe(401);
      expect((wrongPasswordErr as UnauthorizedError).statusCode).toBe(401);
      expect((unknownEmailErr as UnauthorizedError).code).toBe(ERROR_CODES.INVALID_CREDENTIALS);
      expect((wrongPasswordErr as UnauthorizedError).code).toBe(ERROR_CODES.INVALID_CREDENTIALS);
      expect((unknownEmailErr as UnauthorizedError).message).toBe(
        (wrongPasswordErr as UnauthorizedError).message,
      );
    });
  });
});
