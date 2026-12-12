import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ERROR_CODES, type UserRole } from '../common/constants';
import { ForbiddenError } from '../common/errors';
import type {} from '../types/express';

/**
 * Creates Express RBAC middleware allowing access only to principals with one of the listed roles.
 *
 * @param allowedRoles - Roles permitted to access the route.
 * @returns Express RequestHandler enforcing role-based authorization.
 */
export function authorize(...allowedRoles: UserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      next(new ForbiddenError('Insufficient permissions', ERROR_CODES.FORBIDDEN));
      return;
    }
    next();
  };
}
