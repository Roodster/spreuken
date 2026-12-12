import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { PhraseCard } from '@/components/FlipCard/PhraseCard';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { phrases as bundledPhrases } from '@/content/loadPhrases';
import type { Phrase } from '@/domain/phrase';
import { PhraseActions } from '@/features/phrase/PhraseActions';
import { useProgress } from '@/features/progress/useProgress';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { nl } from '@/i18n/nl';
import { applyBrowseFilters, parseBrowseFilters } from './browseFilters';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return Boolean(target.closest('input, textarea, select, dialog, [contenteditable="true"]'));
}

export interface PhraseDetailPageProps {
  readonly phrasesList?: readonly Phrase[];
}

export function PhraseDetailPage({
  phrasesList = bundledPhrases,
}: PhraseDetailPageProps): ReactElement {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { state, markSeen } = useProgress();

  const filters = useMemo(() => parseBrowseFilters(searchParams), [searchParams]);
  const favoriteSet = useMemo(
    () => new Set<string>(state.status === 'ready' ? state.progress.favorites : []),
    [state],
  );
  const filteredList = useMemo(
    () => applyBrowseFilters(phrasesList, filters, favoriteSet),
    [phrasesList, filters, favoriteSet],
  );

  const phrase = useMemo(
    () => phrasesList.find((item) => item.id === id) ?? null,
    [phrasesList, id],
  );

  const currentIndex = phrase ? filteredList.findIndex((item) => item.id === phrase.id) : -1;
  const previousPhrase = currentIndex > 0 ? (filteredList[currentIndex - 1] ?? null) : null;
  const nextPhrase =
    currentIndex >= 0 && currentIndex < filteredList.length - 1
      ? (filteredList[currentIndex + 1] ?? null)
      : null;

  const queryString = searchParams.toString();
  const preservedSearch = queryString.length > 0 ? `?${queryString}` : '';
  const backPath = `/alle${preservedSearch}`;

  useDocumentTitle(phrase ? phrase.text : nl.browse.notFoundTitle);

  const [cardState, setCardState] = useState<{
    readonly phraseId: string;
    readonly flipped: boolean;
    readonly hasSeen: boolean;
  }>({
    phraseId: id ?? '',
    flipped: false,
    hasSeen: false,
  });

  if (cardState.phraseId !== (id ?? '')) {
    setCardState({
      phraseId: id ?? '',
      flipped: false,
      hasSeen: false,
    });
  }

  const goToPhrase = useCallback(
    (target: Phrase | null): void => {
      if (!target) {
        return;
      }
      void navigate(`/alle/${target.id}${preservedSearch}`);
    },
    [navigate, preservedSearch],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (isEditableTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (event.key === 'ArrowLeft' && previousPhrase) {
        event.preventDefault();
        goToPhrase(previousPhrase);
      } else if (event.key === 'ArrowRight' && nextPhrase) {
        event.preventDefault();
        goToPhrase(nextPhrase);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [previousPhrase, nextPhrase, goToPhrase]);

  if (!phrase) {
    return (
      <div className="gap-f4 flex flex-col">
        <h1 tabIndex={-1} className="sr-only">
          {nl.browse.notFoundTitle}
        </h1>
        <EmptyState
          title={nl.browse.notFoundTitle}
          actionLabel={nl.browse.back}
          onAction={() => {
            void navigate(backPath);
          }}
        />
      </div>
    );
  }

  const handleFlippedChange = (nextFlipped: boolean): void => {
    if (nextFlipped && !cardState.hasSeen) {
      markSeen(phrase.id);
    }
    setCardState((prev) => ({
      ...prev,
      flipped: nextFlipped,
      hasSeen: prev.hasSeen || nextFlipped,
    }));
  };

  return (
    <div className="gap-f5 mx-auto flex max-w-2xl flex-col">
      <div className="gap-f3 flex items-center justify-between">
        <Link
          to={backPath}
          className="t-ui gap-f1 rounded-stone px-f2 text-lapis inline-flex min-h-11 items-center hover:underline"
        >
          <ChevronLeft size={20} strokeWidth={1.5} aria-hidden="true" />
          <span>{nl.browse.back}</span>
        </Link>
        <h1 tabIndex={-1} className="sr-only">
          {phrase.text}
        </h1>
      </div>

      <div className="flex justify-center">
        <PhraseCard
          key={phrase.id}
          phrase={phrase}
          flipped={cardState.flipped}
          onFlippedChange={handleFlippedChange}
          shape="block"
        />
      </div>

      <PhraseActions phraseId={phrase.id} />

      <div className="gap-f3 border-vein pt-f4 flex items-center justify-between border-t">
        <Button
          variant="secondary"
          disabled={!previousPhrase}
          aria-keyshortcuts="ArrowLeft"
          iconStart={<ChevronLeft size={20} strokeWidth={1.5} aria-hidden="true" />}
          onClick={() => goToPhrase(previousPhrase)}
        >
          {nl.browse.previous}
        </Button>

        <Button
          variant="secondary"
          disabled={!nextPhrase}
          aria-keyshortcuts="ArrowRight"
          iconEnd={<ChevronRight size={20} strokeWidth={1.5} aria-hidden="true" />}
          onClick={() => goToPhrase(nextPhrase)}
        >
          {nl.browse.next}
        </Button>
      </div>
    </div>
  );
}

export default PhraseDetailPage;
