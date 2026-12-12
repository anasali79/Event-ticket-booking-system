import { parseEnv } from '../../../src/config/env';

describe('parseEnv', () => {
  const validJwtSecret = 'a'.repeat(32);

  it('should throw when JWT_SECRET is missing', () => {
    // Arrange
    const rawEnv = { NODE_ENV: 'development' };

    // Act & Assert
    expect(() => parseEnv(rawEnv)).toThrow(/JWT_SECRET/);
  });

  it('should throw when JWT_SECRET is shorter than 32 chars', () => {
    // Arrange
    const rawEnv = { JWT_SECRET: 'too-short-secret' };

    // Act & Assert
    expect(() => parseEnv(rawEnv)).toThrow(/32/);
  });

  it('should coerce PORT to a number with default 5000', () => {
    // Arrange
    const envWithoutPort = { JWT_SECRET: validJwtSecret };
    const envWithStringPort = { JWT_SECRET: validJwtSecret, PORT: '8080' };

    // Act
    const parsedDefault = parseEnv(envWithoutPort);
    const parsedCustom = parseEnv(envWithStringPort);

    // Assert
    expect(parsedDefault.PORT).toBe(5000);
    expect(parsedCustom.PORT).toBe(8080);
  });

  it('should reject an invalid NODE_ENV', () => {
    // Arrange
    const rawEnv = { JWT_SECRET: validJwtSecret, NODE_ENV: 'staging' };

    // Act & Assert
    expect(() => parseEnv(rawEnv)).toThrow(/NODE_ENV/);
  });
});
