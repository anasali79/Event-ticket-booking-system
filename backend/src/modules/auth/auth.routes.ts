import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { asyncHandler } from '../../common/asyncHandler';
import { ERROR_CODES } from '../../common/constants';
import { validateBody } from '../../middleware/validate';
import { AuthController } from './auth.controller';
import type { AuthService } from './auth.service';
import { loginSchema, registerSchema } from './validators';

/**
 * Rate limit configuration for `/api/auth` endpoints.
 */
export interface AuthRateLimitOptions {
  windowMs: number;
  max: number;
}

/**
 * Builds the `/api/auth` router with input validation and configurable rate limiting.
 *
 * @param authService - Application service handling registration and login.
 * @param rateLimitOptions - Optional window and max request count (defaults to 30 req / 15 min).
 * @returns Configured Express router.
 */
export function createAuthRouter(
  authService: AuthService,
  rateLimitOptions: AuthRateLimitOptions = { windowMs: 15 * 60 * 1000, max: 30 },
): Router {
  const router = Router();
  const controller = new AuthController(authService);

  const authLimiter = rateLimit({
    windowMs: rateLimitOptions.windowMs,
    max: rateLimitOptions.max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
          message: 'Too many authentication attempts, please try again later',
        },
      });
    },
  });

  router.use(authLimiter);
  router.post('/register', validateBody(registerSchema), asyncHandler(controller.register));
  router.post('/login', validateBody(loginSchema), asyncHandler(controller.login));

  return router;
}
