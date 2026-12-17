import {
  PHRASE_REGIONS,
  PHRASE_TYPES,
  type Phrase,
  type PhraseRegion,
  type PhraseType,
} from './phrase';
import type { PracticeCount } from './practice';
import { applyDailyCompletion, type Streak } from './streak';

export type { Streak } from './streak';

export type ThemePreference = 'system' | 'light' | 'dark';

export const DEFAULT_PRACTICE_COUNT: PracticeCount = 10;
export const ALL_PHRASE_TYPES: readonly PhraseType[] = PHRASE_TYPES;
export const ALL_PHRASE_REGIONS: readonly PhraseRegion[] = PHRASE_REGIONS;

export interface ProgressSettings {
  readonly theme: ThemePreference;
  readonly practiceCount: PracticeCount;
  readonly dailyTypes: readonly PhraseType[];
  readonly dailyRegions: readonly PhraseRegion[];
}

export interface DailyPin {
  readonly dateKey: string;
  readonly phraseId: string;
}

export interface Progress {
  readonly schemaVersion: 2;
  readonly settings: ProgressSettings;
  readonly known: readonly string[];
  readonly favorites: readonly string[];
  readonly seen: Readonly<Record<string, string>>;
  readonly streak: Streak;
  readonly daily: DailyPin | null;
  readonly updatedAt: string | null;
}

