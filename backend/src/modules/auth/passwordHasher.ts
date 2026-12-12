import bcrypt from 'bcryptjs';

/**
 * Abstraction for hashing and verifying plaintext passwords.
 */
export interface PasswordHasher {
  /**
   * Hashes a plaintext password using a salt.
   *
   * @param plainPassword - Raw user password.
   * @returns Salted password hash string.
   */
  hash(plainPassword: string): Promise<string>;

  /**
   * Compares a plaintext password against a stored hash.
   *
   * @param plainPassword - Candidate plaintext password.
   * @param passwordHash - Stored salted hash.
   * @returns True when the candidate matches the stored hash.
   */
  compare(plainPassword: string, passwordHash: string): Promise<boolean>;
}

/**
 * PasswordHasher implementation backed by bcryptjs with configurable work factor.
 */
export class BcryptPasswordHasher implements PasswordHasher {
  private readonly rounds: number;

  /**
   * Creates a bcrypt hasher using the configured salt rounds.
   *
   * @param rounds - Cost factor from env configuration (10+ in production, lower allowed in tests).
   */
  constructor(rounds: number) {
    this.rounds = rounds;
  }

  /** @inheritdoc */
  public async hash(plainPassword: string): Promise<string> {
    return bcrypt.hash(plainPassword, this.rounds);
  }

  /** @inheritdoc */
  public async compare(plainPassword: string, passwordHash: string): Promise<boolean> {
    return bcrypt.compare(plainPassword, passwordHash);
  }
}
