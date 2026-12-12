import { ERROR_CODES } from '../../src/common/constants';
import { ConflictError } from '../../src/common/errors';
import type {
  CreateUserRecord,
  UserEntity,
  UserRepository,
} from '../../src/modules/users/user.repository';

/**
 * Deterministic in-memory UserRepository fake for unit tests (never used as production/integration DB).
 */
export class FakeUserRepository implements UserRepository {
  private readonly users: UserEntity[] = [];
  private sequence = 0;

  /**
   * Seeds an existing user directly in the fake store (e.g. for admin or login tests).
   */
  public seed(record: CreateUserRecord): UserEntity {
    this.sequence += 1;
    const entity: UserEntity = {
      id: `user-${this.sequence}`,
      ...record,
      email: record.email.trim().toLowerCase(),
    };
    this.users.push(entity);
    return { ...entity };
  }

  public async findByEmail(email: string): Promise<UserEntity | null> {
    const normalized = email.trim().toLowerCase();
    const found = this.users.find((u) => u.email === normalized);
    return found ? { ...found } : null;
  }

  public async findById(id: string): Promise<UserEntity | null> {
    const found = this.users.find((u) => u.id === id);
    return found ? { ...found } : null;
  }

  public async create(data: CreateUserRecord): Promise<UserEntity> {
    const normalizedEmail = data.email.trim().toLowerCase();
    const exists = this.users.some((u) => u.email === normalizedEmail);
    if (exists) {
      throw new ConflictError('Email is already registered', ERROR_CODES.EMAIL_ALREADY_REGISTERED);
    }
    return this.seed({ ...data, email: normalizedEmail });
  }
}
