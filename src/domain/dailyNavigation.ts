import { getDailyPhrase } from './dailyPick';
import { diffCalendarDays, isValidDateKey, nextDateKey, previousDateKey } from './date';
import { PHRASE_TYPES, type Phrase, type PhraseRegion, type PhraseType } from './phrase';
import { filterPhrasesByRegions, filterPhrasesByTypes, type DailyPin } from './progress';

export type NavigationDirection = 'prev' | 'next';
export type RelativeDayKind = 'today' | 'yesterday' | 'past';

/**
 * Returns true strictly when `viewedDateKey` is a valid calendar date earlier than `todayKey`.
 * Forward navigation is never permitted into the future.
 */
export function canStepForward(viewedDateKey: string, todayKey: string): boolean {
  if (!isValidDateKey(viewedDateKey)) {
    return false;
  }

  return diffCalendarDays(viewedDateKey, todayKey) > 0;
}

/**
 * Clamps any invalid or future date key to `todayKey`.
 * Valid past or present date keys are returned unchanged.
 */
export function clampDateKeyToPresent(
  candidate: string | null | undefined,
  todayKey: string,
): string {
  if (!candidate || !isValidDateKey(candidate)) {
    return todayKey;
  }

  if (diffCalendarDays(todayKey, candidate) > 0) {
    return todayKey;
  }

  return candidate;
}

/**
 * Steps `viewedDateKey` one day backward (unbounded) or forward (clamped at `todayKey`).
 */
export function stepDailyDate(
  viewedDateKey: string,
  direction: NavigationDirection,
  todayKey: string,
): string {
  const safeViewedKey = clampDateKeyToPresent(viewedDateKey, todayKey);

  switch (direction) {
    case 'prev':
      return previousDateKey(safeViewedKey);
    case 'next':
      return canStepForward(safeViewedKey, todayKey) ? nextDateKey(safeViewedKey) : todayKey;
    default: {
      const exhaustive: never = direction;
      throw new Error(`Unsupported navigation direction: ${String(exhaustive)}`);
    }
  }
}

/**
 * Classifies `viewedDateKey` relative to `todayKey` and returns the non-negative
 * number of calendar days in the past (0 for today, 1 for yesterday, >= 2 for past).
 */
export function describeRelativeDay(
  viewedDateKey: string,
  todayKey: string,
): { readonly kind: RelativeDayKind; readonly daysAgo: number } {
  const safeViewedKey = clampDateKeyToPresent(viewedDateKey, todayKey);
  const daysAgo = diffCalendarDays(safeViewedKey, todayKey);

  if (daysAgo === 0) {
    return { kind: 'today', daysAgo: 0 };
  }
  if (daysAgo === 1) {
    return { kind: 'yesterday', daysAgo: 1 };
  }
  return { kind: 'past', daysAgo };
}

/**
 * Resolves the phrase for `viewedDateKey` within the active `dailyRegions` + `dailyTypes` pool:
 * uses `pinned` strictly when viewing `todayKey`, `pinned` matches `todayKey`, and the pinned
 * phrase belongs to the active pool; otherwise resolves deterministically via `getDailyPhrase`.
 */
export function resolvePhraseForDate(
  phrases: readonly Phrase[],
  viewedDateKey: string,
  todayKey: string,
  pinned: DailyPin | null,
  dailyTypes: readonly PhraseType[] = PHRASE_TYPES,
  dailyRegions: readonly PhraseRegion[] = [],
): Phrase | null {
  const regionPool = filterPhrasesByRegions(phrases, dailyRegions);
  const activePool = filterPhrasesByTypes(regionPool, dailyTypes);
  if (activePool.length === 0) {
    return null;
  }

  const safeViewedKey = clampDateKeyToPresent(viewedDateKey, todayKey);

  if (safeViewedKey === todayKey && pinned?.dateKey === todayKey) {
    const pinnedPhrase = activePool.find((phrase) => phrase.id === pinned.phraseId);
    if (pinnedPhrase) {
      return pinnedPhrase;
    }
  }

  return getDailyPhrase(activePool, safeViewedKey);
}
