import type { Request, Response } from 'express';
import type { BookingService } from './booking.service';
import type { BookTicketsInput } from './booking.validators';

/**
 * Thin HTTP controller translating booking Express requests to BookingService calls.
 */
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  /**
   * Handles `POST /api/events/:id/book` and responds with HTTP 201 and `{ data: booking }`.
   */
  public book = async (req: Request, res: Response): Promise<void> => {
    const { tickets } = req.body as BookTicketsInput;
    const booking = await this.bookingService.book(req.user!.id, req.params.id, tickets);
    res.status(201).json({ data: booking });
  };
}
