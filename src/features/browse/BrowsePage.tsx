import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Check, Heart } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { RegionBadge } from '@/components/ui/RegionBadge';
import { TextField } from '@/components/ui/TextField';
import { ToggleChip } from '@/components/ui/ToggleChip';
import { TypeBadge } from '@/components/ui/TypeBadge';
import { VisuallyHidden } from '@/components/ui/VisuallyHidden';
import { phrases as bundledPhrases } from '@/content/loadPhrases';
import {
  PHRASE_REGIONS,
  PHRASE_TYPES,
  type Phrase,
  type PhraseRegion,
  type PhraseType,
} from '@/domain/phrase';
import { useProgress } from '@/features/progress/useProgress';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { nl } from '@/i18n/nl';
import { applyBrowseFilters, buildBrowseSearchParams, parseBrowseFilters } from './browseFilters';

const SEARCH_DEBOUNCE_MS = 200;

export interface BrowsePageProps {
  readonly phrasesList?: readonly Phrase[];
}

export function BrowsePage({ phrasesList = bundledPhrases }: BrowsePageProps): ReactElement {
  useDocumentTitle(nl.nav.all);
  const [searchParams, setSearchParams] = useSearchParams();
  const { state } = useProgress();

  const filters = useMemo(() => parseBrowseFilters(searchParams), [searchParams]);
  const [queryInput, setQueryInput] = useState(filters.query);
  const [syncedQuery, setSyncedQuery] = useState(filters.query);

  if (syncedQuery !== filters.query) {
    setSyncedQuery(filters.query);
    setQueryInput(filters.query);
  }

  const debounceTimerRef = useRef<number | null>(null);

  const cancelPendingSearchSync = (): void => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (queryInput.trim() === filters.query.trim()) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      debounceTimerRef.current = null;
      setSearchParams(
        (prev) => {
          const current = parseBrowseFilters(prev);
          return buildBrowseSearchParams({
            ...current,
            query: queryInput,
          });
        },
        { replace: true },
      );
    }, SEARCH_DEBOUNCE_MS);
    debounceTimerRef.current = timer;

    return () => {
      window.clearTimeout(timer);
      if (debounceTimerRef.current === timer) {
        debounceTimerRef.current = null;
      }
    };
  }, [queryInput, filters.query, setSearchParams]);

  const knownSet = useMemo(
    () => new Set<string>(state.status === 'ready' ? state.progress.known : []),
    [state],
  );
  const favoriteSet = useMemo(
    () => new Set<string>(state.status === 'ready' ? state.progress.favorites : []),
    [state],
  );

  const liveFilters = useMemo(() => ({ ...filters, query: queryInput }), [filters, queryInput]);

  const filtered = useMemo(
    () => applyBrowseFilters(phrasesList, liveFilters, favoriteSet),
    [phrasesList, liveFilters, favoriteSet],
  );

  const toggleType = (type: PhraseType): void => {
    cancelPendingSearchSync();
    setSearchParams(
      (prev) => {
        const current = parseBrowseFilters(prev);
        const nextTypes = current.types.includes(type)
          ? current.types.filter((t) => t !== type)
          : [...current.types, type];
        return buildBrowseSearchParams({ ...current, query: queryInput, types: nextTypes });
      },
      { replace: true },
    );
  };

  const toggleRegion = (region: PhraseRegion): void => {
    cancelPendingSearchSync();
    setSearchParams(
      (prev) => {
        const current = parseBrowseFilters(prev);
        const nextRegions = current.regions.includes(region)
          ? current.regions.filter((r) => r !== region)
          : [...current.regions, region];
        return buildBrowseSearchParams({ ...current, query: queryInput, regions: nextRegions });
      },
      { replace: true },
    );
  };

  const toggleFavorites = (): void => {
    cancelPendingSearchSync();
    setSearchParams(
      (prev) => {
        const current = parseBrowseFilters(prev);
        return buildBrowseSearchParams({
          ...current,
          query: queryInput,
          favoritesOnly: !current.favoritesOnly,
        });
      },
      { replace: true },
    );
  };

  const clearFilters = (): void => {
    cancelPendingSearchSync();
    setQueryInput('');
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const queryString = searchParams.toString();
  const preservedSearch = queryString.length > 0 ? `?${queryString}` : '';

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow={nl.browse.total(phrasesList.length)} title={nl.browse.title} />

      <div className="border-border bg-bg/95 sticky top-[env(safe-area-inset-top)] z-(--z-sticky) -mx-2 flex flex-col gap-3 border-b px-2 py-3">
        <TextField
          type="search"
          label={nl.browse.searchLabel}
          labelHidden
          clearLabel={nl.browse.clearSearch}
          placeholder={nl.browse.searchPlaceholder}
          enterKeyHint="search"
          value={queryInput}
          onChange={(event) => setQueryInput(event.target.value)}
          onClear={() => {
            cancelPendingSearchSync();
            setQueryInput('');
            setSearchParams(buildBrowseSearchParams({ ...filters, query: '' }), { replace: true });
          }}
        />

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label={nl.browse.filterGroup} className="flex flex-wrap gap-2">
            {PHRASE_TYPES.map((type) => (
              <ToggleChip
                key={type}
                pressed={filters.types.includes(type)}
                onPressedChange={() => toggleType(type)}
                className="shrink-0"
              >
                {nl.phraseType[type].plural}
              </ToggleChip>
            ))}
            <ToggleChip
              pressed={filters.favoritesOnly}
              onPressedChange={toggleFavorites}
              className="shrink-0"
            >
              <span className="inline-flex items-center gap-1.5">
                <Heart
                  size={15}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className={filters.favoritesOnly ? 'fill-warm text-warm' : undefined}
                />
                <span>{nl.browse.favoritesOnly}</span>
              </span>
            </ToggleChip>
          </div>

          <div
            role="group"
            aria-label={nl.browse.regionFilterGroup}
            className="flex flex-wrap gap-2"
          >
            {PHRASE_REGIONS.map((region) => (
              <ToggleChip
                key={region}
                pressed={filters.regions.includes(region)}
                onPressedChange={() => toggleRegion(region)}
                className="shrink-0"
              >
                {nl.phraseRegion[region].label}
              </ToggleChip>
            ))}
          </div>
        </div>
      </div>

      <p role="status" aria-live="polite" className="t-ui-sm text-text-muted tabular-nums">
        {nl.browse.results(filtered.length)}
      </p>

      {filtered.length === 0 ? (
        <EmptyState
          title={nl.browse.emptyTitle}
          description={nl.browse.emptyText}
          actionLabel={nl.browse.clearFilters}
          onAction={clearFilters}
        />
      ) : (
        <ul className="divide-border border-border bg-surface shadow-elev-sm divide-y overflow-hidden rounded-lg border">
          {filtered.map((phrase) => {
            const isKnownPhrase = knownSet.has(phrase.id);
            const isFavoritePhrase = favoriteSet.has(phrase.id);
            return (
              <li key={phrase.id} className="list-virtual-item">
                <Link
                  to={`/alle/${phrase.id}${preservedSearch}`}
                  className="text-text ease-standard hover:bg-surface-sub/60 focus-visible:bg-surface-sub/60 flex min-h-14 items-center justify-between gap-4 px-4 py-3.5 transition-colors duration-(--dur-fast)"
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                    <span className="t-reading text-text">{phrase.text}</span>
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <TypeBadge type={phrase.type} />
                      <RegionBadge region={phrase.region} />
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {isKnownPhrase ? (
                      <span className="text-success inline-flex items-center">
                        <Check size={18} strokeWidth={1.75} aria-hidden="true" />
                        <VisuallyHidden>{nl.browse.knownBadge}</VisuallyHidden>
                      </span>
                    ) : null}
                    {isFavoritePhrase ? (
                      <span className="text-warm inline-flex items-center">
                        <Heart
                          size={18}
                          strokeWidth={1.75}
                          aria-hidden="true"
                          className="fill-warm"
                        />
                        <VisuallyHidden>{nl.browse.favoriteBadge}</VisuallyHidden>
                      </span>
                    ) : null}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default BrowsePage;
