export type Clock = () => Date;

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

interface DateKeyParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

function padTwo(value: number): string {
  return String(value).padStart(2, '0');
}

function padFour(value: number): string {
  return String(value).padStart(4, '0');
}

function parseDateKeyParts(value: string): DateKeyParts | null {
  const match = DATE_KEY_PATTERN.exec(value);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const check = new Date(Date.UTC(year, month - 1, day));
  check.setUTCFullYear(year, month - 1, day);

  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

/**
 * Formats a Date into a local calendar key (YYYY-MM-DD) without UTC conversion.
 */
export function toDateKey(date: Date): string {
  if (Number.isNaN(date.getTime())) {
    throw new RangeError('Invalid Date passed to toDateKey');
  }

  return `${padFour(date.getFullYear())}-${padTwo(date.getMonth() + 1)}-${padTwo(date.getDate())}`;
}

/**
 * Checks whether a string is a valid YYYY-MM-DD calendar date key.
 */
export function isValidDateKey(value: string): boolean {
  return parseDateKeyParts(value) !== null;
}

/**
 * Converts a valid YYYY-MM-DD date key into integer days since 1970-01-01 (UTC, no DST drift).
 */
export function dateKeyToDayNumber(key: string): number {
  const parts = parseDateKeyParts(key);
  if (!parts) {
    throw new RangeError(`Invalid date key: "${key}"`);
  }

  const utcDate = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  utcDate.setUTCFullYear(parts.year, parts.month - 1, parts.day);
  return Math.floor(utcDate.getTime() / MS_PER_DAY);
}

/**
 * Adds a whole number of calendar days to a YYYY-MM-DD date key without DST drift.
 */
export function addDays(key: string, days: number): string {
  const parts = parseDateKeyParts(key);
  if (!parts) {
    throw new RangeError(`Invalid date key: "${key}"`);
  }
  if (!Number.isInteger(days)) {
    throw new RangeError(`Days offset must be an integer, received: ${String(days)}`);
  }

  const utcDate = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  utcDate.setUTCFullYear(parts.year, parts.month - 1, parts.day + days);

  return `${padFour(utcDate.getUTCFullYear())}-${padTwo(utcDate.getUTCMonth() + 1)}-${padTwo(
    utcDate.getUTCDate(),
  )}`;
}

/**
 * Returns the YYYY-MM-DD date key for the calendar day immediately preceding the given key.
 */
export function previousDateKey(key: string): string {
  return addDays(key, -1);
}

/**
 * Returns the YYYY-MM-DD date key for the calendar day immediately following the given key.
 */
export function nextDateKey(key: string): string {
  return addDays(key, 1);
}

/**
 * Returns the signed integer calendar-day difference (`toKey - fromKey`) without DST drift.
 * Positive when `toKey` is after `fromKey`, `0` when equal, negative when `toKey` is before `fromKey`.
 */
export function diffCalendarDays(fromKey: string, toKey: string): number {
  return dateKeyToDayNumber(toKey) - dateKeyToDayNumber(fromKey);
}
