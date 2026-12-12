import { PHRASE_TYPES, type Phrase, type PhraseType } from '@/domain/phrase';
import { filterPhrases } from '@/domain/search';

export interface BrowseFilters {
  readonly query: string;
  readonly types: readonly PhraseType[];
  readonly favoritesOnly: boolean;
}

const VALID_TYPES: ReadonlySet<string> = new Set(PHRASE_TYPES);

function isPhraseType(value: string): value is PhraseType {
  return VALID_TYPES.has(value);
}

/**
 * Defensively parses browse filter state from URL query parameters.
 */
export function parseBrowseFilters(searchParams: URLSearchParams): BrowseFilters {
  const query = searchParams.get('q') ?? '';
  const rawTypes = searchParams.get('types') ?? '';
  const types: PhraseType[] = [];
  const seen = new Set<PhraseType>();

  for (const part of rawTypes.split(',')) {
    const trimmed = part.trim();
    if (isPhraseType(trimmed) && !seen.has(trimmed)) {
      seen.add(trimmed);
      types.push(trimmed);
    }
  }

  const favoritesOnly = searchParams.get('fav') === '1';

  return { query, types, favoritesOnly };
}

/**
 * Serializes browse filter state back to a clean URLSearchParams instance.
 */
export function buildBrowseSearchParams(filters: BrowseFilters): URLSearchParams {
  const next = new URLSearchParams();
  const trimmedQuery = filters.query.trim();

  if (trimmedQuery.length > 0) {
    next.set('q', trimmedQuery);
  }
  if (filters.types.length > 0) {
    next.set('types', filters.types.join(','));
  }
  if (filters.favoritesOnly) {
    next.set('fav', '1');
  }

  return next;
}

/**
 * Applies search, type, and optional favorites-only filtering while preserving Dutch sort order.
 */
export function applyBrowseFilters(
  phrases: readonly Phrase[],
  filters: BrowseFilters,
  favoriteIds: ReadonlySet<string>,
): Phrase[] {
  const matched = filterPhrases(phrases, {
    query: filters.query,
    types: filters.types,
  });

  if (!filters.favoritesOnly) {
    return matched;
  }

  return matched.filter((phrase) => favoriteIds.has(phrase.id));
}
