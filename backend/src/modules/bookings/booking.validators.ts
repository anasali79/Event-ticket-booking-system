import { z } from 'zod';

/**
 * Strict Zod schema for `POST /api/events/:id/book` requiring a whole JSON number `>= 1`.
 */
export const bookTicketsSchema = z.object({
  tickets: z
    .number({
      required_error: 'Ticket count is required',
      invalid_type_error: 'Ticket count must be a whole number',
    })
    .finite('Ticket count must be a finite number')
    .int('Ticket count must be a whole number')
    .min(1, 'Ticket count must be at least 1'),
});

/**
 * Parsed request input shape for booking tickets.
 */
export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
