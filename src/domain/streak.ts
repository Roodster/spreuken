import { previousDateKey } from './date';

export interface Streak {
  readonly current: number;
  readonly longest: number;
  readonly lastDay: string | null;
}

/**
 * Advances a streak when the daily card is completed on `todayKey`.
 * Returns the same reference if `todayKey` was already completed.
 */
export function applyDailyCompletion(streak: Streak, todayKey: string): Streak {
  if (streak.lastDay === todayKey) {
    return streak;
  }

  const nextCurrent = streak.lastDay === previousDateKey(todayKey) ? streak.current + 1 : 1;
  const nextLongest = Math.max(streak.longest, nextCurrent);

  return {
    current: nextCurrent,
    longest: nextLongest,
    lastDay: todayKey,
  };
}

/**
 * Returns the streak value to display on `todayKey` (0 if the streak has lapsed).
 */
export function getDisplayStreak(streak: Streak, todayKey: string): number {
  if (streak.lastDay === todayKey || streak.lastDay === previousDateKey(todayKey)) {
    return streak.current;
  }

  return 0;
}
