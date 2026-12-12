import { z } from 'zod';

const optionalNonEmptyNumber = (
  defaultValue: number,
  min: number,
  max: number,
): z.ZodType<number, z.ZodTypeDef, unknown> =>
  z.preprocess(
    (value) => (value === '' || value === undefined ? undefined : value),
    z.coerce.number().int().min(min).max(max).default(defaultValue),
  );

const envSchema = z.object({
  PORT: optionalNonEmptyNumber(5000, 1, 65535),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  MONGODB_URI: z.string().default('mongodb://localhost:27017/event_ticket_booking'),
  MONGODB_URI_TEST: z.string().default('mongodb://localhost:27017/event_ticket_booking_test'),
  JWT_SECRET: z
    .string({ required_error: 'JWT_SECRET is required' })
    .min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().min(1).default('1d'),
  BCRYPT_ROUNDS: optionalNonEmptyNumber(10, 4, 31),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  ADMIN_NAME: z.string().optional(),
  ADMIN_EMAIL: z.string().optional(),
  ADMIN_PASSWORD: z.string().optional(),
});

/**
 * Validated application environment configuration parsed from process environment variables.
 */
export type EnvConfig = z.infer<typeof envSchema>;

/**
 * Parses and validates raw environment variables at startup so misconfigured secrets fail fast.
 *
 * @param rawEnv - Key-value map of environment variables (typically `process.env`).
 * @returns Validated and coerced configuration object.
 * @throws {Error} When required variables such as `JWT_SECRET` are missing or invalid.
 */
export function parseEnv(rawEnv: Record<string, string | undefined>): EnvConfig {
  const result = envSchema.safeParse(rawEnv);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return result.data;
}
