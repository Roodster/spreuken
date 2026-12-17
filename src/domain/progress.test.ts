import { describe, expect, it } from 'vitest';
import { makePhrase } from '@/test/factories';
import {
  ALL_PHRASE_TYPES,
  DEFAULT_PRACTICE_COUNT,
  completeDaily,
  countKnown,
  createEmptyProgress,
  filterPhrasesByRegions,
  filterPhrasesByTypes,
  isAllRegions,
  isFavorite,
  isKnown,
  normalizePhraseRegions,
  normalizePhraseTypes,
  pinDaily,
  recordSeen,
  resetLearningProgress,
  setDailyRegions,
  setDailyTypes,
  setKnown,
  setPracticeCount,
  setTheme,
  toggleFavorite,
  touchUpdatedAt,
} from './progress';

describe('progress domain transitions', () => {
  it('creates an empty progress document at schemaVersion 2 with defaults', () => {
    expect(createEmptyProgress()).toEqual({
      schemaVersion: 2,
      settings: {
        theme: 'system',
        practiceCount: DEFAULT_PRACTICE_COUNT,
        dailyTypes: [...ALL_PHRASE_TYPES],
        dailyRegions: [],
      },
      known: [],
      favorites: [],
      seen: {},
      streak: { current: 0, longest: 0, lastDay: null },
      daily: null,
      updatedAt: null,
    });
  });

  it('sets and unsets known phrases sorted and unique, keeping same ref when unchanged', () => {
    const p0 = createEmptyProgress();
    expect(setKnown(p0, 'beta', false)).toBe(p0);

    const p1 = setKnown(p0, 'beta', true);
    const p2 = setKnown(p1, 'alpha', true);
    expect(p2.known).toEqual(['alpha', 'beta']);
    expect(setKnown(p2, 'alpha', true)).toBe(p2);
    expect(isKnown(p2, 'alpha')).toBe(true);
    expect(isKnown(p2, 'gamma')).toBe(false);

    const p3 = setKnown(p2, 'alpha', false);
    expect(p3.known).toEqual(['beta']);
    expect(p2.known).toEqual(['alpha', 'beta']);
  });

  it('toggles favorites while keeping the list sorted and unique', () => {
    const p0 = createEmptyProgress();
    const p1 = toggleFavorite(p0, 'zeta');
    const p2 = toggleFavorite(p1, 'alpha');

    expect(p2.favorites).toEqual(['alpha', 'zeta']);
    expect(isFavorite(p2, 'alpha')).toBe(true);

    const p3 = toggleFavorite(p2, 'alpha');
    expect(p3.favorites).toEqual(['zeta']);
    expect(isFavorite(p3, 'alpha')).toBe(false);
  });

  it('records seen date and returns same reference when unchanged', () => {
    const p0 = createEmptyProgress();
    const p1 = recordSeen(p0, 'p-1', '2026-05-10');

    expect(p1.seen).toEqual({ 'p-1': '2026-05-10' });
    expect(recordSeen(p1, 'p-1', '2026-05-10')).toBe(p1);

    const p2 = recordSeen(p1, 'p-1', '2026-05-11');
    expect(p2.seen).toEqual({ 'p-1': '2026-05-11' });
    expect(p1.seen).toEqual({ 'p-1': '2026-05-10' });
  });

  it('updates theme and pins daily card with same-reference optimization', () => {
    const p0 = createEmptyProgress();
    expect(setTheme(p0, 'system')).toBe(p0);

    const p1 = setTheme(p0, 'dark');
    expect(p1.settings.theme).toBe('dark');
    expect(setTheme(p1, 'dark')).toBe(p1);

    const pin = { dateKey: '2026-05-10', phraseId: 'p-1' };
    const p2 = pinDaily(p1, pin);
    expect(p2.daily).toEqual(pin);
    expect(pinDaily(p2, { dateKey: '2026-05-10', phraseId: 'p-1' })).toBe(p2);
  });

  it('completes daily card via streak logic and returns same reference on duplicate day', () => {
    const p0 = createEmptyProgress();
    const p1 = completeDaily(p0, '2026-05-10');

    expect(p1.streak).toEqual({ current: 1, longest: 1, lastDay: '2026-05-10' });
    expect(completeDaily(p1, '2026-05-10')).toBe(p1);

    const p2 = completeDaily(p1, '2026-05-11');
    expect(p2.streak).toEqual({ current: 2, longest: 2, lastDay: '2026-05-11' });
  });

  it('counts only known phrase ids that exist in the provided phrases list', () => {
    const phrases = [makePhrase({ id: 'a' }), makePhrase({ id: 'b' })];
    let progress = createEmptyProgress();
    progress = setKnown(progress, 'a', true);
    progress = setKnown(progress, 'removed-id', true);

    expect(countKnown(progress, phrases)).toBe(1);
  });

  it('updates practiceCount with same-reference optimization and optional updatedAt', () => {
    const p0 = createEmptyProgress();
    expect(setPracticeCount(p0, 10)).toBe(p0);

    const p1 = setPracticeCount(p0, 20);
    expect(p1.settings.practiceCount).toBe(20);
    expect(p1.updatedAt).toBeNull();
    expect(setPracticeCount(p1, 20)).toBe(p1);

    const p2 = setPracticeCount(p1, 'all', '2026-06-15T10:00:00.000Z');
    expect(p2.settings.practiceCount).toBe('all');
    expect(p2.updatedAt).toBe('2026-06-15T10:00:00.000Z');
  });

  it('touches updatedAt without mutating the original progress object', () => {
    const p0 = createEmptyProgress();
    const p1 = touchUpdatedAt(p0, '2026-06-15T12:00:00.000Z');

    expect(p1).not.toBe(p0);
    expect(p1.updatedAt).toBe('2026-06-15T12:00:00.000Z');
    expect(p0.updatedAt).toBeNull();
  });

  it('normalises, filters, and updates dailyTypes while enforcing the minimum-1 invariant', () => {
    expect(normalizePhraseTypes(['idiom', 'proverb', 'idiom'])).toEqual(['proverb', 'idiom']);

    const p0 = createEmptyProgress();
    expect(setDailyTypes(p0, [])).toBe(p0);
    expect(setDailyTypes(p0, ['idiom', 'saying', 'proverb'])).toBe(p0);

    const p1 = setDailyTypes(p0, ['idiom', 'proverb'], '2026-06-15T10:00:00.000Z');
    expect(p1.settings.dailyTypes).toEqual(['proverb', 'idiom']);
    expect(p1.updatedAt).toBe('2026-06-15T10:00:00.000Z');
    expect(setDailyTypes(p1, ['proverb', 'idiom'])).toBe(p1);
    expect(setDailyTypes(p1, [])).toBe(p1);

    const phrases = [
      makePhrase({ id: 'p-1', type: 'proverb' }),
      makePhrase({ id: 's-1', type: 'saying' }),
      makePhrase({ id: 'i-1', type: 'idiom' }),
    ];
    expect(filterPhrasesByTypes(phrases, ['proverb', 'saying', 'idiom'])).toBe(phrases);
    expect(filterPhrasesByTypes(phrases, ['saying']).map((p) => p.id)).toEqual(['s-1']);
    expect(filterPhrasesByTypes(phrases, ['idiom', 'proverb']).map((p) => p.id)).toEqual([
      'p-1',
      'i-1',
    ]);
  });

  it('normalises, filters, and updates dailyRegions allowing empty (= all regions)', () => {
    expect(normalizePhraseRegions(['be', 'nl', 'be'])).toEqual(['nl', 'be']);
    expect(isAllRegions([])).toBe(true);
    expect(isAllRegions(['nl', 'be'])).toBe(true);
    expect(isAllRegions(['be', 'nl'])).toBe(true);
    expect(isAllRegions(['nl'])).toBe(false);
    expect(isAllRegions(['be'])).toBe(false);

    const p0 = createEmptyProgress();
    expect(setDailyRegions(p0, [])).toBe(p0);

    const p1 = setDailyRegions(p0, ['be'], '2026-06-15T10:00:00.000Z');
    expect(p1.settings.dailyRegions).toEqual(['be']);
    expect(p1.updatedAt).toBe('2026-06-15T10:00:00.000Z');
    expect(setDailyRegions(p1, ['be'])).toBe(p1);

    const p2 = setDailyRegions(p1, ['be', 'nl']);
    expect(p2.settings.dailyRegions).toEqual(['nl', 'be']);
    expect(setDailyRegions(p2, ['nl', 'be'])).toBe(p2);

    const p3 = setDailyRegions(p2, [], '2026-06-15T11:00:00.000Z');
    expect(p3.settings.dailyRegions).toEqual([]);
    expect(p3.updatedAt).toBe('2026-06-15T11:00:00.000Z');

    const phrases = [
      makePhrase({ id: 'nl-1', region: 'nl' }),
      makePhrase({ id: 'be-1', region: 'be' }),
    ];
    expect(filterPhrasesByRegions(phrases, [])).toBe(phrases);
    expect(filterPhrasesByRegions(phrases, ['nl', 'be'])).toBe(phrases);
    expect(filterPhrasesByRegions(phrases, ['nl']).map((p) => p.id)).toEqual(['nl-1']);
    expect(filterPhrasesByRegions(phrases, ['be']).map((p) => p.id)).toEqual(['be-1']);
  });

  it('resets learning progress while preserving theme, practiceCount, dailyTypes, and dailyRegions', () => {
    let progress = createEmptyProgress();
    progress = setTheme(progress, 'dark');
    progress = setPracticeCount(progress, 20, '2026-06-14T10:00:00.000Z');
    progress = setDailyTypes(progress, ['saying', 'idiom']);
    progress = setDailyRegions(progress, ['be']);
    progress = setKnown(progress, 'alpha', true);
    progress = toggleFavorite(progress, 'beta');
    progress = recordSeen(progress, 'alpha', '2026-06-14');
    progress = completeDaily(progress, '2026-06-14');
    progress = pinDaily(progress, { dateKey: '2026-06-14', phraseId: 'alpha' });

    const reset = resetLearningProgress(progress, '2026-06-15T09:00:00.000Z');
    expect(reset).toEqual({
      schemaVersion: 2,
      settings: {
        theme: 'dark',
        practiceCount: 20,
        dailyTypes: ['saying', 'idiom'],
        dailyRegions: ['be'],
      },
      known: [],
      favorites: [],
      seen: {},
      streak: { current: 0, longest: 0, lastDay: null },
      daily: null,
      updatedAt: '2026-06-15T09:00:00.000Z',
    });

    const resetPreservingTimestamp = resetLearningProgress(progress);
    expect(resetPreservingTimestamp.updatedAt).toBe('2026-06-14T10:00:00.000Z');
    expect(resetPreservingTimestamp.settings).toEqual({
      theme: 'dark',
      practiceCount: 20,
      dailyTypes: ['saying', 'idiom'],
      dailyRegions: ['be'],
    });
  });
});
