export interface DateFormatOptions {
  timeZone?: string;
}

export interface DateGroupOptions {
  now?: Date;
  timeZone?: string;
}

export interface FormattedDateTime {
  dateLabel: string;
  timeLabel: string;
  timezoneName: string;
  fullLabel: string;
}

function getDatePartsInZone(date: Date, timeZone?: string): {
  weekday: string;
  day: string;
  month: string;
  year: string;
} {
  const parts = new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone,
  }).formatToParts(date);

  const lookup = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? '';

  return {
    weekday: lookup('weekday'),
    day: lookup('day'),
    month: lookup('month'),
    year: lookup('year'),
  };
}

function formatDateOnlyLabel(date: Date, timeZone?: string): string {
  const { weekday, day, month, year } = getDatePartsInZone(date, timeZone);
  return `${weekday}, ${day} ${month} ${year}`;
}

function getDayKeyInZone(date: Date, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone,
  }).format(date);
}

/**
 * Formats a UTC ISO timestamp in the user's local timezone with a visible short timezone name.
 */
export function formatDateTime(isoUtc: string, options: DateFormatOptions = {}): FormattedDateTime {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    return {
      dateLabel: 'Invalid date',
      timeLabel: '',
      timezoneName: '',
      fullLabel: 'Invalid date',
    };
  }

  const dateLabel = formatDateOnlyLabel(date, options.timeZone);
  const timeParts = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZoneName: 'short',
    timeZone: options.timeZone,
  }).formatToParts(date);

  const tzPart = timeParts.find((part) => part.type === 'timeZoneName')?.value ?? '';
  const timeOnly = timeParts
    .filter((part) => part.type !== 'timeZoneName')
    .map((part) => part.value)
    .join('')
    .trim();
  const timeLabel = timeOnly;
  const timezoneName = tzPart;
  const fullLabel = timezoneName
    ? `${dateLabel} at ${timeLabel} ${timezoneName}`
    : `${dateLabel} at ${timeLabel}`;

  return {
    dateLabel,
    timeLabel,
    timezoneName,
    fullLabel,
  };
}

/**
 * Labels a programme date section as Today, Tomorrow, or weekday + date in the target timezone.
 */
export function formatDateGroupLabel(isoUtc: string, options: DateGroupOptions = {}): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    return 'Invalid date';
  }
  const now = options.now ?? new Date();
  const targetKey = getDayKeyInZone(date, options.timeZone);
  const todayKey = getDayKeyInZone(now, options.timeZone);
  if (targetKey === todayKey) {
    return 'Today';
  }

  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const tomorrowKey = getDayKeyInZone(tomorrow, options.timeZone);
  if (targetKey === tomorrowKey) {
    return 'Tomorrow';
  }

  return formatDateOnlyLabel(date, options.timeZone);
}

/**
 * Returns true if the ISO timestamp is missing, invalid, or at/before `now`.
 */
export function isPast(isoUtc: string, now: Date = new Date()): boolean {
  const ms = Date.parse(isoUtc);
  if (Number.isNaN(ms)) {
    return true;
  }
  return ms <= now.getTime();
}

/**
 * Converts a UTC ISO string into a `YYYY-MM-DDTHH:mm` value for `<input type="datetime-local">`.
 */
export function toLocalInputValue(isoUtc: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (n: number): string => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

/**
 * Converts a `<input type="datetime-local">` value into a UTC ISO-8601 string.
 */
export function toUtcIsoFromLocal(localValue: string): string {
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toISOString();
}
