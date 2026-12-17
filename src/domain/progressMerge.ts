import { PHRASE_TYPES } from './phrase';
import {
  DEFAULT_PRACTICE_COUNT,
  isAllRegions,
  type DailyPin,
  type Progress,
  type ProgressSettings,
  type Streak,
} from './progress';

function compareLex(a: string, b: string): number {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

function mergeSortedUnique(a: readonly string[], b: readonly string[]): readonly string[] {
  return [...new Set([...a, ...b])].sort(compareLex);
}

function mergeSeen(
  local: Readonly<Record<string, string>>,
  remote: Readonly<Record<string, string>>,
): Readonly<Record<string, string>> {
  const merged: Record<string, string> = { ...remote };
  for (const [phraseId, localDate] of Object.entries(local)) {
    const remoteDate = merged[phraseId];
    if (remoteDate === undefined || localDate > remoteDate) {
      merged[phraseId] = localDate;
    }
  }
  return merged;
}

function mergeStreak(local: Streak, remote: Streak): Streak {
  let current: number;
  let lastDay: string | null;

  if (local.lastDay === remote.lastDay) {
    lastDay = local.lastDay;
    current = Math.max(local.current, remote.current);
  } else if (local.lastDay === null) {
    lastDay = remote.lastDay;
    current = remote.current;
  } else if (remote.lastDay === null) {
    lastDay = local.lastDay;
    current = local.current;
  } else if (local.lastDay > remote.lastDay) {
    lastDay = local.lastDay;
    current = local.current;
  } else {
    lastDay = remote.lastDay;
    current = remote.current;
  }

  const longest = Math.max(local.longest, remote.longest, current);
  return { current, longest, lastDay };
}

function mergeDaily(local: DailyPin | null, remote: DailyPin | null): DailyPin | null {
  if (local === null) {
    return remote ? { ...remote } : null;
  }
  if (remote === null) {
    return { ...local };
  }
  if (local.dateKey > remote.dateKey) {
    return { ...local };
  }
  return { ...remote };
}

function mergeSettings(local: Progress, remote: Progress): ProgressSettings {
  if (local.updatedAt !== null && remote.updatedAt !== null) {
    const localTime = Date.parse(local.updatedAt);
    const remoteTime = Date.parse(remote.updatedAt);
    if (!Number.isNaN(localTime) && !Number.isNaN(remoteTime) && localTime > remoteTime) {
      return {
        ...local.settings,
        dailyTypes: [...local.settings.dailyTypes],
        dailyRegions: [...local.settings.dailyRegions],
      };
    }
  }
  return {
    ...remote.settings,
    dailyTypes: [...remote.settings.dailyTypes],
    dailyRegions: [...remote.settings.dailyRegions],
  };
}

/**
 * Returns true if the progress document contains any learned phrases, favourites, seen history,
 * or streak activity.
 */
export function hasAnyLearningProgress(progress: Progress): boolean {
  return (
    progress.known.length > 0 ||
    progress.favorites.length > 0 ||
    Object.keys(progress.seen).length > 0 ||
    progress.streak.longest > 0 ||
    progress.streak.current > 0 ||
    progress.streak.lastDay !== null
  );
}

/**
 * Returns true if the progress document has non-default user settings.
 */
export function hasCustomSettings(progress: Progress): boolean {
  return (
    progress.settings.theme !== 'system' ||
    progress.settings.practiceCount !== DEFAULT_PRACTICE_COUNT ||
    progress.settings.dailyTypes.length < PHRASE_TYPES.length ||
    !isAllRegions(progress.settings.dailyRegions)
  );
}

/**
 * Returns true if the progress document has neither learning progress nor custom settings.
 */
export function isProgressEffectivelyEmpty(progress: Progress): boolean {
  return !hasAnyLearningProgress(progress) && !hasCustomSettings(progress);
}

/**
 * Deterministically merges local and remote progress documents.
 * Union-merges learning data (known, favorites, seen) and keeps the latest streak, daily pin,
 * and settings (preferring remote on ties or missing timestamps).
 */
export function mergeProgress(local: Progress, remote: Progress, mergedAt: string): Progress {
  return {
    schemaVersion: 2,
    settings: mergeSettings(local, remote),
    known: mergeSortedUnique(local.known, remote.known),
    favorites: mergeSortedUnique(local.favorites, remote.favorites),
    seen: mergeSeen(local.seen, remote.seen),
    streak: mergeStreak(local.streak, remote.streak),
    daily: mergeDaily(local.daily, remote.daily),
    updatedAt: mergedAt,
  };
}
