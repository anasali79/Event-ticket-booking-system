import { EVENT_CATEGORIES, type EventCategory } from '../../types/api';
import { toUtcIsoFromLocal } from '../../utils/datetime';

export const EVENT_CODE_REGEX = /^[A-Z0-9-]{3,20}$/;
export const MAX_EVENT_TEXT_LENGTH = 120;
export const MIN_EVENT_TEXT_LENGTH = 2;
export const MAX_TICKET_PRICE = 1_000_000;
export const MAX_SEATS = 100_000;
export const MAX_EVENT_IMAGE_BYTES = 2 * 1024 * 1024;
export const ALLOWED_EVENT_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

export interface EventFormValues {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: string;
  ticketPrice: string;
  seatsAvailable: string;
}

export interface EventFormErrors {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  dateTime?: string;
  ticketPrice?: string;
  seatsAvailable?: string;
}

export interface ValidatedEventFields {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTimeUtc: string | null;
  ticketPrice: number;
  seatsAvailable: number | null;
}

export interface EventValidationResult {
  errors: EventFormErrors;
  parsed: ValidatedEventFields | null;
}

export interface AddSeatsValidationResult {
  valid: boolean;
  seats: number | null;
  error: string | null;
}

function validateTextField(raw: string, label: string): { value: string; error?: string } {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { value: trimmed, error: `${label} is required.` };
  }
  if (trimmed.length < MIN_EVENT_TEXT_LENGTH || trimmed.length > MAX_EVENT_TEXT_LENGTH) {
    return {
      value: trimmed,
      error: `${label} must be ${MIN_EVENT_TEXT_LENGTH} to ${MAX_EVENT_TEXT_LENGTH} characters.`,
    };
  }
  return { value: trimmed };
}

function validateTicketPriceInput(raw: string): { value: number | null; error?: string } {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { value: null, error: 'Ticket price is required.' };
  }
  if (trimmed.startsWith('-')) {
    return { value: null, error: 'Ticket price cannot be negative.' };
  }
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(trimmed)) {
    return { value: null, error: 'Enter a valid ticket price.' };
  }
  if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(trimmed)) {
    return { value: null, error: 'Ticket price can have at most 2 decimal places.' };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { value: null, error: 'Enter a valid ticket price.' };
  }
  if (parsed > MAX_TICKET_PRICE) {
    return { value: null, error: 'Ticket price cannot exceed 1,000,000.' };
  }
  return { value: parsed };
}

function validateSeatsAvailableInput(raw: string): { value: number | null; error?: string } {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { value: null, error: 'Seats available is required.' };
  }
  if (trimmed.startsWith('-')) {
    return { value: null, error: 'Seats available must be 0 or more.' };
  }
  if (!/^\d+$/.test(trimmed)) {
    return { value: null, error: 'Seats available must be a whole number.' };
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    return { value: null, error: 'Seats available must be 0 or more.' };
  }
  if (parsed > MAX_SEATS) {
    return { value: null, error: 'Seats available cannot exceed 100,000.' };
  }
  return { value: parsed };
}

/**
 * Validates create and edit event form values, checking future dateTime on create or changed edits.
 */
export function validateEventForm(
  values: EventFormValues,
  options: {
    isEdit: boolean;
    initialDateTimeLocal?: string;
    now?: Date;
  },
): EventValidationResult {
  const errors: EventFormErrors = {};
  const referenceNow = options.now ?? new Date();

  const normalizedCode = values.eventCode.trim().toUpperCase();
  if (!normalizedCode) {
    errors.eventCode = 'Event code is required.';
  } else if (!EVENT_CODE_REGEX.test(normalizedCode)) {
    errors.eventCode = 'Event code must be 3 to 20 uppercase letters, digits, or hyphens.';
  }

  const nameResult = validateTextField(values.name, 'Event name');
  if (nameResult.error) {
    errors.name = nameResult.error;
  }

  const venueResult = validateTextField(values.venue, 'Venue');
  if (venueResult.error) {
    errors.venue = venueResult.error;
  }

  if (!EVENT_CATEGORIES.includes(values.category)) {
    errors.category = 'Select a valid category.';
  }

  let dateTimeUtc: string | null = null;
  const dateTimeChanged = !options.isEdit || values.dateTime !== (options.initialDateTimeLocal ?? '');
  if (dateTimeChanged) {
    const trimmedDate = values.dateTime.trim();
    if (!trimmedDate) {
      errors.dateTime = 'Date and time is required.';
    } else {
      const converted = toUtcIsoFromLocal(trimmedDate);
      const ms = Date.parse(converted);
      if (!converted || Number.isNaN(ms)) {
        errors.dateTime = 'Enter a valid date and time.';
      } else if (ms <= referenceNow.getTime()) {
        errors.dateTime = 'Date and time must be in the future.';
      } else {
        dateTimeUtc = converted;
      }
    }
  }

  const priceResult = validateTicketPriceInput(values.ticketPrice);
  if (priceResult.error) {
    errors.ticketPrice = priceResult.error;
  }

  let seatsValue: number | null = null;
  if (!options.isEdit) {
    const seatsResult = validateSeatsAvailableInput(values.seatsAvailable);
    if (seatsResult.error) {
      errors.seatsAvailable = seatsResult.error;
    } else {
      seatsValue = seatsResult.value;
    }
  }

  if (Object.keys(errors).length > 0 || priceResult.value === null) {
    return { errors, parsed: null };
  }

  return {
    errors,
    parsed: {
      eventCode: normalizedCode,
      name: nameResult.value,
      venue: venueResult.value,
      category: values.category,
      dateTimeUtc,
      ticketPrice: priceResult.value,
      seatsAvailable: seatsValue,
    },
  };
}

/**
 * Validates the integer seats-to-add input (1..100,000) for AddSeatsModal.
 */
export function validateAddSeats(raw: string): AddSeatsValidationResult {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { valid: false, seats: null, error: 'Enter the number of seats to add.' };
  }
  if (trimmed.startsWith('-')) {
    return { valid: false, seats: null, error: 'Seats to add must be at least 1.' };
  }
  if (!/^\d+$/.test(trimmed)) {
    return { valid: false, seats: null, error: 'Seats to add must be a whole number.' };
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return { valid: false, seats: null, error: 'Seats to add must be at least 1.' };
  }
  if (parsed > MAX_SEATS) {
    return { valid: false, seats: null, error: 'Seats to add cannot exceed 100,000.' };
  }
  return { valid: true, seats: parsed, error: null };
}

/**
 * Validates an admin-selected cover image file for MIME type and maximum 2 MB size.
 */
export function validateEventImageFile(file: File): string | null {
  const isAllowedType = (ALLOWED_EVENT_IMAGE_MIME_TYPES as readonly string[]).includes(file.type);
  if (!isAllowedType) {
    return 'Only PNG, JPEG, or WebP images are allowed.';
  }
  if (file.size <= 0) {
    return 'Selected image file is empty.';
  }
  if (file.size > MAX_EVENT_IMAGE_BYTES) {
    return 'Image size must be 2 MB or smaller.';
  }
  return null;
}
