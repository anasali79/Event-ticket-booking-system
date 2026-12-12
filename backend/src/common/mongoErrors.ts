import type { ErrorCode } from './constants';
import { ConflictError } from './errors';

interface MongoDuplicateErrorShape {
  code?: number;
  keyPattern?: Record<string, unknown>;
}

/**
 * Checks whether an error thrown by MongoDB/Mongoose is an E11000 duplicate key violation,
 * optionally verifying that the violated index includes `field`.
 *
 * @param error - Unknown error caught from a database write operation.
 * @param field - Optional indexed field name expected in `keyPattern`.
 * @returns True when the error represents a matching duplicate key violation.
 */
export function isDuplicateKeyError(error: unknown, field?: string): boolean {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return false;
  }
  const mongoErr = error as MongoDuplicateErrorShape;
  if (mongoErr.code !== 11000) {
    return false;
  }
  return field && mongoErr.keyPattern ? field in mongoErr.keyPattern : true;
}

/**
 * Translates MongoDB E11000 duplicate key errors into a domain ConflictError and rethrows
 * any unrelated error unchanged.
 *
 * @param error - Unknown error caught from a database write operation.
 * @param message - Conflict error message returned to API callers.
 * @param code - Stable machine-readable conflict code.
 * @param field - Optional indexed field name expected in `keyPattern`.
 */
export function rethrowDuplicateKeyConflict(
  error: unknown,
  message: string,
  code: ErrorCode,
  field?: string,
): never {
  if (isDuplicateKeyError(error, field)) {
    throw new ConflictError(message, code);
  }
  throw error;
}
