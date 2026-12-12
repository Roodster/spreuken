import { describe, expect, it } from 'vitest';
import { makePhrases } from '@/test/factories';
import { addDays } from './date';
import { getDailyPhrase } from './dailyPick';

describe('getDailyPhrase', () => {
  it('returns null for an empty list', () => {
    expect(getDailyPhrase([], '2026-06-15')).toBeNull();
  });

  it('returns the same phrase for the same date regardless of input order', () => {
    const phrases = makePhrases(7);
    const reversed = [...phrases].reverse();

    const pickA = getDailyPhrase(phrases, '2026-06-15');
    const pickB = getDailyPhrase(phrases, '2026-06-15');
    const pickReversed = getDailyPhrase(reversed, '2026-06-15');

    expect(pickA).not.toBeNull();
    expect(pickA).toEqual(pickB);
    expect(pickA).toEqual(pickReversed);
  });

  it('covers all 7 phrases exactly once over any 7 consecutive days', () => {
    const phrases = makePhrases(7);
    const seenIds = new Set<string>();

    for (let offset = 0; offset < 7; offset += 1) {
      const dateKey = addDays('2024-02-26', offset); // spans leap day 2024-02-29
      const pick = getDailyPhrase(phrases, dateKey);
      expect(pick).not.toBeNull();
      if (pick) {
        seenIds.add(pick.id);
      }
    }

    expect(seenIds.size).toBe(7);
  });

  it('covers all 365 phrases exactly once over 365 consecutive days across year and DST boundaries', () => {
    const phrases = makePhrases(365);
    const seenIds = new Set<string>();

    for (let offset = 0; offset < 365; offset += 1) {
      const dateKey = addDays('2025-12-20', offset); // spans year-end and both DST changes in 2026
      const pick = getDailyPhrase(phrases, dateKey);
      expect(pick).not.toBeNull();
      if (pick) {
        seenIds.add(pick.id);
      }
    }

    expect(seenIds.size).toBe(365);
  });

  it('handles negative day numbers before 1970-01-01 using positive modulo', () => {
    const phrases = makePhrases(7);
    const seenIds = new Set<string>();

    for (let offset = 0; offset < 7; offset += 1) {
      const dateKey = addDays('1969-12-25', offset);
      const pick = getDailyPhrase(phrases, dateKey);
      expect(pick).not.toBeNull();
      if (pick) {
        seenIds.add(pick.id);
      }
    }

    expect(seenIds.size).toBe(7);
  });
});
