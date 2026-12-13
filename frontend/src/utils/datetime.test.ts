import { describe, expect, it } from 'vitest';
import {
  formatDateGroupLabel,
  formatDateTime,
  isPast,
  toLocalInputValue,
  toUtcIsoFromLocal,
} from './datetime';

describe('datetime utilities', () => {
  it('should format an ISO UTC timestamp in local time with a visible short timezone name', () => {
    const formatted = formatDateTime('2026-12-20T14:00:00.000Z', { timeZone: 'Asia/Kolkata' });

    expect(formatted.dateLabel).toBe('Sun, 20 Dec 2026');
    expect(formatted.timeLabel).toContain('7:30');
    expect(formatted.timezoneName).toBeTruthy();
    expect(formatted.fullLabel).toContain(formatted.dateLabel);
    expect(formatted.fullLabel).toContain(formatted.timezoneName);
  });

  it('should label date groups as Today, Tomorrow, or weekday with date', () => {
    const now = new Date('2026-12-20T05:00:00.000Z');

    expect(
      formatDateGroupLabel('2026-12-20T14:00:00.000Z', { now, timeZone: 'Asia/Kolkata' }),
    ).toBe('Today');
    expect(
      formatDateGroupLabel('2026-12-21T14:00:00.000Z', { now, timeZone: 'Asia/Kolkata' }),
    ).toBe('Tomorrow');
    expect(
      formatDateGroupLabel('2026-12-25T14:00:00.000Z', { now, timeZone: 'Asia/Kolkata' }),
    ).toBe('Fri, 25 Dec 2026');
  });

  it('should detect past or started timestamps against injected now', () => {
    const now = new Date('2026-12-20T10:00:00.000Z');

    expect(isPast('2026-12-20T09:59:59.000Z', now)).toBe(true);
    expect(isPast('2026-12-20T10:00:00.000Z', now)).toBe(true);
    expect(isPast('2026-12-20T10:00:01.000Z', now)).toBe(false);
    expect(isPast('not-a-date', now)).toBe(true);
  });

  it('should convert between UTC ISO strings and datetime-local input values', () => {
    const iso = '2026-12-28T18:00:00.000Z';
    const localVal = toLocalInputValue(iso);

    expect(localVal).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    const roundTrip = toUtcIsoFromLocal(localVal);
    expect(new Date(roundTrip).getTime()).toBe(new Date(iso).getTime());
    expect(roundTrip.endsWith('Z')).toBe(true);
  });
});