function compareLex(a: string, b: string): number {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

function insertSortedUnique(list: readonly string[], item: string): readonly string[] {
  if (list.includes(item)) {
    return list;
  }
  return [...list, item].sort(compareLex);
}

function removeSorted(list: readonly string[], item: string): readonly string[] {
  if (!list.includes(item)) {
    return list;
  }
  return list.filter((entry) => entry !== item);
}

/**
 * Creates a fresh, empty Progress document at schema version 2.
 */
export function createEmptyProgress(): Progress {
  return {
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
  };
}

/**
 * Deduplicates and canonically orders phrase types according to `PHRASE_TYPES`.
 */
export function normalizePhraseTypes(types: readonly PhraseType[]): readonly PhraseType[] {
  return PHRASE_TYPES.filter((type) => types.includes(type));
}

/**
 * Deduplicates and canonically orders phrase regions according to `PHRASE_REGIONS`.
 */
export function normalizePhraseRegions(regions: readonly PhraseRegion[]): readonly PhraseRegion[] {
  return PHRASE_REGIONS.filter((region) => regions.includes(region));
}

/**
 * Returns true when `regions` represents all available regions (either empty or every region).
 */
export function isAllRegions(regions: readonly PhraseRegion[]): boolean {
  if (regions.length === 0) {
    return true;
  }
  return normalizePhraseRegions(regions).length === PHRASE_REGIONS.length;
}

/**
 * Filters `phrases` to entries whose region is in `regions`.
 * Returns the original `phrases` reference unchanged when `isAllRegions(regions)` is true.
 */
export function filterPhrasesByRegions(
  phrases: readonly Phrase[],
  regions: readonly PhraseRegion[],
): readonly Phrase[] {
  if (isAllRegions(regions)) {
    return phrases;
  }

  const normalized = normalizePhraseRegions(regions);
  return phrases.filter((phrase) => normalized.includes(phrase.region));
}

/**
 * Filters `phrases` to entries whose type is in `types`.
 * Returns the original `phrases` reference unchanged when all phrase types are included.
 */
export function filterPhrasesByTypes(
  phrases: readonly Phrase[],
  types: readonly PhraseType[],
): readonly Phrase[] {
  const normalized = normalizePhraseTypes(types);
  if (normalized.length === PHRASE_TYPES.length) {
    return phrases;
  }

  return phrases.filter((phrase) => normalized.includes(phrase.type));
}

/**
 * Marks or unmarks a phrase as known, keeping the list unique and sorted.
 * Returns the same Progress reference when no change occurs.
 */
export function setKnown(progress: Progress, phraseId: string, known: boolean): Progress {
  const nextKnown = known
    ? insertSortedUnique(progress.known, phraseId)
    : removeSorted(progress.known, phraseId);

  if (nextKnown === progress.known) {
    return progress;
  }

  return {
    ...progress,
    known: nextKnown,
  };
}

/**
 * Toggles a phrase's favorite status, keeping the list unique and sorted.
 */
export function toggleFavorite(progress: Progress, phraseId: string): Progress {
  const nextFavorites = progress.favorites.includes(phraseId)
    ? removeSorted(progress.favorites, phraseId)
    : insertSortedUnique(progress.favorites, phraseId);

  return {
    ...progress,
    favorites: nextFavorites,
  };
}

/**
 * Records the date key when a phrase was last seen.
 * Returns the same Progress reference if the stored date key is already identical.
 */
export function recordSeen(progress: Progress, phraseId: string, dateKey: string): Progress {
  if (progress.seen[phraseId] === dateKey) {
    return progress;
  }

  return {
    ...progress,
    seen: {
      ...progress.seen,
      [phraseId]: dateKey,
    },
  };
}

/**
 * Updates the user's theme preference. Returns the same reference if unchanged.
 */
export function setTheme(progress: Progress, theme: ThemePreference): Progress {
  if (progress.settings.theme === theme) {
    return progress;
  }

  return {
    ...progress,
    settings: {
      ...progress.settings,
      theme,
    },
  };
}

/**
 * Updates the user's default practice count. Returns the same reference if unchanged.
 */
export function setPracticeCount(
  progress: Progress,
  count: PracticeCount,
  updatedAt?: string,
): Progress {
  if (progress.settings.practiceCount === count) {
    return progress;
  }

  return {
    ...progress,
    settings: {
      ...progress.settings,
      practiceCount: count,
    },
    ...(updatedAt !== undefined ? { updatedAt } : {}),
  };
}

/**
 * Updates the user's daily expression type filter.
 * Enforces the minimum-1 invariant (empty input returns `progress` unchanged) and returns the same
 * reference when the canonical type selection is unchanged.
 */
export function setDailyTypes(
  progress: Progress,
  types: readonly PhraseType[],
  updatedAt?: string,
): Progress {
  const normalized = normalizePhraseTypes(types);
  if (normalized.length === 0) {
    return progress;
  }

  const current = progress.settings.dailyTypes;
  if (
    normalized.length === current.length &&
    normalized.every((type, idx) => type === current[idx])
  ) {
    return progress;
  }

  return {
    ...progress,
    settings: {
      ...progress.settings,
      dailyTypes: normalized,
    },
    ...(updatedAt !== undefined ? { updatedAt } : {}),
  };
}

/**
 * Updates the user's daily expression region filter.
 * Empty input (`[]`) is valid and means all regions are active.
 * Returns the same reference when the canonical region selection is unchanged.
 */
export function setDailyRegions(
  progress: Progress,
  regions: readonly PhraseRegion[],
  updatedAt?: string,
): Progress {
  const normalized = normalizePhraseRegions(regions);
  const current = progress.settings.dailyRegions;
  if (
    normalized.length === current.length &&
    normalized.every((region, idx) => region === current[idx])
  ) {
    return progress;
  }

  return {
    ...progress,
    settings: {
      ...progress.settings,
      dailyRegions: normalized,
    },
    ...(updatedAt !== undefined ? { updatedAt } : {}),
  };
}

/**
 * Returns a copy of `progress` with its `updatedAt` ISO-8601 timestamp updated.
 */
export function touchUpdatedAt(progress: Progress, updatedAt: string): Progress {
  return {
    ...progress,
    updatedAt,
  };
}

/**
 * Clears all learning progress (known, favorites, seen, streak, daily) while preserving settings.
 */
export function resetLearningProgress(progress: Progress, updatedAt?: string): Progress {
  return {
    ...createEmptyProgress(),
    settings: {
      ...progress.settings,
      dailyTypes: [...progress.settings.dailyTypes],
      dailyRegions: [...progress.settings.dailyRegions],
    },
    updatedAt: updatedAt ?? progress.updatedAt,
  };
}

/**
 * Pins the daily phrase for a specific date key. Returns the same reference if unchanged.
 */
export function pinDaily(progress: Progress, pin: DailyPin): Progress {
  if (progress.daily?.dateKey === pin.dateKey && progress.daily.phraseId === pin.phraseId) {
    return progress;
  }

  return {
    ...progress,
    daily: { dateKey: pin.dateKey, phraseId: pin.phraseId },
  };
}

/**
 * Applies daily completion streak logic for `dateKey`. Returns the same reference if unchanged.
 */
export function completeDaily(progress: Progress, dateKey: string): Progress {
  const nextStreak = applyDailyCompletion(progress.streak, dateKey);

  if (nextStreak === progress.streak) {
    return progress;
  }

  return {
    ...progress,
    streak: nextStreak,
  };
}

/**
 * Returns true if `phraseId` is marked as known.
 */
export function isKnown(progress: Progress, phraseId: string): boolean {
  return progress.known.includes(phraseId);
}

/**
 * Returns true if `phraseId` is marked as a favorite.
 */
export function isFavorite(progress: Progress, phraseId: string): boolean {
  return progress.favorites.includes(phraseId);
}

/**
 * Counts how many known phrase ids currently exist in `phrases`.
 */
export function countKnown(progress: Progress, phrases: readonly Phrase[]): number {
  const validIds = new Set(phrases.map((phrase) => phrase.id));
  let count = 0;

  for (const id of progress.known) {
    if (validIds.has(id)) {
      count += 1;
    }
  }

  return count;
}
