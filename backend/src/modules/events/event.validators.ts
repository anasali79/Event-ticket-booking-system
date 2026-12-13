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

function seatCountSchema(fieldLabel: string, min: number, minMessage: string): z.ZodNumber {
  return z
    .number({
      required_error: `${fieldLabel} is required`,
      invalid_type_error: `${fieldLabel} must be a number`,
    })
    .int(`${fieldLabel} must be an integer`)
    .min(min, minMessage)
    .max(DOMAIN_LIMITS.MAX_SEATS, `${fieldLabel} cannot exceed ${DOMAIN_LIMITS.MAX_SEATS}`);
}

/**
 * Strict integer seat count validator for event creation (0..100,000).
 */
export const seatsAvailableSchema = seatCountSchema(
  'Seats available',
  0,
  'Seats available cannot be negative',
);

const UPLOADED_EVENT_IMAGE_PATH_PATTERN = /^\/api\/events\/images\/[0-9a-fA-F]{24}$/;

function isSafeEventImageUrl(value: string): boolean {
  if (UPLOADED_EVENT_IMAGE_PATH_PATTERN.test(value)) {
    return true;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Optional URL or uploaded backend asset path validator for custom event cover imagery.
 */
export const eventImageUrlSchema = z
  .string({
    invalid_type_error: 'Image URL must be a string',
  })
  .trim()
  .min(1, 'Image URL cannot be empty')
  .max(
    DOMAIN_LIMITS.EVENT_IMAGE_URL_MAX,
    `Image URL must be at most ${DOMAIN_LIMITS.EVENT_IMAGE_URL_MAX} characters`,
  )
  .refine(isSafeEventImageUrl, 'Image URL must be an uploaded event image path or HTTP/HTTPS URL');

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
  imageUrl: eventImageUrlSchema.optional(),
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
    imageUrl: eventImageUrlSchema.nullable().optional(),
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

/**
 * Zod schema for `POST /api/events/:id/add-seats` request body validation (1..100,000).
 */
export const addSeatsSchema = z.object({
  seats: seatCountSchema('Seats', 1, 'Seats must be at least 1'),
});

/**
 * Parsed request input shape for adding seats to an event.
 */
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const NUMERIC_PRICE_PATTERN = /^-?(?:\d+(?:\.\d+)?|\.\d+)$/;
const ISO_DATETIME_WITH_OFFSET_SCHEMA = z.string().datetime({ offset: true });

function optionalTrimmedQueryString(
  fieldLabel: string,
): z.ZodType<string | undefined, z.ZodTypeDef, unknown> {
  return z
    .string({
      invalid_type_error: `${fieldLabel} must be a string`,
    })
    .transform((value) => {
      const trimmed = value.trim();
      return trimmed === '' ? undefined : trimmed;
    })
    .optional();
}

function parseSearchDate(value: string, boundary: 'start' | 'end'): Date | null {
  if (DATE_ONLY_PATTERN.test(value)) {
    const [yearStr, monthStr, dayStr] = value.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);

    const utcMidnight = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
    const isRealCalendarDate =
      utcMidnight.getUTCFullYear() === year &&
      utcMidnight.getUTCMonth() === month - 1 &&
      utcMidnight.getUTCDate() === day;

    if (!isRealCalendarDate) {
      return null;
    }

    return boundary === 'start'
      ? utcMidnight
      : new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
  }

  const isoResult = ISO_DATETIME_WITH_OFFSET_SCHEMA.safeParse(value);
  return isoResult.success ? new Date(isoResult.data) : null;
}

function parseNonNegativePrice(value: string): number | null {
  const parsed = Number(value);
  if (!NUMERIC_PRICE_PATTERN.test(value) || !Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return parsed;
}

function optionalParsedQueryField<T>(
  fieldLabel: string,
  errorMessage: string,
  parse: (value: string) => T | null,
): z.ZodType<T | undefined, z.ZodTypeDef, unknown> {
  return optionalTrimmedQueryString(fieldLabel).transform((value, ctx) => {
    if (value === undefined) {
      return undefined;
    }
    const parsed = parse(value);
    if (parsed === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: errorMessage,
      });
      return z.NEVER;
    }
    return parsed;
  });
}

/**
 * Zod schema for `GET /api/events/search` query string validation.
 * Rejects object/array query injection, treats empty strings as omitted,
 * normalizes `YYYY-MM-DD` bounds inclusively, and validates date and price ordering.
 */
export const eventSearchQuerySchema = z
  .object({
    name: optionalTrimmedQueryString('name'),
    venue: optionalTrimmedQueryString('venue'),
    category: optionalTrimmedQueryString('category').pipe(z.enum(EVENT_CATEGORIES).optional()),
    startDate: optionalParsedQueryField(
      'startDate',
      'startDate must be a valid YYYY-MM-DD date or ISO-8601 datetime with timezone offset',
      (value) => parseSearchDate(value, 'start'),
    ),
    endDate: optionalParsedQueryField(
      'endDate',
      'endDate must be a valid YYYY-MM-DD date or ISO-8601 datetime with timezone offset',
      (value) => parseSearchDate(value, 'end'),
    ),
    minPrice: optionalParsedQueryField(
      'minPrice',
      'minPrice must be a finite non-negative number',
      parseNonNegativePrice,
    ),
    maxPrice: optionalParsedQueryField(
      'maxPrice',
      'maxPrice must be a finite non-negative number',
      parseNonNegativePrice,
    ),
  })
  .superRefine((data, ctx) => {
    if (
      data.startDate !== undefined &&
      data.endDate !== undefined &&
      data.startDate.getTime() > data.endDate.getTime()
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startDate'],
        message: 'startDate must not be after endDate',
      });
    }

    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice must not exceed maxPrice',
      });
    }
  });

/**
 * Parsed query criteria shape produced by `eventSearchQuerySchema`.
 */
export type EventSearchQueryInput = z.infer<typeof eventSearchQuerySchema>;
