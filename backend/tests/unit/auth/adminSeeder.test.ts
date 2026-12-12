import { FixedClock } from '../../../src/common/clock';
import { seedAdmin } from '../../../src/modules/auth/adminSeeder';
import { BcryptPasswordHasher } from '../../../src/modules/auth/passwordHasher';
import { FakeUserRepository } from '../../helpers/fakeUserRepository';

describe('seedAdmin', () => {
  const fixedNow = new Date('2026-12-20T08:00:00.000Z');

  it('should create an admin user when none exists with that email', async () => {
    // Arrange
    const userRepo = new FakeUserRepository();
    const hasher = new BcryptPasswordHasher(4);
    const clock = new FixedClock(fixedNow);

    // Act
    const result = await seedAdmin({
      name: 'Site Admin',
      email: 'Admin@Example.com',
      password: 'AdminPassword123',
      userRepository: userRepo,
      passwordHasher: hasher,
      clock,
    });

    // Assert
    expect(result.created).toBe(true);
    expect(result.user.role).toBe('admin');
    expect(result.user.email).toBe('admin@example.com');
    const stored = await userRepo.findByEmail('admin@example.com');
    expect(stored).not.toBeNull();
    expect(await hasher.compare('AdminPassword123', stored!.passwordHash)).toBe(true);
  });

  it('should be idempotent so running twice leaves a single admin', async () => {
    // Arrange
    const userRepo = new FakeUserRepository();
    const hasher = new BcryptPasswordHasher(4);
    const clock = new FixedClock(fixedNow);
    const params = {
      name: 'Site Admin',
      email: 'admin@example.com',
      password: 'AdminPassword123',
      userRepository: userRepo,
      passwordHasher: hasher,
      clock,
    };

    // Act
    const first = await seedAdmin(params);
    const second = await seedAdmin(params);

    // Assert
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.user.id).toBe(first.user.id);
    expect(second.user.role).toBe('admin');
  });

  it('should refuse to run when ADMIN_PASSWORD breaks the password rule or required fields are missing', async () => {
    // Arrange
    const userRepo = new FakeUserRepository();
    const hasher = new BcryptPasswordHasher(4);
    const clock = new FixedClock(fixedNow);

    // Act & Assert
    await expect(
      seedAdmin({
        name: 'Site Admin',
        email: 'admin@example.com',
        password: 'weak',
        userRepository: userRepo,
        passwordHasher: hasher,
        clock,
      }),
    ).rejects.toThrow(/ADMIN_PASSWORD|Password/i);

    await expect(
      seedAdmin({
        name: undefined,
        email: 'admin@example.com',
        password: 'AdminPassword123',
        userRepository: userRepo,
        passwordHasher: hasher,
        clock,
      }),
    ).rejects.toThrow();
  });
});
