import { ERROR_CODES } from './constants';
import { ValidationError } from './errors';

/**
 * Computes total ticket cost in integer minor units (paise/cents) before converting back
 * to major units so decimal prices (e.g. `19.99 * 3 === 59.97`, `0.1 * 3 === 0.3`) never suffer
 * IEEE-754 floating-point drift.
 *
 * @param pricePerTicket - Non-negative finite ticket price (up to 2 decimal places).
 * @param tickets - Positive whole number of tickets (`>= 1`).
 * @returns Exact total price in major currency units.
 * @throws {ValidationError} When `pricePerTicket` or `tickets` violates numeric invariants.
 */
export function calculateTotalPrice(pricePerTicket: number, tickets: number): number {
  if (!Number.isFinite(pricePerTicket) || pricePerTicket < 0) {
    throw new ValidationError(
      'Price per ticket must be a finite non-negative number',
      ERROR_CODES.VALIDATION_ERROR,
    );
  }
  if (!Number.isInteger(tickets) || tickets < 1) {
    throw new ValidationError(
      'Ticket count must be an integer of at least 1',
      ERROR_CODES.INVALID_TICKET_COUNT,
    );
  }

  const unitMinor = Math.round(pricePerTicket * 100);
  return (unitMinor * tickets) / 100;
}
