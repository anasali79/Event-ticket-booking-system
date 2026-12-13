import { Router } from 'express';
import multer from 'multer';
import { asyncHandler } from '../../common/asyncHandler';
import { DOMAIN_LIMITS } from '../../common/constants';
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
import { EventImageController } from './eventImage.controller';
import type { EventImageService } from './eventImage.service';

const uploadEventCover = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: DOMAIN_LIMITS.MAX_EVENT_IMAGE_BYTES,
    files: 1,
  },
});

/**
 * Builds the `/api/events` router allowing public read/search (`GET /`, `GET /search`, `GET /images/:id`)
 * while enforcing JWT authentication and `'admin'` RBAC on mutating event and image upload endpoints.
 *
 * @param eventService - Application service enforcing event domain rules.
 * @param tokenService - JWT verifier injected into `authenticate`.
 * @param eventImageService - Optional media service enabling cover image uploads and serving.
 * @returns Configured Express router.
 */
export function createEventsRouter(
  eventService: EventService,
  tokenService: TokenService,
  eventImageService?: EventImageService,
): Router {
  const router = Router();
  const controller = new EventController(eventService);
  const requireAuth = authenticate(tokenService);
  const requireAdmin = authorize('admin');

  router.get('/', asyncHandler(controller.listUpcoming));
  router.get('/search', validateQuery(eventSearchQuerySchema), asyncHandler(controller.search));

  if (eventImageService) {
    const imageController = new EventImageController(eventImageService);
    router.post(
      '/upload-image',
      requireAuth,
      requireAdmin,
      uploadEventCover.single('image'),
      asyncHandler(imageController.uploadImage),
    );
    router.get('/images/:id', asyncHandler(imageController.getImage));
  }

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
