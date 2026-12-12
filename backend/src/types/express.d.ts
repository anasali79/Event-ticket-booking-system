import type { UserRole } from '../common/constants';

/**
 * Authenticated principal attached to Express requests after JWT verification.
 */
export interface AuthenticatedUser {
  id: string;
  role: UserRole;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthenticatedUser;
    validatedQuery?: unknown;
  }
}
