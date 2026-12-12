import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import type { ErrorCode } from '../common/constants';
import { ValidationError } from '../common/errors';
import { formatZodIssues } from '../common/validation';

function createValidator(
  schema: ZodTypeAny,
  select: (req: Request) => unknown,
  assign: (req: Request, data: unknown) => void,
  errorCode?: ErrorCode,
): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(select(req));
    if (!parsed.success) {
      if (errorCode) {
        const details = formatZodIssues(parsed.error);
        next(new ValidationError(details[0].message, errorCode, details));
        return;
      }
      next(parsed.error);
      return;
    }
    assign(req, parsed.data);
    next();
  };
}

/**
 * Validates `req.body` against a Zod schema, replacing `req.body` with the parsed value
 * or forwarding validation failures to the central error handler.
 *
 * @param schema - Zod schema used to parse and strip unknown fields from request body.
 * @param errorCode - Optional domain-specific error code emitted instead of `VALIDATION_ERROR`.
 * @returns Express middleware function.
 */
export function validateBody(schema: ZodTypeAny, errorCode?: ErrorCode): RequestHandler {
  return createValidator(
    schema,
    (req) => req.body,
    (req, data) => {
      req.body = data;
    },
    errorCode,
  );
}

/**
 * Validates `req.query` against a Zod schema, storing the parsed result on `req.validatedQuery`
 * or forwarding validation failures to the central error handler.
 *
 * @param schema - Zod schema used to validate and normalize query parameters.
 * @returns Express middleware function.
 */
export function validateQuery(schema: ZodTypeAny): RequestHandler {
  return createValidator(
    schema,
    (req) => req.query,
    (req, data) => {
      req.validatedQuery = data;
    },
  );
}
