import cors from 'cors';
import express, { type Express, type Request, type Response } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import type { Clock } from './common/clock';
import { DOMAIN_LIMITS } from './common/constants';
import type { EnvConfig } from './config/env';
import { createErrorHandler, notFoundHandler } from './middleware/errorHandler';
import { createAuthRouter, type AuthRateLimitOptions } from './modules/auth/auth.routes';
import type { AuthService } from './modules/auth/auth.service';
import type { TokenService } from './modules/auth/tokenService';
import { createEventsRouter } from './modules/events/event.routes';
import type { EventService } from './modules/events/event.service';
import type { EventImageService } from './modules/events/eventImage.service';
import { createBookingsRouter, createEventBookingRouter } from './modules/bookings/booking.routes';
import type { BookingService } from './modules/bookings/booking.service';

/**
 * Dependencies injected into the Express application composition root.
 */
export interface AppDeps {
  /** Validated environment settings required by HTTP security and error middleware. */
  env: Pick<EnvConfig, 'NODE_ENV' | 'CORS_ORIGIN'>;
  /** Clock dependency injected for deterministic time handling across modules. */
  clock: Clock;
  /** Optional auth service mounted at `/api/auth`. */
  authService?: AuthService;
  /** Optional rate-limit overrides for `/api/auth` (relaxed in integration tests). */
  authRateLimit?: AuthRateLimitOptions;
  /** Optional JWT verifier used by authenticated routes such as `/api/events` and `/api/bookings`. */
  tokenService?: TokenService;
  /** Optional event service mounted at `/api/events`. */
  eventService?: EventService;
  /** Optional event image service mounted under `/api/events` for cover uploads. */
  eventImageService?: EventImageService;
  /** Optional booking service mounted for event booking and `/api/bookings` endpoints. */
  bookingService?: BookingService;
}

/**
 * Parses a comma-separated `CORS_ORIGIN` setting into a normalized allow-list of origins.
 *
 * @param rawOrigins - Single origin or comma-separated origin list from environment config.
 * @returns Non-empty origin strings with surrounding whitespace and trailing slashes removed.
 */
export function parseCorsOrigins(rawOrigins: string): string[] {
  return rawOrigins
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin.length > 0);
}

/**
 * Composition root that builds and configures the Express application without binding a network port.
 *
 * @param deps - Explicit runtime dependencies for the HTTP layer.
 * @returns Configured Express application instance.
 */
export function createApp(deps: AppDeps): Express {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: parseCorsOrigins(deps.env.CORS_ORIGIN),
    }),
  );
  if (deps.env.NODE_ENV !== 'test') {
    app.use(morgan(deps.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  }
  app.use(express.json({ limit: DOMAIN_LIMITS.JSON_BODY_LIMIT }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ data: { status: 'ok' } });
  });

  if (deps.authService) {
    app.use('/api/auth', createAuthRouter(deps.authService, deps.authRateLimit));
  }

  if (deps.eventService && deps.tokenService) {
    app.use(
      '/api/events',
      createEventsRouter(deps.eventService, deps.tokenService, deps.eventImageService),
    );
  }

  if (deps.bookingService && deps.tokenService) {
    app.use('/api/events', createEventBookingRouter(deps.bookingService, deps.tokenService));
    app.use('/api/bookings', createBookingsRouter(deps.bookingService, deps.tokenService));
  }

  app.use(notFoundHandler);
  app.use(createErrorHandler({ isProduction: deps.env.NODE_ENV === 'production' }));

  return app;
}
