import { describe, expect, it } from 'vitest';
import {
  ALL_PHRASE_TYPES,
  completeDaily,
  createEmptyProgress,
  pinDaily,
  recordSeen,
  setDailyRegions,
  setDailyTypes,
  setKnown,
  setPracticeCount,
  setTheme,
  toggleFavorite,
  touchUpdatedAt,
  type Progress,
} from './progress';
import {
  hasAnyLearningProgress,
  hasCustomSettings,
  isProgressEffectivelyEmpty,
  mergeProgress,
} from './progressMerge';

const MERGED_AT = '2026-06-15T12:00:00.000Z';

describe('progress emptiness helpers', () => {
  it('recognises an empty progress document', () => {
    const empty = createEmptyProgress();
    expect(hasAnyLearningProgress(empty)).toBe(false);
    expect(hasCustomSettings(empty)).toBe(false);
    expect(isProgressEffectivelyEmpty(empty)).toBe(true);
  });

  it('detects learning progress from known, favorites, seen, or streak', () => {
    const empty = createEmptyProgress();
    expect(hasAnyLearningProgress(setKnown(empty, 'a', true))).toBe(true);
    expect(hasAnyLearningProgress(toggleFavorite(empty, 'a'))).toBe(true);
    expect(hasAnyLearningProgress(recordSeen(empty, 'a', '2026-06-15'))).toBe(true);
    expect(hasAnyLearningProgress(completeDaily(empty, '2026-06-15'))).toBe(true);
    expect(isProgressEffectivelyEmpty(setKnown(empty, 'a', true))).toBe(false);
  });

  it('detects custom theme, practiceCount, dailyTypes, or dailyRegions settings', () => {
    const empty = createEmptyProgress();
    expect(hasCustomSettings(setTheme(empty, 'dark'))).toBe(true);
    expect(hasCustomSettings(setPracticeCount(empty, 5))).toBe(true);
    expect(hasCustomSettings(setDailyTypes(empty, ['proverb']))).toBe(true);
    expect(hasCustomSettings(setDailyRegions(empty, []))).toBe(false);
    expect(hasCustomSettings(setDailyRegions(empty, ['nl', 'be']))).toBe(false);
    expect(hasCustomSettings(setDailyRegions(empty, ['nl']))).toBe(true);
    expect(hasCustomSettings(setDailyRegions(empty, ['be']))).toBe(true);
    expect(isProgressEffectivelyEmpty(setTheme(empty, 'light'))).toBe(false);
    expect(isProgressEffectivelyEmpty(setPracticeCount(empty, 'all'))).toBe(false);
    expect(isProgressEffectivelyEmpty(setDailyTypes(empty, ['saying', 'idiom']))).toBe(false);
    expect(isProgressEffectivelyEmpty(setDailyRegions(empty, ['be']))).toBe(false);
  });
});

