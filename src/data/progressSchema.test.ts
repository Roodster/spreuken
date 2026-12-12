import { describe, expect, it } from 'vitest';
import { createEmptyProgress } from '@/domain/progress';
import { MAX_PROGRESS_ITEMS, parseProgress } from './progressSchema';

describe('parseProgress', () => {
  it('fills defaults for an empty object and sorts/deduplicates id arrays', () => {
    const emptyObj = parseProgress({});
    expect(emptyObj.wasValid).toBe(true);
    expect(emptyObj.progress).toEqual(createEmptyProgress());

    const partial = parseProgress({
      known: ['zeta', 'alpha', 'zeta'],
      favorites: ['beta'],
      settings: { theme: 'dark' },
      streak: { current: 2, longest: 5, lastDay: '2026-06-10' },
      daily: { dateKey: '2026-06-10', phraseId: 'alpha' },
    });

    expect(partial.wasValid).toBe(true);
    expect(partial.progress.known).toEqual(['alpha', 'zeta']);
    expect(partial.progress.favorites).toEqual(['beta']);
    expect(partial.progress.settings.theme).toBe('dark');
    expect(partial.progress.daily).toEqual({ dateKey: '2026-06-10', phraseId: 'alpha' });
  });

  it('rejects corrupt inputs, invalid ids/dates, bad streak invariant, and size limit violations', () => {
    const cases: unknown[] = [
      null,
      'string',
      42,
      { schemaVersion: 2 },
      { settings: { theme: 'neon' } },
      { known: ['INVALID_ID!'] },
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
