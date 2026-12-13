import { getErrorCode, getErrorMessage } from '../api/errors';

export interface QuantityValidationResult {
  valid: boolean;
  quantity: number | null;
  error: string | null;
}

/**
 * Validates raw ticket stepper input against positive integer rules and remaining seats.
 */
export function validateTicketQuantity(raw: string, seatsAvailable: number): QuantityValidationResult {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { valid: false, quantity: null, error: 'Enter a ticket quantity of at least 1.' };
  }

  if (/^-\d*(?:\.\d+)?$/.test(trimmed)) {
    return { valid: false, quantity: null, error: 'Ticket count must be at least 1.' };
  }

  if (!/^\d+$/.test(trimmed)) {
    return { valid: false, quantity: null, error: 'Enter a whole number of tickets.' };
  }

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return { valid: false, quantity: parsed, error: 'Ticket count must be at least 1.' };
  }

  if (seatsAvailable <= 0) {
    return {
      valid: false,
      quantity: parsed,
      error: 'All seats for this event are sold out.',
    };
  }

  if (parsed > seatsAvailable) {
    const noun = seatsAvailable === 1 ? 'seat' : 'seats';
    return {
      valid: false,
      quantity: parsed,
      error: `Only ${seatsAvailable} ${noun} remain for this event. Lower the ticket count to ${seatsAvailable} or fewer.`,
    };
  }

  return { valid: true, quantity: parsed, error: null };
}

export interface BookingFailureResolution {
  message: string;
  shouldRefresh: boolean;
  clampedQuantity: number | null;
}

/**
 * Maps booking API rejection errors into UI error copy, refresh trigger, and clamped quantity.
 */
export function resolveBookingFailure(
  error: unknown,
  attemptedQuantity: number,
  currentSeatsAvailable: number,
): BookingFailureResolution {
  const code = getErrorCode(error);

  if (code === 'INSUFFICIENT_SEATS') {
    const message = getErrorMessage(error);
    const match = /(\d+)\s+seat/i.exec(message);
    const remaining = match ? Number(match[1]) : currentSeatsAvailable;
    const clampedQuantity =
      Number.isInteger(remaining) && remaining >= 1 && attemptedQuantity > remaining
        ? remaining
        : null;

    return {
      message,
      shouldRefresh: true,
      clampedQuantity,
    };
  }

  if (code === 'EVENT_ALREADY_STARTED') {
    return {
      message: 'This event has already started and can no longer be booked.',
      shouldRefresh: true,
      clampedQuantity: null,
    };
  }

  return {
    message: getErrorMessage(error),
    shouldRefresh: false,
    clampedQuantity: null,
  };
}
