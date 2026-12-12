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
 * Builds the `/api/events` router enforcing JWT authentication on all routes
 * and `'admin'` RBAC authorization on mutating endpoints.
 *
 * @param eventService - Application service enforcing event domain rules.
 * @param tokenService - JWT verifier injected into `authenticate`.
 * @returns Configured Express router.
 */
export function createEventsRouter(eventService: EventService, tokenService: TokenService): Router {
  const router = Router();
  const controller = new EventController(eventService);

  router.use(authenticate(tokenService));

  router.get('/', asyncHandler(controller.listUpcoming));
  router.get('/search', validateQuery(eventSearchQuerySchema), asyncHandler(controller.search));
  router.post(
    '/',
    authorize('admin'),
    validateBody(createEventSchema),
    asyncHandler(controller.create),
  );
  router.put(
    '/:id',
    authorize('admin'),
    validateBody(updateEventSchema),
    asyncHandler(controller.update),
  );
  router.delete('/:id', authorize('admin'), asyncHandler(controller.remove));
  router.post(
    '/:id/add-seats',
    authorize('admin'),
    validateBody(addSeatsSchema),
    asyncHandler(controller.addSeats),
  );

  return router;
}
