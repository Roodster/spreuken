import { describe, expect, it } from 'vitest';
import { ALL_PHRASE_TYPES, createEmptyProgress } from '@/domain/progress';
import { MAX_PROGRESS_ITEMS, parseProgress } from './progressSchema';

describe('parseProgress', () => {
  it('fills defaults for an empty object and sorts/deduplicates id arrays', () => {
    const emptyObj = parseProgress({});
    expect(emptyObj.wasValid).toBe(true);
    expect(emptyObj.progress).toEqual(createEmptyProgress());

    const partial = parseProgress({
      known: ['zeta', 'alpha', 'zeta'],
      favorites: ['beta'],
      settings: { theme: 'dark', practiceCount: 20 },
      streak: { current: 2, longest: 5, lastDay: '2026-06-10' },
      daily: { dateKey: '2026-06-10', phraseId: 'alpha' },
      updatedAt: '2026-06-15T10:30:00.000Z',
    });

    expect(partial.wasValid).toBe(true);
    expect(partial.progress.schemaVersion).toBe(2);
    expect(partial.progress.known).toEqual(['alpha', 'zeta']);
    expect(partial.progress.favorites).toEqual(['beta']);
    expect(partial.progress.settings).toEqual({
      theme: 'dark',
      practiceCount: 20,
      dailyTypes: [...ALL_PHRASE_TYPES],
      dailyRegions: [],
    });
    expect(partial.progress.daily).toEqual({ dateKey: '2026-06-10', phraseId: 'alpha' });
    expect(partial.progress.updatedAt).toBe('2026-06-15T10:30:00.000Z');
  });

  it('migrates a full schemaVersion 1 document losslessly to schemaVersion 2', () => {
    const v1Document = {
      schemaVersion: 1,
      settings: { theme: 'light' },
      known: ['b-phrase', 'a-phrase'],
      favorites: ['a-phrase'],
      seen: { 'a-phrase': '2026-06-12', 'b-phrase': '2026-06-13' },
      streak: { current: 3, longest: 7, lastDay: '2026-06-13' },
      daily: { dateKey: '2026-06-13', phraseId: 'b-phrase' },
    };

    const parsed = parseProgress(v1Document);
    expect(parsed.wasValid).toBe(true);
    expect(parsed.progress).toEqual({
      schemaVersion: 2,
      settings: {
        theme: 'light',
        practiceCount: 10,
        dailyTypes: [...ALL_PHRASE_TYPES],
        dailyRegions: [],
      },
      known: ['a-phrase', 'b-phrase'],
      favorites: ['a-phrase'],
      seen: { 'a-phrase': '2026-06-12', 'b-phrase': '2026-06-13' },
      streak: { current: 3, longest: 7, lastDay: '2026-06-13' },
      daily: { dateKey: '2026-06-13', phraseId: 'b-phrase' },
      updatedAt: null,
    });
  });

  it('validates schemaVersion 2 with all valid practiceCount values and nullable updatedAt', () => {
    for (const practiceCount of [5, 10, 20, 'all'] as const) {
      const parsed = parseProgress({
        schemaVersion: 2,
        settings: { theme: 'system', practiceCount },
        updatedAt: null,
      });
      expect(parsed.wasValid).toBe(true);
      expect(parsed.progress.settings.practiceCount).toBe(practiceCount);
      expect(parsed.progress.updatedAt).toBeNull();
    }
  });

  it('validates and canonically normalises valid dailyTypes subsets', () => {
    const parsed = parseProgress({
      schemaVersion: 2,
      settings: {
        theme: 'dark',
        practiceCount: 10,
        dailyTypes: ['idiom', 'proverb', 'idiom'],
      },
    });
    expect(parsed.wasValid).toBe(true);
    expect(parsed.progress.settings.dailyTypes).toEqual(['proverb', 'idiom']);

    const single = parseProgress({
      schemaVersion: 2,
      settings: {
        theme: 'system',
        practiceCount: 5,
        dailyTypes: ['saying'],
      },
    });
    expect(single.wasValid).toBe(true);
    expect(single.progress.settings.dailyTypes).toEqual(['saying']);
  });

  it('validates and canonically normalises valid dailyRegions arrays and defaults missing to []', () => {
    const empty = parseProgress({
      schemaVersion: 2,
      settings: { theme: 'system', practiceCount: 10, dailyRegions: [] },
    });
    expect(empty.wasValid).toBe(true);
    expect(empty.progress.settings.dailyRegions).toEqual([]);

    const single = parseProgress({
      schemaVersion: 2,
      settings: { theme: 'system', practiceCount: 10, dailyRegions: ['be'] },
    });
    expect(single.wasValid).toBe(true);
    expect(single.progress.settings.dailyRegions).toEqual(['be']);

    const bothReversed = parseProgress({
      schemaVersion: 2,
      settings: { theme: 'system', practiceCount: 10, dailyRegions: ['be', 'nl'] },
    });
    expect(bothReversed.wasValid).toBe(true);
    expect(bothReversed.progress.settings.dailyRegions).toEqual(['nl', 'be']);
  });

  it('rejects corrupt inputs, invalid versions/ids/dates/practiceCount/dailyTypes/updatedAt, and size limit violations', () => {
    const cases: unknown[] = [
      null,
      'string',
      42,
      { schemaVersion: 3 },
      { settings: { theme: 'neon' } },
      { settings: { theme: 'dark', practiceCount: 15 } },
      { settings: { theme: 'dark', practiceCount: '10' } },
      { settings: { theme: 'dark', practiceCount: 10, dailyTypes: [] } },
      { settings: { theme: 'dark', practiceCount: 10, dailyTypes: ['quote'] } },
      { settings: { theme: 'dark', practiceCount: 10, dailyRegions: ['fr'] } },
      { settings: { theme: 'dark', practiceCount: 10, dailyRegions: ['nl', 'be', 'nl'] } },
      {
        settings: {
          theme: 'dark',
          practiceCount: 10,
          dailyTypes: ['proverb', 'saying', 'idiom', 'proverb'],
        },
      },
      { updatedAt: 'not-an-iso-timestamp' },
      { updatedAt: '2026-06-15' },
      { updatedAt: 1718448000000 },
      { known: ['INVALID_ID!'] },
      { known: Array.from({ length: MAX_PROGRESS_ITEMS + 1 }, (_, i) => `id-${String(i)}`) },
      { favorites: Array.from({ length: MAX_PROGRESS_ITEMS + 1 }, (_, i) => `id-${String(i)}`) },
      { seen: { 'valid-id': '2025-02-29' } },
      { seen: { 'BAD ID': '2026-01-01' } },
      { streak: { current: 5, longest: 3, lastDay: '2026-01-01' } },
      { streak: { current: -1, longest: 0, lastDay: null } },
      { daily: { dateKey: 'bad-date', phraseId: 'valid-id' } },
      { daily: { dateKey: '2026-01-01', phraseId: 'BAD' } },
    ];

    for (const input of cases) {
      const parsed = parseProgress(input);
      expect(parsed.wasValid).toBe(false);
      expect(parsed.progress).toEqual(createEmptyProgress());
    }
  });
});
