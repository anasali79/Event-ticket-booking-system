import { ERROR_CODES } from './constants';

/**
 * Base operational error representing an HTTP-aware domain or validation failure.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  /**
   * Creates an operational application error.
   *
   * @param statusCode - HTTP status code associated with this error.
   * @param code - Stable machine-readable error code.
   * @param message - Human-readable explanation suitable for API consumers.
   * @param details - Optional structured context (e.g. validation field issues).
   */
  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * HTTP 400 error for malformed input or schema/domain validation failures.
 */
export class ValidationError extends AppError {
  constructor(message: string, code: string = ERROR_CODES.VALIDATION_ERROR, details?: unknown) {
    super(400, code, message, details);
  }
}

/**
 * HTTP 401 error when authentication credentials or JWT tokens are missing or invalid.
 */
export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required', code: string = ERROR_CODES.UNAUTHORIZED) {
    super(401, code, message);
  }
}

/**
 * HTTP 403 error when an authenticated user lacks permission for an action.
 */
export class ForbiddenError extends AppError {
  constructor(message = 'Access forbidden', code: string = ERROR_CODES.FORBIDDEN) {
    super(403, code, message);
  }
}

/**
 * HTTP 404 error when a requested entity or route does not exist.
 */
export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', code: string = ERROR_CODES.NOT_FOUND) {
    super(404, code, message);
  }
}

/**
 * HTTP 409 error when an operation conflicts with current domain state (e.g. duplicates, sold out).
 */
export class ConflictError extends AppError {
  constructor(message: string, code: string = ERROR_CODES.CONFLICT, details?: unknown) {
    super(409, code, message, details);
  }
}
