import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { ERROR_CODES } from '../common/constants';
import { AppError, NotFoundError } from '../common/errors';
import { formatZodIssues } from '../common/validation';

/**
 * Configuration options for the central Express error handler middleware.
 */
export interface ErrorHandlerOptions {
  /** When true, omits internal error messages and stack traces from 500 responses. */
  isProduction: boolean;
}

/**
 * Fallback middleware for unmatched HTTP routes, forwarding a standardized 404 AppError.
 *
 * @param req - Incoming Express request.
 * @param _res - Outgoing Express response (unused).
 * @param next - Express next function receiving the NotFoundError.
 */
export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(
    new NotFoundError(
      `Route ${req.method} ${req.originalUrl} not found`,
      ERROR_CODES.ROUTE_NOT_FOUND,
    ),
  );
}

function isPayloadTooLargeError(err: unknown): err is Error {
  return err instanceof Error && (err as Error & { type?: unknown }).type === 'entity.too.large';
}

/**
 * Creates the central Express error-handling middleware that formats all errors consistently.
 *
 * @param options - Controls production-safe error redaction.
 * @returns Four-argument Express error middleware.
 */
export function createErrorHandler(
  options: ErrorHandlerOptions,
): (err: unknown, req: Request, res: Response, next: NextFunction) => void {
  return (err: unknown, _req: Request, res: Response, _next: NextFunction): void => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        error: {
          code: err.code,
          message: err.message,
          ...(err.details !== undefined ? { details: err.details } : {}),
        },
      });
      return;
    }

    if (err instanceof ZodError) {
      res.status(400).json({
        error: {
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'Validation failed',
          details: formatZodIssues(err),
        },
      });
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({
          error: {
            code: ERROR_CODES.PAYLOAD_TOO_LARGE,
            message: 'Image file exceeds maximum size limit',
          },
        });
        return;
      }
      res.status(400).json({
        error: {
          code: ERROR_CODES.VALIDATION_ERROR,
          message: err.message,
        },
      });
      return;
    }

    if (isPayloadTooLargeError(err)) {
      res.status(413).json({
        error: {
          code: ERROR_CODES.PAYLOAD_TOO_LARGE,
          message: err.message,
        },
      });
      return;
    }

    const details =
      !options.isProduction && err instanceof Error
        ? { message: err.message, stack: err.stack }
        : undefined;

    res.status(500).json({
      error: {
        code: ERROR_CODES.INTERNAL_ERROR,
        message: 'An unexpected error occurred',
        ...(details !== undefined ? { details } : {}),
      },
    });
  };
}
