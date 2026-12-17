import type { Phrase, PhraseRegion, PhraseType } from './phrase';
import { isAllRegions } from './progress';

const COMBINING_MARKS_PATTERN = /[\u0300-\u036f]/g;
const WHITESPACE_PATTERN = /\s+/g;

export interface PhraseFilter {
  readonly query: string;
  readonly types: readonly PhraseType[];
  readonly regions?: readonly PhraseRegion[];
}

/**
 * Normalizes text for accent- and case-insensitive substring search.
 */
export function normalizeForSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(COMBINING_MARKS_PATTERN, '')
    .toLowerCase()
    .replace(WHITESPACE_PATTERN, ' ')
    .trim();
}

/**
 * Filters phrases by query tokens (matching text + meaning), optional type list, and optional
 * region list, returning matches sorted by normalized text using Dutch collation.
 */
export function filterPhrases(phrases: readonly Phrase[], filter: PhraseFilter): Phrase[] {
  const normalizedQuery = normalizeForSearch(filter.query);
  const tokens = normalizedQuery.length > 0 ? normalizedQuery.split(' ') : [];
  const allowedTypes = filter.types.length > 0 ? new Set<PhraseType>(filter.types) : null;
  const allowedRegions =
    filter.regions && !isAllRegions(filter.regions) ? new Set<PhraseRegion>(filter.regions) : null;

  const matched = phrases
    .map((phrase) => ({
      phrase,
      normalizedText: normalizeForSearch(phrase.text),
      normalizedMeaning: normalizeForSearch(phrase.meaning),
    }))
    .filter(({ phrase, normalizedText, normalizedMeaning }) => {
      if (allowedRegions && !allowedRegions.has(phrase.region)) {
        return false;
      }
      if (allowedTypes && !allowedTypes.has(phrase.type)) {
        return false;
      }
      if (tokens.length === 0) {
        return true;
      }

      const haystack = `${normalizedText} ${normalizedMeaning}`;
      return tokens.every((token) => haystack.includes(token));
    });

  matched.sort((a, b) => a.normalizedText.localeCompare(b.normalizedText, 'nl'));

  return matched.map((entry) => entry.phrase);
}