describe('mergeProgress', () => {
  it('unions and sorts known and favorites and picks the later seen date per phrase', () => {
    let local = createEmptyProgress();
    local = setKnown(local, 'zeta', true);
    local = setKnown(local, 'alpha', true);
    local = toggleFavorite(local, 'beta');
    local = recordSeen(local, 'alpha', '2026-06-14');
    local = recordSeen(local, 'only-local', '2026-06-10');

    let remote = createEmptyProgress();
    remote = setKnown(remote, 'beta', true);
    remote = setKnown(remote, 'alpha', true);
    remote = toggleFavorite(remote, 'alpha');
    remote = recordSeen(remote, 'alpha', '2026-06-12');
    remote = recordSeen(remote, 'only-remote', '2026-06-15');

    const merged = mergeProgress(local, remote, MERGED_AT);

    expect(merged.known).toEqual(['alpha', 'beta', 'zeta']);
    expect(merged.favorites).toEqual(['alpha', 'beta']);
    expect(merged.seen).toEqual({
      alpha: '2026-06-14',
      'only-local': '2026-06-10',
      'only-remote': '2026-06-15',
    });
    expect(merged.updatedAt).toBe(MERGED_AT);
  });

  it('merges streak using max longest and current/lastDay from the later lastDay (or max current on tie)', () => {
    const localNewer: Progress = {
      ...createEmptyProgress(),
      streak: { current: 2, longest: 4, lastDay: '2026-06-15' },
    };
    const remoteOlder: Progress = {
      ...createEmptyProgress(),
      streak: { current: 5, longest: 9, lastDay: '2026-06-10' },
    };

    expect(mergeProgress(localNewer, remoteOlder, MERGED_AT).streak).toEqual({
      current: 2,
      longest: 9,
      lastDay: '2026-06-15',
    });

    expect(mergeProgress(remoteOlder, localNewer, MERGED_AT).streak).toEqual({
      current: 2,
      longest: 9,
      lastDay: '2026-06-15',
    });

    const tieLocal: Progress = {
      ...createEmptyProgress(),
      streak: { current: 4, longest: 4, lastDay: '2026-06-15' },
    };
    const tieRemote: Progress = {
      ...createEmptyProgress(),
      streak: { current: 2, longest: 6, lastDay: '2026-06-15' },
    };
    expect(mergeProgress(tieLocal, tieRemote, MERGED_AT).streak).toEqual({
      current: 4,
      longest: 6,
      lastDay: '2026-06-15',
    });

    const empty = createEmptyProgress();
    expect(mergeProgress(empty, localNewer, MERGED_AT).streak).toEqual(localNewer.streak);
    expect(mergeProgress(localNewer, empty, MERGED_AT).streak).toEqual(localNewer.streak);
  });

  it('picks daily pin with the later dateKey and prefers remote on tie', () => {
    const empty = createEmptyProgress();
    const localEarlier = pinDaily(empty, { dateKey: '2026-06-14', phraseId: 'local-old' });
    const localToday = pinDaily(empty, { dateKey: '2026-06-15', phraseId: 'local-today' });
    const remoteToday = pinDaily(empty, { dateKey: '2026-06-15', phraseId: 'remote-today' });

    expect(mergeProgress(localEarlier, remoteToday, MERGED_AT).daily).toEqual({
      dateKey: '2026-06-15',
      phraseId: 'remote-today',
    });
    expect(mergeProgress(localToday, localEarlier, MERGED_AT).daily).toEqual({
      dateKey: '2026-06-15',
      phraseId: 'local-today',
    });
    expect(mergeProgress(localToday, remoteToday, MERGED_AT).daily).toEqual({
      dateKey: '2026-06-15',
      phraseId: 'remote-today',
    });
    expect(mergeProgress(empty, remoteToday, MERGED_AT).daily).toEqual({
      dateKey: '2026-06-15',
      phraseId: 'remote-today',
    });
    expect(mergeProgress(localToday, empty, MERGED_AT).daily).toEqual({
      dateKey: '2026-06-15',
      phraseId: 'local-today',
    });
    expect(mergeProgress(empty, empty, MERGED_AT).daily).toBeNull();
  });

  it('picks settings from the later updatedAt timestamp and prefers remote on ties or missing timestamps', () => {
    const localNewer = touchUpdatedAt(
      setDailyRegions(
        setDailyTypes(setPracticeCount(setTheme(createEmptyProgress(), 'dark'), 20), ['proverb']),
        ['be'],
      ),
      '2026-06-15T11:00:00.000Z',
    );
    const remoteOlder = touchUpdatedAt(
      setDailyRegions(
        setDailyTypes(setPracticeCount(setTheme(createEmptyProgress(), 'light'), 5), ['saying']),
        ['nl'],
      ),
      '2026-06-15T09:00:00.000Z',
    );

    expect(mergeProgress(localNewer, remoteOlder, MERGED_AT).settings).toEqual({
      theme: 'dark',
      practiceCount: 20,
      dailyTypes: ['proverb'],
      dailyRegions: ['be'],
    });
    expect(mergeProgress(remoteOlder, localNewer, MERGED_AT).settings).toEqual({
      theme: 'dark',
      practiceCount: 20,
      dailyTypes: ['proverb'],
      dailyRegions: ['be'],
    });

    // Tie prefers remote
    const tiedRemote = touchUpdatedAt(
      setDailyRegions(
        setDailyTypes(setPracticeCount(setTheme(createEmptyProgress(), 'light'), 5), ['idiom']),
        ['nl'],
      ),
      '2026-06-15T11:00:00.000Z',
    );
    expect(mergeProgress(localNewer, tiedRemote, MERGED_AT).settings).toEqual({
      theme: 'light',
      practiceCount: 5,
      dailyTypes: ['idiom'],
      dailyRegions: ['nl'],
    });

    // Missing timestamps prefer remote
    const localNoTs = setTheme(createEmptyProgress(), 'dark');
    const remoteNoTs = setTheme(createEmptyProgress(), 'light');
    expect(mergeProgress(localNoTs, remoteNoTs, MERGED_AT).settings).toEqual({
      theme: 'light',
      practiceCount: 10,
      dailyTypes: [...ALL_PHRASE_TYPES],
      dailyRegions: [],
    });
    expect(mergeProgress(localNewer, remoteNoTs, MERGED_AT).settings).toEqual({
      theme: 'light',
      practiceCount: 10,
      dailyTypes: [...ALL_PHRASE_TYPES],
      dailyRegions: [],
    });
  });

  it('is idempotent and commutative on known, favorites, seen, and streak.longest', () => {
    let a = createEmptyProgress();
    a = setKnown(a, 'beta', true);
    a = toggleFavorite(a, 'gamma');
    a = recordSeen(a, 'alpha', '2026-06-10');
    a = completeDaily(a, '2026-06-10');
    a = setTheme(a, 'dark');
    a = touchUpdatedAt(a, '2026-06-15T08:00:00.000Z');

    let b = createEmptyProgress();
    b = setKnown(b, 'alpha', true);
    b = toggleFavorite(b, 'alpha');
    b = recordSeen(b, 'alpha', '2026-06-12');
    b = { ...b, streak: { current: 3, longest: 7, lastDay: '2026-06-12' } };
    b = touchUpdatedAt(b, '2026-06-15T09:00:00.000Z');

    // Idempotency
    const selfMerged = mergeProgress(a, a, MERGED_AT);
    expect({ ...selfMerged, updatedAt: a.updatedAt }).toEqual(a);

    // Commutativity on learning fields
    const ab = mergeProgress(a, b, MERGED_AT);
    const ba = mergeProgress(b, a, MERGED_AT);
    expect(ab.known).toEqual(ba.known);
    expect(ab.favorites).toEqual(ba.favorites);
    expect(ab.seen).toEqual(ba.seen);
    expect(ab.streak.longest).toBe(ba.streak.longest);
  });
});
