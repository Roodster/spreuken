import { describe, expect, it } from 'vitest';
import { makePhrases } from '../test/factories';
import {
  canStepForward,
  clampDateKeyToPresent,
  describeRelativeDay,
  resolvePhraseForDate,
  stepDailyDate,
} from './dailyNavigation';
import { getDailyPhrase } from './dailyPick';

const TODAY = '2026-12-13';

describe('dailyNavigation domain logic', () => {
  describe('canStepForward', () => {
    it('returns false on today and for future or invalid dates', () => {
      expect(canStepForward(TODAY, TODAY)).toBe(false);
      expect(canStepForward('2026-12-14', TODAY)).toBe(false);
      expect(canStepForward('2099-01-01', TODAY)).toBe(false);
      expect(canStepForward('not-a-date', TODAY)).toBe(false);
      expect(canStepForward('2026-02-30', TODAY)).toBe(false);
    });

    it('returns true strictly for valid past dates', () => {
      expect(canStepForward('2026-12-12', TODAY)).toBe(true);
      expect(canStepForward('2025-01-01', TODAY)).toBe(true);
      expect(canStepForward('2024-02-29', TODAY)).toBe(true);
    });
  });

  describe('clampDateKeyToPresent', () => {
    it('returns todayKey for nullish, empty, malformed, impossible, or future dates', () => {
      expect(clampDateKeyToPresent(null, TODAY)).toBe(TODAY);
      expect(clampDateKeyToPresent(undefined, TODAY)).toBe(TODAY);
      expect(clampDateKeyToPresent('', TODAY)).toBe(TODAY);
      expect(clampDateKeyToPresent('abc', TODAY)).toBe(TODAY);
      expect(clampDateKeyToPresent('2026-02-30', TODAY)).toBe(TODAY);
      expect(clampDateKeyToPresent('2026-13-01', TODAY)).toBe(TODAY);
      expect(clampDateKeyToPresent('2026-12-14', TODAY)).toBe(TODAY);
      expect(clampDateKeyToPresent('2099-01-01', TODAY)).toBe(TODAY);
    });

    it('preserves valid past and present date keys', () => {
      expect(clampDateKeyToPresent(TODAY, TODAY)).toBe(TODAY);
      expect(clampDateKeyToPresent('2026-12-12', TODAY)).toBe('2026-12-12');
      expect(clampDateKeyToPresent('2024-02-29', TODAY)).toBe('2024-02-29');
    });
  });

  describe('stepDailyDate', () => {
    it('steps backward unboundedly across month, year, and leap-day boundaries', () => {
      expect(stepDailyDate(TODAY, 'prev', TODAY)).toBe('2026-12-12');
      expect(stepDailyDate('2026-01-01', 'prev', TODAY)).toBe('2025-12-31');
      expect(stepDailyDate('2024-03-01', 'prev', TODAY)).toBe('2024-02-29');
      expect(stepDailyDate('2024-02-29', 'prev', TODAY)).toBe('2024-02-28');
      expect(stepDailyDate('2025-03-01', 'prev', TODAY)).toBe('2025-02-28');
    });

    it('steps forward toward todayKey and stops strictly at todayKey', () => {
      expect(stepDailyDate('2026-12-11', 'next', TODAY)).toBe('2026-12-12');
      expect(stepDailyDate('2026-12-12', 'next', TODAY)).toBe(TODAY);
      expect(stepDailyDate(TODAY, 'next', TODAY)).toBe(TODAY);
    });

    it('clamps future or invalid inputs and never enters the future', () => {
      expect(stepDailyDate('2099-01-01', 'next', TODAY)).toBe(TODAY);
      expect(stepDailyDate('invalid', 'next', TODAY)).toBe(TODAY);
      expect(stepDailyDate('2099-01-01', 'prev', TODAY)).toBe('2026-12-12');
    });
  });

  describe('describeRelativeDay', () => {
    it('classifies today, yesterday, and older past days accurately', () => {
      expect(describeRelativeDay(TODAY, TODAY)).toEqual({ kind: 'today', daysAgo: 0 });
      expect(describeRelativeDay('2026-12-12', TODAY)).toEqual({ kind: 'yesterday', daysAgo: 1 });
      expect(describeRelativeDay('2026-12-11', TODAY)).toEqual({ kind: 'past', daysAgo: 2 });
      expect(describeRelativeDay('2025-12-13', TODAY)).toEqual({ kind: 'past', daysAgo: 365 });
    });

    it('clamps future or invalid inputs to today with daysAgo = 0', () => {
      expect(describeRelativeDay('2099-01-01', TODAY)).toEqual({ kind: 'today', daysAgo: 0 });
      expect(describeRelativeDay('bad', TODAY)).toEqual({ kind: 'today', daysAgo: 0 });
    });
  });

  describe('resolvePhraseForDate', () => {
    it('returns null for an empty phrase list', () => {
      expect(resolvePhraseForDate([], TODAY, TODAY, null)).toBeNull();
    });

    it('uses DailyPin strictly when viewing todayKey and pin matches todayKey', () => {
      const phrases = makePhrases(10);
      const deterministicToday = getDailyPhrase(phrases, TODAY);
      const alternatePhrase = phrases.find((p) => p.id !== deterministicToday?.id);
      expect(alternatePhrase).toBeDefined();

      const todayPin = { dateKey: TODAY, phraseId: alternatePhrase?.id ?? '' };
      expect(resolvePhraseForDate(phrases, TODAY, TODAY, todayPin)?.id).toBe(alternatePhrase?.id);

      // Pin for another day is ignored on today
      const stalePin = { dateKey: '2026-12-12', phraseId: alternatePhrase?.id ?? '' };
      expect(resolvePhraseForDate(phrases, TODAY, TODAY, stalePin)?.id).toBe(
        deterministicToday?.id,
      );

      // Pin whose phraseId no longer exists falls back to deterministic getDailyPhrase
      const missingPin = { dateKey: TODAY, phraseId: 'missing-id' };
      expect(resolvePhraseForDate(phrases, TODAY, TODAY, missingPin)?.id).toBe(
        deterministicToday?.id,
      );
    });

    it('ignores DailyPin on past days and resolves deterministically via getDailyPhrase', () => {
      const phrases = makePhrases(10);
      const yesterday = '2026-12-12';
      const expectedYesterday = getDailyPhrase(phrases, yesterday);
      const otherPhrase = phrases.find((p) => p.id !== expectedYesterday?.id);
      expect(otherPhrase).toBeDefined();

      const yesterdayPin = { dateKey: yesterday, phraseId: otherPhrase?.id ?? '' };
      expect(resolvePhraseForDate(phrases, yesterday, TODAY, yesterdayPin)?.id).toBe(
        expectedYesterday?.id,
      );
    });

    it('clamps future viewedDateKey to todayKey before resolving', () => {
      const phrases = makePhrases(10);
      const expectedToday = getDailyPhrase(phrases, TODAY);
      expect(resolvePhraseForDate(phrases, '2099-01-01', TODAY, null)?.id).toBe(expectedToday?.id);
    });

    it('filters today and historical dates strictly by dailyTypes and ignores pins outside dailyTypes', () => {
      const phrases = makePhrases(9); // 3 proverb, 3 saying, 3 idiom
      const proverb = phrases.find((p) => p.type === 'proverb');
      const idiom = phrases.find((p) => p.type === 'idiom');
      expect(proverb).toBeDefined();
      expect(idiom).toBeDefined();

      // Pinned proverb is kept when proverb is still in dailyTypes
      const proverbPin = { dateKey: TODAY, phraseId: proverb?.id ?? '' };
      expect(
        resolvePhraseForDate(phrases, TODAY, TODAY, proverbPin, ['proverb', 'saying'])?.id,
      ).toBe(proverb?.id);

      // Pinned proverb is ignored when dailyTypes excludes proverb
      const resolvedIdiom = resolvePhraseForDate(phrases, TODAY, TODAY, proverbPin, ['idiom']);
      expect(resolvedIdiom?.type).toBe('idiom');

      // Historical dates also resolve strictly within dailyTypes
      const pastSaying = resolvePhraseForDate(phrases, '2026-12-10', TODAY, null, ['saying']);
      expect(pastSaying?.type).toBe('saying');

      // Returns null when no phrases match dailyTypes
      const proverbsOnly = phrases.filter((p) => p.type === 'proverb');
      expect(resolvePhraseForDate(proverbsOnly, TODAY, TODAY, null, ['idiom'])).toBeNull();
    });

    it('filters by dailyRegions (empty or both = all) and intersects with dailyTypes', () => {
      const nlPhrases = makePhrases(6, () => ({ region: 'nl' }));
      const bePhrases = makePhrases(3, (i) => ({
        region: 'be',
        type: i === 0 ? 'proverb' : 'saying',
      }));
      const combined = [...nlPhrases, ...bePhrases];
      const fullToday = getDailyPhrase(combined, TODAY);

      expect(
        resolvePhraseForDate(combined, TODAY, TODAY, null, ['proverb', 'saying', 'idiom'], [])?.id,
      ).toBe(fullToday?.id);
      expect(
        resolvePhraseForDate(
          combined,
          TODAY,
          TODAY,
          null,
          ['proverb', 'saying', 'idiom'],
          ['nl', 'be'],
        )?.id,
      ).toBe(fullToday?.id);

      // Pin with nl region is ignored when dailyRegions is ['be']
      const nlPin = { dateKey: TODAY, phraseId: nlPhrases[0]?.id ?? '' };
      const resolvedTodayBe = resolvePhraseForDate(
        combined,
        TODAY,
        TODAY,
        nlPin,
        ['proverb', 'saying', 'idiom'],
        ['be'],
      );
      expect(resolvedTodayBe?.region).toBe('be');

      const resolvedPastBe = resolvePhraseForDate(
        combined,
        '2026-12-10',
        TODAY,
        null,
        ['proverb', 'saying', 'idiom'],
        ['be'],
      );
      expect(resolvedPastBe?.region).toBe('be');

      // Intersection of dailyTypes and dailyRegions
      const beProverb = resolvePhraseForDate(combined, TODAY, TODAY, null, ['proverb'], ['be']);
      expect(beProverb?.region).toBe('be');
      expect(beProverb?.type).toBe('proverb');

      // Empty intersection returns null
      expect(resolvePhraseForDate(combined, TODAY, TODAY, null, ['idiom'], ['be'])).toBeNull();
    });
  });
});
