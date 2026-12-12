import { Router } from 'express';
import { asyncHandler } from '../../common/asyncHandler';
import { ERROR_CODES } from '../../common/constants';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validateBody } from '../../middleware/validate';
import type { TokenService } from '../auth/tokenService';
import { BookingController } from './booking.controller';
import type { BookingService } from './booking.service';
import { bookTicketsSchema } from './booking.validators';

/**
 * Builds the router handling `POST /api/events/:id/book` for both `'user'` and `'admin'` roles.
 *
 * @param bookingService - Application service enforcing booking invariants.
 * @param tokenService - JWT verifier injected into `authenticate`.
 * @returns Configured Express router mounted under `/api/events`.
 */
export function createEventBookingRouter(
  bookingService: BookingService,
  tokenService: TokenService,
): Router {
  const router = Router();
  const controller = new BookingController(bookingService);

  router.post(
    '/:id/book',
    authenticate(tokenService),
    authorize('user', 'admin'),
    validateBody(bookTicketsSchema, ERROR_CODES.INVALID_TICKET_COUNT),
    asyncHandler(controller.book),
  );

  return router;
}

/**
 * Builds the `/api/bookings` router requiring authentication for personal booking listing and cancellation.
 *
 * @param bookingService - Application service enforcing booking ownership and cancellation invariants.
 * @param tokenService - JWT verifier injected into `authenticate`.
 * @returns Configured Express router mounted under `/api/bookings`.
 */
export function createBookingsRouter(
  bookingService: BookingService,
  tokenService: TokenService,
): Router {
  const router = Router();
  const controller = new BookingController(bookingService);

  router.use(authenticate(tokenService));

  router.get('/me', asyncHandler(controller.listMyBookings));
  router.post('/:id/cancel', asyncHandler(controller.cancel));

  return router;
}
