import { EVENT_CATEGORIES, type EventCategory, type EventSearchParams } from '../types/api';

export const CATEGORY_LABELS: Record<EventCategory, string> = {
  concert: 'Concert',
  conference: 'Conference',
  sports: 'Sports',
  theatre: 'Theatre',
  other: 'Other',
};

const VALID_CATEGORY_SET = new Set<string>(EVENT_CATEGORIES);
const NUMERIC_PATTERN = /^-?(?:\d+(?:\.\d+)?|\.\d+)$/;

function isValidCategory(value: string | undefined): value is EventCategory {
  return typeof value === 'string' && VALID_CATEGORY_SET.has(value);
}

/**
 * Strips empty and invalid keys from search parameters so API and URL strings stay minimal.
 */
export function sanitizeEventFilters(filters: EventSearchParams): EventSearchParams {
  const cleaned: EventSearchParams = {};

  const name = filters.name?.trim();
  if (name) {
    cleaned.name = name;
  }

  const venue = filters.venue?.trim();
  if (venue) {
    cleaned.venue = venue;
  }

  if (isValidCategory(filters.category)) {
    cleaned.category = filters.category;
  }

  const startDate = filters.startDate?.trim();
  if (startDate) {
    cleaned.startDate = startDate;
  }

  const endDate = filters.endDate?.trim();
  if (endDate) {
    cleaned.endDate = endDate;
  }

  if (filters.minPrice !== undefined && String(filters.minPrice).trim() !== '') {
    cleaned.minPrice = String(filters.minPrice).trim();
  }

  if (filters.maxPrice !== undefined && String(filters.maxPrice).trim() !== '') {
    cleaned.maxPrice = String(filters.maxPrice).trim();
  }

  return cleaned;
}

/**
 * Returns true when at least one non-empty filter parameter is active.
 */
export function hasActiveEventFilters(filters: EventSearchParams): boolean {
  return Object.keys(sanitizeEventFilters(filters)).length > 0;
}

/**
 * Validates price and date combinations before issuing a search request.
 */
export function validateEventFilters(filters: EventSearchParams): string | null {
  const minRaw = filters.minPrice !== undefined ? String(filters.minPrice).trim() : '';
  const maxRaw = filters.maxPrice !== undefined ? String(filters.maxPrice).trim() : '';

  let minVal: number | null = null;
  let maxVal: number | null = null;

  if (minRaw !== '') {
    if (!NUMERIC_PATTERN.test(minRaw) || !Number.isFinite(Number(minRaw))) {
      return 'Minimum price must be a valid number.';
    }
    minVal = Number(minRaw);
    if (minVal < 0) {
      return 'Prices cannot be negative.';
    }
  }

  if (maxRaw !== '') {
    if (!NUMERIC_PATTERN.test(maxRaw) || !Number.isFinite(Number(maxRaw))) {
      return 'Maximum price must be a valid number.';
    }
    maxVal = Number(maxRaw);
    if (maxVal < 0) {
      return 'Prices cannot be negative.';
    }
  }

  if (minVal !== null && maxVal !== null && minVal > maxVal) {
    return 'Minimum price cannot exceed maximum price.';
  }

  const start = filters.startDate?.trim() ?? '';
  const end = filters.endDate?.trim() ?? '';
  if (start && end && start > end) {
    return 'Start date cannot be after end date.';
  }

  return null;
}

/**
 * Parses URL query parameters into sanitized `EventSearchParams`.
 */
export function parseSearchParamsToFilters(searchParams: URLSearchParams): EventSearchParams {
  const rawCategory = searchParams.get('category') ?? undefined;
  return sanitizeEventFilters({
    name: searchParams.get('name') ?? undefined,
    venue: searchParams.get('venue') ?? undefined,
    category: isValidCategory(rawCategory) ? rawCategory : undefined,
    startDate: searchParams.get('startDate') ?? undefined,
    endDate: searchParams.get('endDate') ?? undefined,
    minPrice: searchParams.get('minPrice') ?? undefined,
    maxPrice: searchParams.get('maxPrice') ?? undefined,
  });
}

/**
 * Serializes active search filters into URLSearchParams, omitting empty fields.
 */
export function filtersToSearchParams(filters: EventSearchParams): URLSearchParams {
  const cleaned = sanitizeEventFilters(filters);
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(cleaned)) {
    if (value !== undefined && value !== '') {
      next.set(key, String(value));
    }
  }
  return next;
}

/**
 * Compares two filter objects for value equality after sanitization.
 */
export function filtersEqual(a: EventSearchParams, b: EventSearchParams): boolean {
  const cleanA = sanitizeEventFilters(a);
  const cleanB = sanitizeEventFilters(b);
  const keysA = Object.keys(cleanA) as (keyof EventSearchParams)[];
  const keysB = Object.keys(cleanB) as (keyof EventSearchParams)[];
  if (keysA.length !== keysB.length) {
    return false;
  }
  return keysA.every((key) => cleanA[key] === cleanB[key]);
}
