import type { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Type for an asynchronous Express route or controller handler.
 */
export type AsyncRequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction,
) => Promise<unknown>;

/**
 * Wraps an async Express handler so any rejected promise is forwarded to `next(err)`.
 *
 * @param handler - Async route handler function.
 * @returns Standard Express RequestHandler.
 */
export function asyncHandler(handler: AsyncRequestHandler): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}
