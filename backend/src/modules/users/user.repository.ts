import { ERROR_CODES, type UserRole } from '../../common/constants';
import { ConflictError } from '../../common/errors';
import { UserModel, type UserDocument } from './user.model';

/**
 * Domain representation of a stored user including passwordHash for authentication checks.
 */
export interface UserEntity {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
}

/**
 * Public-safe user projection returned in API responses (never includes passwordHash).
 */
export type PublicUser = Omit<UserEntity, 'passwordHash'>;

/**
 * Strips sensitive credential fields from a UserEntity before returning it to callers.
 *
 * @param user - Full user entity from repository.
 * @returns PublicUser projection without passwordHash.
 */
export function toPublicUser(user: UserEntity): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

/**
 * Input payload required to persist a new user record.
 */
export interface CreateUserRecord {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
}

/**
 * Persistence contract for reading and creating users independent of Mongoose.
 */
export interface UserRepository {
  /** Finds a user by normalized email, or returns null when absent. */
  findByEmail(email: string): Promise<UserEntity | null>;
  /** Finds a user by string id, or returns null when absent. */
  findById(id: string): Promise<UserEntity | null>;
  /** Persists a new user and translates unique email violations to ConflictError. */
  create(data: CreateUserRecord): Promise<UserEntity>;
}

function toUserEntity(doc: UserDocument): UserEntity {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    passwordHash: doc.passwordHash,
    role: doc.role,
    createdAt: doc.createdAt,
  };
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: number }).code === 11000
  );
}

/**
 * MongoDB-backed UserRepository implementation using Mongoose.
 */
export class MongoUserRepository implements UserRepository {
  /** @inheritdoc */
  public async findByEmail(email: string): Promise<UserEntity | null> {
    const doc = await UserModel.findOne({ email: email.trim().toLowerCase() }).exec();
    return doc ? toUserEntity(doc) : null;
  }

  /** @inheritdoc */
  public async findById(id: string): Promise<UserEntity | null> {
    const doc = await UserModel.findById(id).exec();
    return doc ? toUserEntity(doc) : null;
  }

  /** @inheritdoc */
  public async create(data: CreateUserRecord): Promise<UserEntity> {
    try {
      const doc = await UserModel.create({
        ...data,
        email: data.email.trim().toLowerCase(),
      });
      return toUserEntity(doc);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError('Email is already registered', ERROR_CODES.EMAIL_ALREADY_REGISTERED);
      }
      throw error;
    }
  }
}
