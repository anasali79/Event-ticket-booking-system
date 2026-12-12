import { z } from 'zod';
import { DOMAIN_LIMITS } from '../../common/constants';

/**
 * Reusable password rule enforcing 8-72 characters with at least one letter and one digit.
 */
export const passwordRuleSchema = z
  .string({ required_error: 'Password is required' })
  .min(
    DOMAIN_LIMITS.PASSWORD_MIN,
    `Password must be at least ${DOMAIN_LIMITS.PASSWORD_MIN} characters`,
  )
  .max(
    DOMAIN_LIMITS.PASSWORD_MAX,
    `Password must be at most ${DOMAIN_LIMITS.PASSWORD_MAX} characters`,
  )
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/\d/, 'Password must contain at least one digit');

/**
 * Reusable strict email validator that trims whitespace and normalizes to lowercase.
 */
export const emailSchema = z
  .string({ required_error: 'Email is required' })
  .trim()
  .toLowerCase()
  .email('Invalid email address');

/**
 * Zod schema for `POST /api/auth/register` input validation.
 * Strips extra keys (such as `role`) so callers cannot self-assign privileged roles.
 */
export const registerSchema = z.object({
  name: z
    .string({ required_error: 'Name is required' })
    .trim()
    .min(
      DOMAIN_LIMITS.USER_NAME_MIN,
      `Name must be at least ${DOMAIN_LIMITS.USER_NAME_MIN} characters`,
    )
    .max(
      DOMAIN_LIMITS.USER_NAME_MAX,
      `Name must be at most ${DOMAIN_LIMITS.USER_NAME_MAX} characters`,
    ),
  email: emailSchema,
  password: passwordRuleSchema,
});

/**
 * Zod schema for `POST /api/auth/login` input validation.
 */
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required'),
});

/**
 * Parsed registration input shape.
 */
export type RegisterInput = z.infer<typeof registerSchema>;

/**
 * Parsed login input shape.
 */
export type LoginInput = z.infer<typeof loginSchema>;
