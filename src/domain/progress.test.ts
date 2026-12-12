import { describe, expect, it } from 'vitest';
import { makePhrase } from '@/test/factories';
import {
  completeDaily,
  countKnown,
  createEmptyProgress,
  isFavorite,
  isKnown,
  pinDaily,
  recordSeen,
  setKnown,
  setTheme,
  toggleFavorite,
} from './progress';

describe('progress domain transitions', () => {
  it('creates an empty progress document at schemaVersion 1', () => {
    expect(createEmptyProgress()).toEqual({
      schemaVersion: 1,
      settings: { theme: 'system' },
      known: [],
      favorites: [],
      seen: {},
      streak: { current: 0, longest: 0, lastDay: null },
      daily: null,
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
});
