import { dateKeyToDayNumber } from './date';
import type { Phrase } from './phrase';
import { createRng, hashStringToSeed, shuffle } from './random';

export const DAILY_SEED = 'spreuken-daily-v1';

function compareById(a: Phrase, b: Phrase): number {
  if (a.id < b.id) {
    return -1;
  }
  if (a.id > b.id) {
    return 1;
  }
  return 0;
}

function positiveModulo(dividend: number, divisor: number): number {
  return ((dividend % divisor) + divisor) % divisor;
}

/**
 * Deterministically picks the daily phrase for a given YYYY-MM-DD date key.
 *
 * Note: Adding or removing phrases changes the shuffled cycle for future dates.
 * Progress therefore stores a pinned daily pick (`DailyPin`) so a user's card
 * for the current day stays stable across content updates (see R04).
 */
export function getDailyPhrase(phrases: readonly Phrase[], dateKey: string): Phrase | null {
  if (phrases.length === 0) {
    return null;
  }

  const sorted = [...phrases].sort(compareById);
  const shuffled = shuffle(sorted, createRng(hashStringToSeed(DAILY_SEED)));
  const dayNumber = dateKeyToDayNumber(dateKey);
  const index = positiveModulo(dayNumber, shuffled.length);

  return shuffled[index] ?? null;
}
