import { describe, expect, it } from 'vitest';
import {
  addDays,
  dateKeyToDayNumber,
  diffCalendarDays,
  isValidDateKey,
  nextDateKey,
  previousDateKey,
  toDateKey,
} from './date';

describe('date domain utilities', () => {
  describe('toDateKey', () => {
    it('formats local year, month, and day without UTC shift', () => {
      const earlyMorning = new Date(2026, 0, 5, 0, 15, 0);
      const lateNight = new Date(2026, 11, 31, 23, 59, 59);

      expect(toDateKey(earlyMorning)).toBe('2026-01-05');
      expect(toDateKey(lateNight)).toBe('2026-12-31');
    });

    it('handles DST transition dates constructed in local time', () => {
      const springForward = new Date(2026, 2, 29, 3, 30, 0);
      const fallBack = new Date(2026, 9, 25, 2, 30, 0);

      expect(toDateKey(springForward)).toBe('2026-03-29');
      expect(toDateKey(fallBack)).toBe('2026-10-25');
    });

    it('throws on an invalid Date instance', () => {
      expect(() => toDateKey(new Date(Number.NaN))).toThrow(RangeError);
    });
  });

  describe('isValidDateKey', () => {
    it('accepts valid calendar dates including leap days', () => {
      expect(isValidDateKey('2024-02-29')).toBe(true);
      expect(isValidDateKey('2000-02-29')).toBe(true);
      expect(isValidDateKey('1970-01-01')).toBe(true);
      expect(isValidDateKey('2026-12-31')).toBe(true);
    });

    it('rejects malformed strings and non-existent calendar dates', () => {
      expect(isValidDateKey('2025-02-29')).toBe(false);
      expect(isValidDateKey('1900-02-29')).toBe(false);
      expect(isValidDateKey('2026-04-31')).toBe(false);
      expect(isValidDateKey('2026-13-01')).toBe(false);
      expect(isValidDateKey('2026-00-10')).toBe(false);
      expect(isValidDateKey('2026-1-5')).toBe(false);
      expect(isValidDateKey('not-a-date')).toBe(false);
    });
  });

  describe('dateKeyToDayNumber', () => {
    it('returns 0 for Unix epoch and consecutive integers across DST and leap boundaries', () => {
      expect(dateKeyToDayNumber('1970-01-01')).toBe(0);
      expect(dateKeyToDayNumber('1969-12-31')).toBe(-1);
      expect(dateKeyToDayNumber('2026-03-30') - dateKeyToDayNumber('2026-03-29')).toBe(1);
      expect(dateKeyToDayNumber('2026-10-26') - dateKeyToDayNumber('2026-10-25')).toBe(1);
      expect(dateKeyToDayNumber('2024-03-01') - dateKeyToDayNumber('2024-02-28')).toBe(2);
    });

    it('throws on an invalid date key', () => {
      expect(() => dateKeyToDayNumber('2025-02-29')).toThrow(RangeError);
    });
  });

  describe('addDays and previousDateKey', () => {
    it('crosses month, year, leap-day, and DST boundaries accurately', () => {
      expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
      expect(addDays('2024-02-29', 1)).toBe('2024-03-01');
      expect(addDays('2025-02-28', 1)).toBe('2025-03-01');
      expect(addDays('2025-12-31', 1)).toBe('2026-01-01');
      expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
      expect(addDays('2026-03-28', 3)).toBe('2026-03-31');
      expect(addDays('2026-10-24', 3)).toBe('2026-10-27');
      expect(previousDateKey('2026-03-01')).toBe('2026-02-28');
      expect(previousDateKey('2024-03-01')).toBe('2024-02-29');
    });

    it('throws on invalid key or non-integer days', () => {
      expect(() => addDays('bad', 1)).toThrow(RangeError);
      expect(() => addDays('2026-01-01', 1.5)).toThrow(RangeError);
    });
  });

  describe('nextDateKey', () => {
    it('steps forward across normal days, month-end, leap days, and year rollovers', () => {
      expect(nextDateKey('2026-06-15')).toBe('2026-06-16');
      expect(nextDateKey('2026-01-31')).toBe('2026-02-01');
      expect(nextDateKey('2024-02-28')).toBe('2024-02-29');
      expect(nextDateKey('2024-02-29')).toBe('2024-03-01');
      expect(nextDateKey('2025-02-28')).toBe('2025-03-01');
      expect(nextDateKey('2026-12-31')).toBe('2027-01-01');
    });

    it('throws on an invalid date key', () => {
      expect(() => nextDateKey('2026-02-30')).toThrow(RangeError);
    });
  });

  describe('diffCalendarDays', () => {
    it('returns zero, positive, and negative day differences across DST and leap years', () => {
      expect(diffCalendarDays('2026-06-15', '2026-06-15')).toBe(0);
      expect(diffCalendarDays('2026-06-15', '2026-06-18')).toBe(3);
      expect(diffCalendarDays('2026-06-18', '2026-06-15')).toBe(-3);
      expect(diffCalendarDays('2026-03-28', '2026-03-31')).toBe(3);
      expect(diffCalendarDays('2026-10-24', '2026-10-27')).toBe(3);
      expect(diffCalendarDays('2024-02-28', '2024-03-01')).toBe(2);
      expect(diffCalendarDays('2025-02-28', '2025-03-01')).toBe(1);
      expect(diffCalendarDays('2025-12-31', '2026-01-01')).toBe(1);
    });

    it('throws when either key is invalid', () => {
      expect(() => diffCalendarDays('bad', '2026-06-15')).toThrow(RangeError);
      expect(() => diffCalendarDays('2026-06-15', '2026-02-30')).toThrow(RangeError);
    });
  });
});
