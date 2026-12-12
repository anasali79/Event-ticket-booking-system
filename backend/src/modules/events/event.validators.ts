import { z } from 'zod';
import { DOMAIN_LIMITS, EVENT_CATEGORIES } from '../../common/constants';

const EVENT_CODE_PATTERN = new RegExp(
  `^[A-Z0-9-]{${DOMAIN_LIMITS.EVENT_CODE_MIN},${DOMAIN_LIMITS.EVENT_CODE_MAX}}$`,
);

/**
 * Reusable strict event code validator that trims and normalizes to UPPERCASE.
 */
export const eventCodeSchema = z
  .string({
    required_error: 'Event code is required',
    invalid_type_error: 'Event code must be a string',
  })
  .trim()
  .toUpperCase()
  .regex(
    EVENT_CODE_PATTERN,
    `Event code must be ${DOMAIN_LIMITS.EVENT_CODE_MIN}-${DOMAIN_LIMITS.EVENT_CODE_MAX} uppercase letters, digits, or hyphens`,
  );

function trimmedEventTextSchema(fieldLabel: string): z.ZodString {
  return z
    .string({
      required_error: `${fieldLabel} is required`,
      invalid_type_error: `${fieldLabel} must be a string`,
    })
    .trim()
    .min(
      DOMAIN_LIMITS.EVENT_NAME_MIN,
      `${fieldLabel} must be at least ${DOMAIN_LIMITS.EVENT_NAME_MIN} characters`,
    )
    .max(
      DOMAIN_LIMITS.EVENT_NAME_MAX,
      `${fieldLabel} must be at most ${DOMAIN_LIMITS.EVENT_NAME_MAX} characters`,
    );
}

/**
 * Strict ISO-8601 datetime string validator parsed into a UTC Date instance.
 */
export const isoDateTimeSchema = z
  .string({
    required_error: 'dateTime is required',
    invalid_type_error: 'dateTime must be an ISO-8601 string',
  })
  .trim()
  .datetime({
    offset: true,
    message: 'dateTime must be a valid ISO-8601 datetime string with timezone',
  })
  .transform((value) => new Date(value));

/**
 * Strict finite ticket price validator allowing 0..1,000,000 with at most 2 decimal places.
 */
export const ticketPriceSchema = z
  .number({
    required_error: 'Ticket price is required',
    invalid_type_error: 'Ticket price must be a number',
  })
  .finite('Ticket price must be finite')
  .min(0, 'Ticket price cannot be negative')
  .max(
    DOMAIN_LIMITS.MAX_TICKET_PRICE,
    `Ticket price cannot exceed ${DOMAIN_LIMITS.MAX_TICKET_PRICE}`,
  )
  .refine(
    (price) => Number(price.toFixed(2)) === price,
    'Ticket price must have at most 2 decimal places',
  );

/**
 * Strict integer seat count validator for event creation (0..100,000).
 */
export const seatsAvailableSchema = z
  .number({
    required_error: 'Seats available is required',
    invalid_type_error: 'Seats available must be a number',
  })
  .int('Seats available must be an integer')
  .min(0, 'Seats available cannot be negative')
  .max(DOMAIN_LIMITS.MAX_SEATS, `Seats available cannot exceed ${DOMAIN_LIMITS.MAX_SEATS}`);

/**
 * Zod schema for `POST /api/events` request body validation.
 */
export const createEventSchema = z.object({
  eventCode: eventCodeSchema,
  name: trimmedEventTextSchema('Event name'),
  venue: trimmedEventTextSchema('Venue'),
  category: z.enum(EVENT_CATEGORIES),
  dateTime: isoDateTimeSchema,
  ticketPrice: ticketPriceSchema,
  seatsAvailable: seatsAvailableSchema,
});

/**
 * Zod schema for `PUT /api/events/:id` partial update validation.
 * Explicitly rejects `seatsAvailable` so seat inventory changes go through the add-seats endpoint.
 */
export const updateEventSchema = z
  .object({
    eventCode: eventCodeSchema.optional(),
    name: trimmedEventTextSchema('Event name').optional(),
    venue: trimmedEventTextSchema('Venue').optional(),
    category: z.enum(EVENT_CATEGORIES).optional(),
    dateTime: isoDateTimeSchema.optional(),
    ticketPrice: ticketPriceSchema.optional(),
    seatsAvailable: z.unknown().optional(),
  })
  .superRefine((data, ctx) => {
    if ('seatsAvailable' in data) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['seatsAvailable'],
        message: 'Cannot update seatsAvailable directly; use the add-seats endpoint',
      });
    }
  })
  .transform(({ seatsAvailable: _seats, ...updatable }) => updatable);

/**
 * Parsed request input shape for creating an event.
 */
export type CreateEventInput = z.infer<typeof createEventSchema>;

/**
 * Parsed request input shape for updating an event.
 */
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
