import {
  PHRASE_REGIONS,
  PHRASE_TYPES,
  type Phrase,
  type PhraseRegion,
  type PhraseType,
} from '@/domain/phrase';
import { normalizePhraseRegions } from '@/domain/progress';
import { filterPhrases } from '@/domain/search';

export interface BrowseFilters {
  readonly query: string;
  readonly types: readonly PhraseType[];
  readonly regions: readonly PhraseRegion[];
  readonly favoritesOnly: boolean;
}

const VALID_TYPES: ReadonlySet<string> = new Set(PHRASE_TYPES);
const VALID_REGIONS: ReadonlySet<string> = new Set(PHRASE_REGIONS);

function isPhraseType(value: string): value is PhraseType {
  return VALID_TYPES.has(value);
}

function isPhraseRegion(value: string): value is PhraseRegion {
  return VALID_REGIONS.has(value);
}

/**
 * Defensively parses browse filter state from URL query parameters.
 */
export function parseBrowseFilters(searchParams: URLSearchParams): BrowseFilters {
  const query = searchParams.get('q') ?? '';
  const rawTypes = searchParams.get('types') ?? '';
  const types: PhraseType[] = [];
  const seenTypes = new Set<PhraseType>();

  for (const part of rawTypes.split(',')) {
    const trimmed = part.trim();
    if (isPhraseType(trimmed) && !seenTypes.has(trimmed)) {
      seenTypes.add(trimmed);
      types.push(trimmed);
    }
  }

  const rawRegions = searchParams.get('regions') ?? '';
  const parsedRegions: PhraseRegion[] = [];
  for (const part of rawRegions.split(',')) {
    const trimmed = part.trim();
    if (isPhraseRegion(trimmed)) {
      parsedRegions.push(trimmed);
    }
  }
  const regions = normalizePhraseRegions(parsedRegions);

  const favoritesOnly = searchParams.get('fav') === '1';

  return { query, types, regions, favoritesOnly };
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
  const normalizedRegions = normalizePhraseRegions(filters.regions);
  if (normalizedRegions.length > 0) {
    next.set('regions', normalizedRegions.join(','));
  }
  if (filters.favoritesOnly) {
    next.set('fav', '1');
  }

  return next;
}

/**
 * Applies search, type, region, and optional favorites-only filtering while preserving Dutch sort order.
 */
export function applyBrowseFilters(
  phrases: readonly Phrase[],
  filters: BrowseFilters,
  favoriteIds: ReadonlySet<string>,
): Phrase[] {
  const matched = filterPhrases(phrases, {
    query: filters.query,
    types: filters.types,
    regions: filters.regions,
  });

  if (!filters.favoritesOnly) {
    return matched;
  }

  return matched.filter((phrase) => favoriteIds.has(phrase.id));
}
