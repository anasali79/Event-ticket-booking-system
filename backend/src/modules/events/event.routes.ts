import { Router } from 'express';
import { asyncHandler } from '../../common/asyncHandler';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validateBody, validateQuery } from '../../middleware/validate';
import type { TokenService } from '../auth/tokenService';
import { EventController } from './event.controller';
import type { EventService } from './event.service';
import {
  addSeatsSchema,
  createEventSchema,
  eventSearchQuerySchema,
  updateEventSchema,
} from './event.validators';

/**
 * Builds the `/api/events` router allowing public read/search (`GET /`, `GET /search`)
 * while enforcing JWT authentication and `'admin'` RBAC on mutating event endpoints.
 *
 * @param eventService - Application service enforcing event domain rules.
 * @param tokenService - JWT verifier injected into `authenticate`.
 * @returns Configured Express router.
 */
export function createEventsRouter(eventService: EventService, tokenService: TokenService): Router {
  const router = Router();
  const controller = new EventController(eventService);
  const requireAuth = authenticate(tokenService);
  const requireAdmin = authorize('admin');

  router.get('/', asyncHandler(controller.listUpcoming));
  router.get('/search', validateQuery(eventSearchQuerySchema), asyncHandler(controller.search));
  router.post(
    '/',
    requireAuth,
    requireAdmin,
    validateBody(createEventSchema),
    asyncHandler(controller.create),
  );
  router.put(
    '/:id',
    requireAuth,
    requireAdmin,
    validateBody(updateEventSchema),
    asyncHandler(controller.update),
  );
  router.delete('/:id', requireAuth, requireAdmin, asyncHandler(controller.remove));
  router.post(
    '/:id/add-seats',
    requireAuth,
    requireAdmin,
    validateBody(addSeatsSchema),
    asyncHandler(controller.addSeats),
  );

  return router;
}
