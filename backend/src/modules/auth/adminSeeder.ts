import type { Clock } from '../../common/clock';
import type { PublicUser, UserEntity, UserRepository } from '../users/user.repository';
import type { PasswordHasher } from './passwordHasher';
import { registerSchema } from './validators';

/**
 * Input dependencies and credentials for seeding the initial admin account.
 */
export interface SeedAdminParams {
  name?: string;
  email?: string;
  password?: string;
  userRepository: UserRepository;
  passwordHasher: PasswordHasher;
  clock: Clock;
}

/**
 * Outcome returned after running the idempotent admin seed operation.
 */
export interface SeedAdminResult {
  created: boolean;
  user: PublicUser;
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
 * Creates an admin account if no user exists with the configured email; otherwise returns the existing record.
 * Validates `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` against the same rules as user registration.
 *
 * @param params - Admin seed inputs and dependencies.
 * @returns Whether a new admin was created and its public user projection.
 * @throws {Error} When required admin environment variables are missing or break validation rules.
 */
export async function seedAdmin(params: SeedAdminParams): Promise<SeedAdminResult> {
  const parsed = registerSchema.safeParse({
    name: params.name,
    email: params.email,
    password: params.password,
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => {
        const key = issue.path[0] ? `ADMIN_${String(issue.path[0]).toUpperCase()}` : 'ADMIN';
        return `${key}: ${issue.message}`;
      })
      .join('; ');
    throw new Error(`Invalid admin seed configuration: ${details}`);
  }

  const existing = await params.userRepository.findByEmail(parsed.data.email);
  if (existing) {
    return {
      created: false,
      user: toPublicUser(existing),
    };
  }

  const passwordHash = await params.passwordHasher.hash(parsed.data.password);
  const created = await params.userRepository.create({
    name: parsed.data.name,
    email: parsed.data.email,
    passwordHash,
    role: 'admin',
    createdAt: params.clock.now(),
  });

  return {
    created: true,
    user: toPublicUser(created),
  };
}
