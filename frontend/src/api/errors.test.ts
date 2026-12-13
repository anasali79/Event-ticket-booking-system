import { describe, expect, it } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import { getErrorCode, getErrorMessage } from './errors';

function makeAxiosError(
  status: number,
  data?: unknown,
  code = 'ERR_BAD_REQUEST',
): AxiosError {
  return new AxiosError('Request failed', code, undefined, undefined, {
    status,
    statusText: 'Error',
    headers: new AxiosHeaders(),
    config: { headers: new AxiosHeaders() },
    data,
  });
}

describe('API error mapping utilities', () => {
  it('should map known backend error codes to plain actionable copy without apologies or exclamation marks', () => {
    const invalidCreds = makeAxiosError(401, {
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
    });
    expect(getErrorCode(invalidCreds)).toBe('INVALID_CREDENTIALS');
    expect(getErrorMessage(invalidCreds)).toBe('Invalid email or password');

    const duplicateEmail = makeAxiosError(409, {
      error: { code: 'EMAIL_ALREADY_REGISTERED', message: 'Email already exists' },
    });
    expect(getErrorMessage(duplicateEmail)).toBe('This email is already registered');

    const insufficient = makeAxiosError(409, {
      error: { code: 'INSUFFICIENT_SEATS', message: 'Only 2 seats remaining' },
    });
    expect(getErrorMessage(insufficient)).toContain('Only 2 seats remaining');
    expect(getErrorMessage(insufficient)).not.toMatch(/!|oops|sorry/i);

    const hasBookings = makeAxiosError(409, {
      error: { code: 'EVENT_HAS_BOOKINGS', message: 'Bookings exist' },
    });
    expect(getErrorMessage(hasBookings)).toBe(
      'This event cannot be deleted because bookings already exist.',
    );
  });

  it('should map network failures without response to a connection retry message', () => {
    const networkErr = new AxiosError('Network Error', 'ERR_NETWORK');
    expect(getErrorCode(networkErr)).toBe('NETWORK_ERROR');
    expect(getErrorMessage(networkErr)).toBe(
      'Unable to reach the server. Check your connection and try again.',
    );
  });

  it('should handle unknown Error and non-Error values safely', () => {
    expect(getErrorCode(new Error('Boom'))).toBeNull();
    expect(getErrorMessage(new Error('Boom'))).toBe('Boom');
    expect(getErrorMessage('weird')).toBe('Something went wrong. Please try again.');
  });
});
