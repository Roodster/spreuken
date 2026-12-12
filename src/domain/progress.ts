import type { Phrase } from './phrase';
import { applyDailyCompletion, type Streak } from './streak';

export type { Streak } from './streak';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface DailyPin {
  readonly dateKey: string;
  readonly phraseId: string;
}

export interface Progress {
  readonly schemaVersion: 1;
  readonly settings: { readonly theme: ThemePreference };
  readonly known: readonly string[];
  readonly favorites: readonly string[];
  readonly seen: Readonly<Record<string, string>>;
  readonly streak: Streak;
  readonly daily: DailyPin | null;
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
 * Creates a fresh, empty Progress document at schema version 1.
 */
export function createEmptyProgress(): Progress {
  return {
    schemaVersion: 1,
    settings: { theme: 'system' },
    known: [],
    favorites: [],
    seen: {},
    streak: { current: 0, longest: 0, lastDay: null },
    daily: null,
  };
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
