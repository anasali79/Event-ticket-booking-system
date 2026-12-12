import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ERROR_CODES } from '../common/constants';
import { UnauthorizedError } from '../common/errors';
import type { TokenService } from '../modules/auth/tokenService';
import type {} from '../types/express';

/**
 * Creates Express middleware that requires a valid Bearer JWT and sets `req.user`.
 *
 * @param tokenService - Token verifier used to validate and decode the access token.
 * @returns Express RequestHandler enforcing authentication.
 */
export function authenticate(tokenService: TokenService): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      next(new UnauthorizedError('Authentication required', ERROR_CODES.UNAUTHORIZED));
      return;
    }

    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      next(new UnauthorizedError('Authentication required', ERROR_CODES.UNAUTHORIZED));
      return;
    }

    try {
      const payload = tokenService.verify(token);
      req.user = {
        id: payload.sub,
        role: payload.role,
      };
      next();
    } catch (error) {
      next(error);
    }
  };
}
