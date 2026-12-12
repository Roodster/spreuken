import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { clsx } from 'clsx';
import { useNavigate } from 'react-router';
import { RouteErrorBoundary } from '@/app/RouteErrorBoundary';
import { PhraseCard } from '@/components/FlipCard/PhraseCard';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { TallyStreak } from '@/components/ui/TallyStreak';
import { VisuallyHidden } from '@/components/ui/VisuallyHidden';
import { phrases as bundledPhrases } from '@/content/loadPhrases';
import { getDailyPhrase } from '@/domain/dailyPick';
import type { Phrase } from '@/domain/phrase';
import { applyDailyCompletion, getDisplayStreak } from '@/domain/streak';
import { useToday } from '@/features/clock/useClock';
import { PhraseActions } from '@/features/phrase/PhraseActions';
import { useProgress } from '@/features/progress/useProgress';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { nl } from '@/i18n/nl';

const DATE_FORMATTER = new Intl.DateTimeFormat('nl-NL', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

function formatDutchDateEyebrow(dateKey: string): string {
  const parts = dateKey.split('-').map(Number);
  const year = parts[0] ?? 2026;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  return DATE_FORMATTER.format(new Date(year, month - 1, day));
}

export interface TodayPageProps {
  readonly phrasesList?: readonly Phrase[];
}

export function TodayPage({ phrasesList = bundledPhrases }: TodayPageProps): ReactElement {
  useDocumentTitle(nl.today.title);
  const navigate = useNavigate();
  const todayKey = useToday();
  const { state, reload, markSeen, completeDaily, pinDaily } = useProgress();

  const [sessionState, setSessionState] = useState<{
    readonly dateKey: string;
    readonly flipped: boolean;
    readonly hasFlipped: boolean;
    readonly animateStreak: boolean;
    readonly statusMessage: string;
  }>({
    dateKey: todayKey,
    flipped: false,
    hasFlipped: false,
    animateStreak: false,
    statusMessage: '',
  });

  // Reset card & announce politely when todayKey rolls over while the page stays open
  if (sessionState.dateKey !== todayKey) {
    setSessionState({
      dateKey: todayKey,
      flipped: false,
      hasFlipped: false,
      animateStreak: false,
      statusMessage: nl.today.newPhraseToday,
    });
  }

  const pinnedDateRef = useRef<string | null>(null);

  const phrase = useMemo<Phrase | null>(() => {
    if (phrasesList.length === 0) {
      return null;
    }
    if (state.status === 'ready' && state.progress.daily?.dateKey === todayKey) {
      const pinned = phrasesList.find((p) => p.id === state.progress.daily?.phraseId);
      if (pinned) {
        return pinned;
      }
    }
    return getDailyPhrase(phrasesList, todayKey);
  }, [phrasesList, state, todayKey]);

  useEffect(() => {
    if (state.status !== 'ready' || !phrase) {
      return;
    }
    const alreadyPinned =
      state.progress.daily?.dateKey === todayKey && state.progress.daily.phraseId === phrase.id;

    if (!alreadyPinned && pinnedDateRef.current !== todayKey) {
      pinnedDateRef.current = todayKey;
      pinDaily({ dateKey: todayKey, phraseId: phrase.id });
    }
  }, [state, phrase, todayKey, pinDaily]);

  const dateEyebrow = formatDutchDateEyebrow(todayKey);

  if (state.status === 'loading') {
    return (
      <div className="gap-f5 flex flex-col" aria-busy="true">
        <PageHeader eyebrow={dateEyebrow} title={nl.today.title} />
        <Skeleton className="rounded-arch mx-auto aspect-5/8 w-full max-w-md" />
      </div>
    );
  }

  if (state.status === 'error') {
    return <RouteErrorBoundary onRetry={reload} />;
  }

  if (!phrase) {
    return (
      <div className="gap-f5 flex flex-col">
        <PageHeader eyebrow={dateEyebrow} title={nl.today.title} />
        <EmptyState title={nl.today.emptyTitle} description={nl.today.emptyText} />
      </div>
    );
  }

  const displayStreak = getDisplayStreak(state.progress.streak, todayKey);

  const handleFlippedChange = (nextFlipped: boolean): void => {
    let nextStatus = sessionState.statusMessage;
    let shouldAnimateStreak = sessionState.animateStreak;

    if (nextFlipped && !sessionState.hasFlipped) {
      markSeen(phrase.id);
      if (state.progress.streak.lastDay !== todayKey) {
        const nextStreak = applyDailyCompletion(state.progress.streak, todayKey);
        completeDaily();
        nextStatus = nl.today.streakExtended(nextStreak.current);
        shouldAnimateStreak = true;
      }
    }

    setSessionState((prev) => ({
      ...prev,
      flipped: nextFlipped,
      hasFlipped: prev.hasFlipped || nextFlipped,
      animateStreak: shouldAnimateStreak,
      statusMessage: nextStatus,
    }));
  };

  const actionsBlock = (
    <div className="gap-f4 flex flex-col">
      <div
        inert={!sessionState.hasFlipped}
        aria-hidden={!sessionState.hasFlipped || undefined}
        className={clsx(
          'ease-stone min-h-24 transition-opacity duration-(--dur-fade)',
          sessionState.hasFlipped ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      >
        <PhraseActions phraseId={phrase.id} />
      </div>

      <div className="gap-f2 border-vein pt-f3 flex flex-wrap items-center justify-between border-t">
        <p className="t-ui-sm text-ink-muted">{nl.today.tomorrow}</p>
        <Button
          variant="ghost"
          onClick={() => {
            void navigate('/oefenen');
          }}
        >
          {nl.today.moreTraining}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="gap-f5 lg:gap-x-f6 lg:gap-y-f5 flex flex-col lg:grid lg:grid-cols-[1.618fr_1fr]">
      <div className="gap-f3 lg:gap-f4 flex items-start justify-between lg:col-start-2 lg:row-start-1 lg:flex-col lg:justify-end lg:self-end">
        <PageHeader eyebrow={dateEyebrow} title={nl.today.title} />
        <TallyStreak
          days={displayStreak}
          animateNew={sessionState.animateStreak}
          className="pt-f3 lg:pt-0"
        />
      </div>

      <div className="flex justify-center lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-center">
        <PhraseCard
          key={`${todayKey}-${phrase.id}`}
          phrase={phrase}
          flipped={sessionState.flipped}
          onFlippedChange={handleFlippedChange}
          shape="arch"
          animateEntry
        />
      </div>

      <div className="lg:col-start-2 lg:row-start-2 lg:self-start">{actionsBlock}</div>

      <VisuallyHidden role="status" aria-live="polite" aria-atomic="true">
        {sessionState.statusMessage}
      </VisuallyHidden>
    </div>
  );
}

export default TodayPage;
