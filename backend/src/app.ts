import cors from 'cors';
import express, { type Express, type Request, type Response } from 'express';
import helmet from 'helmet';
import type { Clock } from './common/clock';
import { DOMAIN_LIMITS } from './common/constants';
import type { EnvConfig } from './config/env';
import { createErrorHandler, notFoundHandler } from './middleware/errorHandler';

/**
 * Dependencies injected into the Express application composition root.
 */
export interface AppDeps {
  /** Validated environment settings required by HTTP security and error middleware. */
  env: Pick<EnvConfig, 'NODE_ENV' | 'CORS_ORIGIN'>;
  /** Clock dependency injected for deterministic time handling across modules. */
  clock: Clock;
}

/**
 * Composition root that builds and configures the Express application without binding a network port.
 *
 * @param deps - Explicit runtime dependencies for the HTTP layer.
 * @returns Configured Express application instance.
 */
export function createApp(deps: AppDeps): Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: [deps.env.CORS_ORIGIN],
    }),
  );
  app.use(express.json({ limit: DOMAIN_LIMITS.JSON_BODY_LIMIT }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ data: { status: 'ok' } });
  });

  app.use(notFoundHandler);
  app.use(createErrorHandler({ isProduction: deps.env.NODE_ENV === 'production' }));

  return app;
}
