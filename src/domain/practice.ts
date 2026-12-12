import { PHRASE_TYPES, type Phrase, type PhraseType } from './phrase';
import { createRng, hashStringToSeed, shuffle } from './random';

export const PRACTICE_COUNT_OPTIONS = [5, 10, 20, 'all'] as const;
export type PracticeCount = (typeof PRACTICE_COUNT_OPTIONS)[number];

export interface PracticeSettings {
  readonly types: readonly PhraseType[];
  readonly count: PracticeCount;
  readonly seed: string;
}

const VALID_PHRASE_TYPES: ReadonlySet<string> = new Set(PHRASE_TYPES);
const INTEGER_PATTERN = /^\d+$/;

function isPhraseType(value: string): value is PhraseType {
  return VALID_PHRASE_TYPES.has(value);
}

function parsePracticeCount(raw: string): PracticeCount | null {
  if (raw === 'all') {
    return 'all';
  }
  if (!INTEGER_PATTERN.test(raw)) {
    return null;
  }

  const numeric = Number(raw);
  for (const option of PRACTICE_COUNT_OPTIONS) {
    if (option === numeric) {
      return option;
    }
  }
  return null;
}

/**
 * Selects a reproducible, shuffled list of phrases matching the practice settings.
 */
export function selectPracticePhrases(
  phrases: readonly Phrase[],
  settings: PracticeSettings,
): Phrase[] {
  if (settings.types.length === 0) {
    return [];
  }

  const allowedTypes = new Set<PhraseType>(settings.types);
  const matching = phrases.filter((phrase) => allowedTypes.has(phrase.type));
  const shuffled = shuffle(matching, createRng(hashStringToSeed(settings.seed)));

  if (settings.count === 'all') {
    return shuffled;
  }

  return shuffled.slice(0, settings.count);
}

/**
 * Parses and validates practice settings from URL search parameters.
 * Returns null if any required parameter is missing or malformed.
 */
export function parsePracticeSettings(searchParams: URLSearchParams): PracticeSettings | null {
  const rawTypes = searchParams.get('types')?.trim();
  const rawCount = searchParams.get('count')?.trim();
  const rawSeed = searchParams.get('seed')?.trim();

  if (!rawTypes || !rawCount || !rawSeed) {
    return null;
  }

  const count = parsePracticeCount(rawCount);
  if (count === null) {
    return null;
  }

  const parsedTypes: PhraseType[] = [];
  const seenTypes = new Set<PhraseType>();

  for (const part of rawTypes.split(',')) {
    const trimmed = part.trim();
    if (!isPhraseType(trimmed)) {
      return null;
    }
    if (!seenTypes.has(trimmed)) {
      seenTypes.add(trimmed);
      parsedTypes.push(trimmed);
    }
  }

  if (parsedTypes.length === 0) {
    return null;
  }

  return {
    types: parsedTypes,
    count,
    seed: rawSeed,
  };
}
