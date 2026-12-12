import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { Check, Heart } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { Keystone } from '@/components/ui/Keystone';
import { TextField } from '@/components/ui/TextField';
import { ToggleChip } from '@/components/ui/ToggleChip';
import { VisuallyHidden } from '@/components/ui/VisuallyHidden';
import { phrases as bundledPhrases } from '@/content/loadPhrases';
import { PHRASE_TYPES, type Phrase, type PhraseType } from '@/domain/phrase';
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

  useEffect(() => {
    if (queryInput.trim() === filters.query.trim()) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      const next = buildBrowseSearchParams({
        ...filters,
        query: queryInput,
      });
      setSearchParams(next, { replace: true });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [queryInput, filters, setSearchParams]);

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
    const nextTypes = filters.types.includes(type)
      ? filters.types.filter((t) => t !== type)
      : [...filters.types, type];
    setSearchParams(buildBrowseSearchParams({ ...filters, query: queryInput, types: nextTypes }), {
      replace: true,
    });
  };

  const toggleFavorites = (): void => {
    setSearchParams(
      buildBrowseSearchParams({
        ...filters,
        query: queryInput,
        favoritesOnly: !filters.favoritesOnly,
      }),
      { replace: true },
    );
  };

  const clearFilters = (): void => {
    setQueryInput('');
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const queryString = searchParams.toString();
  const preservedSearch = queryString.length > 0 ? `?${queryString}` : '';

  return (
    <div className="gap-f4 flex flex-col">
      <PageHeader eyebrow={nl.browse.total(phrasesList.length)} title={nl.browse.title} />

      <div className="-mx-f2 gap-f3 border-vein bg-marble/95 px-f2 py-f3 sticky top-[env(safe-area-inset-top)] z-(--z-sticky) flex flex-col border-b">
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
            setQueryInput('');
            setSearchParams(buildBrowseSearchParams({ ...filters, query: '' }), { replace: true });
          }}
        />

        <div
          role="group"
          aria-label={nl.browse.filterGroup}
          className="gap-f2 pb-f1 flex overflow-x-auto"
        >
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
            <span className="gap-f1 inline-flex items-center">
              <Heart
                size={16}
                strokeWidth={1.5}
                aria-hidden="true"
                className={filters.favoritesOnly ? 'fill-sanguine text-sanguine' : undefined}
              />
              <span>{nl.browse.favoritesOnly}</span>
            </span>
          </ToggleChip>
        </div>
      </div>

      <p role="status" aria-live="polite" className="t-ui-sm text-ink-muted">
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
        <ul className="gap-f3 flex flex-col">
          {filtered.map((phrase) => {
            const isKnownPhrase = knownSet.has(phrase.id);
            const isFavoritePhrase = favoriteSet.has(phrase.id);
            return (
              <li key={phrase.id} className="list-virtual-item">
                <Link
                  to={`/alle/${phrase.id}${preservedSearch}`}
                  className="relief-sm press gap-f3 rounded-stone bg-marble-raised px-f4 py-f3 text-ink ease-stone hover:shadow-relief-md focus-visible:shadow-relief-md flex min-h-16 items-center justify-between transition-shadow duration-(--dur-press)"
                >
                  <div className="gap-f1 flex min-w-0 flex-1 flex-col">
                    <span className="t-reading text-ink">{phrase.text}</span>
                    <div>
                      <Keystone type={phrase.type} />
                    </div>
                  </div>

                  <div className="gap-f2 flex shrink-0 items-center">
                    {isKnownPhrase ? (
                      <span className="text-verdigris inline-flex items-center">
                        <Check size={20} strokeWidth={1.5} aria-hidden="true" />
                        <VisuallyHidden>{nl.browse.knownBadge}</VisuallyHidden>
                      </span>
                    ) : null}
                    {isFavoritePhrase ? (
                      <span className="text-sanguine inline-flex items-center">
                        <Heart
                          size={20}
                          strokeWidth={1.5}
                          aria-hidden="true"
                          className="fill-sanguine"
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
