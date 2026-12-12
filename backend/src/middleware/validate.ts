import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodTypeAny } from 'zod';

/**
 * Validates `req.body` against a Zod schema, replacing `req.body` with the parsed value
 * or forwarding validation failures to the central error handler.
 *
 * @param schema - Zod schema used to parse and strip unknown fields from request body.
 * @returns Express middleware function.
 */
export function validateBody(schema: ZodTypeAny): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    req.body = parsed.data;
    next();
  };
}

/**
 * Validates `req.query` against a Zod schema, storing the parsed result on `req.validatedQuery`
 * or forwarding validation failures to the central error handler.
 *
 * @param schema - Zod schema used to validate and normalize query parameters.
 * @returns Express middleware function.
 */
export function validateQuery(schema: ZodTypeAny): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    req.validatedQuery = parsed.data;
    next();
  };
}
