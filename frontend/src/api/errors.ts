import { isAxiosError } from 'axios';
import type { ApiErrorPayload } from '../types/api';

const ERROR_MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'Invalid email or password',
  EMAIL_ALREADY_REGISTERED: 'This email is already registered',
  EVENT_HAS_BOOKINGS: 'This event cannot be deleted because bookings already exist.',
  DUPLICATE_EVENT_CODE: 'This event code is already in use. Enter a different code.',
  BOOKING_ALREADY_CANCELLED: 'This booking has already been cancelled.',
  NOT_BOOKING_OWNER: 'You can only cancel bookings created by your account.',
  EVENT_NOT_FOUND: 'This event could not be found.',
  BOOKING_NOT_FOUND: 'This booking could not be found.',
  RATE_LIMIT_EXCEEDED: 'Too many attempts. Wait a moment and try again.',
};

function extractApiError(error: unknown): ApiErrorPayload['error'] | null {
  if (!isAxiosError(error)) {
    return null;
  }
  const data = error.response?.data as Partial<ApiErrorPayload> | undefined;
  if (
    data &&
    typeof data === 'object' &&
    data.error &&
    typeof data.error.code === 'string' &&
    typeof data.error.message === 'string'
  ) {
    return data.error;
  }
  return null;
}

/**
 * Extracts a backend machine-readable error code or returns `'NETWORK_ERROR'` on connection loss.
 */
export function getErrorCode(error: unknown): string | null {
  const apiError = extractApiError(error);
  if (apiError) {
    return apiError.code;
  }
  if (isAxiosError(error) && !error.response) {
    return 'NETWORK_ERROR';
  }
  return null;
}

/**
 * Maps Axios API errors, network failures, and unknown errors into clear user-facing copy.
 */
export function getErrorMessage(error: unknown): string {
  const apiError = extractApiError(error);
  if (apiError) {
    return ERROR_MESSAGES[apiError.code] ?? apiError.message;
  }

  if (isAxiosError(error) && !error.response) {
    return 'Unable to reach the server. Check your connection and try again.';
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return 'Something went wrong. Please try again.';
}
