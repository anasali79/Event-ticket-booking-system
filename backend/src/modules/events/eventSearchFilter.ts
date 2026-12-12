import type { FilterQuery } from 'mongoose';
import type { EventCategory } from '../../common/constants';
import type { EventDocument } from './event.model';

const REGEXP_SPECIAL_CHARS = /[.*+?^${}()|[\]\\]/g;

/**
 * Validated search parameters accepted by event search queries and repositories.
 */
export interface EventSearchCriteria {
  /** Partial case-insensitive event name substring. */
  name?: string;
  /** Partial case-insensitive venue substring. */
  venue?: string;
  /** Exact event category match. */
  category?: EventCategory;
  /** Inclusive lower bound for `dateTime`. */
  startDate?: Date;
  /** Inclusive upper bound for `dateTime`. */
  endDate?: Date;
  /** Inclusive lower bound for `ticketPrice`. */
  minPrice?: number;
  /** Inclusive upper bound for `ticketPrice`. */
  maxPrice?: number;
}

/**
 * Escapes regular expression metacharacters so user-provided text matches literally in `$regex`.
 *
 * @param value - Raw search text.
 * @returns Regex-safe literal pattern string.
 */
export function escapeRegExp(value: string): string {
  return value.replace(REGEXP_SPECIAL_CHARS, '\\$&');
}

function toCaseInsensitiveContains(value?: string): { $regex: string; $options: 'i' } | undefined {
  const trimmed = value?.trim();
  return trimmed ? { $regex: escapeRegExp(trimmed), $options: 'i' } : undefined;
}

/**
 * Builds a pure Mongoose filter query for searching events.
 * Defaults to upcoming events (`dateTime > now`) only when neither `startDate` nor `endDate` is provided.
 *
 * @param criteria - Normalized search criteria.
 * @param now - Current instant from injected Clock.
 * @returns Mongoose filter query combining all active conditions with AND semantics.
 */
export function buildEventSearchFilter(
  criteria: EventSearchCriteria,
  now: Date,
): FilterQuery<EventDocument> {
  const filter: FilterQuery<EventDocument> = {};

  const nameRegex = toCaseInsensitiveContains(criteria.name);
  if (nameRegex) {
    filter.name = nameRegex;
  }

  const venueRegex = toCaseInsensitiveContains(criteria.venue);
  if (venueRegex) {
    filter.venue = venueRegex;
  }

  if (criteria.category !== undefined) {
    filter.category = criteria.category;
  }

  if (criteria.startDate === undefined && criteria.endDate === undefined) {
    filter.dateTime = { $gt: now };
  } else {
    filter.dateTime = {
      ...(criteria.startDate !== undefined ? { $gte: criteria.startDate } : {}),
      ...(criteria.endDate !== undefined ? { $lte: criteria.endDate } : {}),
    };
  }

  if (criteria.minPrice !== undefined || criteria.maxPrice !== undefined) {
    filter.ticketPrice = {
      ...(criteria.minPrice !== undefined ? { $gte: criteria.minPrice } : {}),
      ...(criteria.maxPrice !== undefined ? { $lte: criteria.maxPrice } : {}),
    };
  }

  return filter;
}
