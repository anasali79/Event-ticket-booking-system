/**
 * Standardized machine-readable error codes returned in `{ error: { code, message, details? } }`.
 */
export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  ROUTE_NOT_FOUND: 'ROUTE_NOT_FOUND',
  CONFLICT: 'CONFLICT',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
  EMAIL_ALREADY_REGISTERED: 'EMAIL_ALREADY_REGISTERED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  EVENT_NOT_FOUND: 'EVENT_NOT_FOUND',
  DUPLICATE_EVENT_CODE: 'DUPLICATE_EVENT_CODE',
  EVENT_HAS_BOOKINGS: 'EVENT_HAS_BOOKINGS',
  INVALID_TICKET_COUNT: 'INVALID_TICKET_COUNT',
  INSUFFICIENT_SEATS: 'INSUFFICIENT_SEATS',
  EVENT_ALREADY_STARTED: 'EVENT_ALREADY_STARTED',
  BOOKING_NOT_FOUND: 'BOOKING_NOT_FOUND',
  NOT_BOOKING_OWNER: 'NOT_BOOKING_OWNER',
  BOOKING_ALREADY_CANCELLED: 'BOOKING_ALREADY_CANCELLED',
} as const;

/**
 * Union type of all supported application error codes.
 */
export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

/**
 * Supported event categories enforced by domain validation.
 */
export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'other'] as const;

/**
 * Union type of valid event categories.
 */
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

/**
 * Supported user roles in RBAC checks.
 */
export const USER_ROLES = ['user', 'admin'] as const;

/**
 * Union type of supported user roles.
 */
export type UserRole = (typeof USER_ROLES)[number];

/**
 * Valid lifecycle states for a ticket booking.
 */
export const BOOKING_STATUSES = ['confirmed', 'cancelled'] as const;

/**
 * Union type of booking statuses.
 */
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/**
 * Shared domain validation boundaries and HTTP limits.
 */
export const DOMAIN_LIMITS = {
  JSON_BODY_LIMIT: '10kb',
  EVENT_CODE_MIN: 3,
  EVENT_CODE_MAX: 20,
  EVENT_NAME_MIN: 2,
  EVENT_NAME_MAX: 120,
  EVENT_IMAGE_URL_MAX: 500,
  MAX_EVENT_IMAGE_BYTES: 2 * 1024 * 1024,
  USER_NAME_MIN: 2,
  USER_NAME_MAX: 60,
  PASSWORD_MIN: 8,
  PASSWORD_MAX: 72,
  MAX_TICKET_PRICE: 1_000_000,
  MAX_SEATS: 100_000,
} as const;
