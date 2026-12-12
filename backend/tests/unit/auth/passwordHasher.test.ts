import { BcryptPasswordHasher } from '../../../src/modules/auth/passwordHasher';

describe('BcryptPasswordHasher', () => {
  const hasher = new BcryptPasswordHasher(4);

  it('should return a hash different from the plain password', async () => {
    // Arrange
    const plain = 'SecretPass123';

    // Act
    const hash = await hasher.hash(plain);

    // Assert
    expect(typeof hash).toBe('string');
    expect(hash).not.toBe(plain);
    expect(hash.length).toBeGreaterThan(20);
  });

  it('should return different hashes for the same password due to random salt', async () => {
    // Arrange
    const plain = 'SecretPass123';

    // Act
    const firstHash = await hasher.hash(plain);
    const secondHash = await hasher.hash(plain);

    // Assert
    expect(firstHash).not.toBe(secondHash);
  });

  it('should return true for a matching password and false for a wrong one', async () => {
    // Arrange
    const plain = 'SecretPass123';
    const hash = await hasher.hash(plain);

    // Act
    const matches = await hasher.compare(plain, hash);
    const mismatches = await hasher.compare('WrongPass123', hash);

    // Assert
    expect(matches).toBe(true);
    expect(mismatches).toBe(false);
  });
});
