import { useEffect, useRef, useState, type ReactElement } from 'react';
import { clsx } from 'clsx';
import { useNavigate } from 'react-router';
import { RouteErrorBoundary } from '@/app/RouteErrorBoundary';
import { PhraseCard } from '@/components/FlipCard/PhraseCard';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { StreakBadge } from '@/components/ui/StreakBadge';
import { VisuallyHidden } from '@/components/ui/VisuallyHidden';
import { phrases as bundledPhrases } from '@/content/loadPhrases';
import { resolvePhraseForDate } from '@/domain/dailyNavigation';
import { PHRASE_TYPES, type Phrase } from '@/domain/phrase';
import { applyDailyCompletion, getDisplayStreak } from '@/domain/streak';
import { useAuth } from '@/features/auth/useAuth';
import { useToday } from '@/features/clock/useClock';
import { PhraseActions } from '@/features/phrase/PhraseActions';
import { useProgress } from '@/features/progress/useProgress';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { nl } from '@/i18n/nl';
import { DailyNavigator } from './DailyNavigator';
import { formatTodayHeader } from './todayDates';
import { useDailyNavigation } from './useDailyNavigation';

interface TodaySessionState {
  readonly viewedDateKey: string;
  readonly lastTodayKey: string;
  readonly flipped: boolean;
  readonly hasFlipped: boolean;
  readonly animateStreak: boolean;
  readonly statusMessage: string;
}

export interface TodayPageProps {
  readonly phrasesList?: readonly Phrase[];
}

export function TodayPage({ phrasesList = bundledPhrases }: TodayPageProps): ReactElement {
  const navigate = useNavigate();
  const todayKey = useToday();
  const { viewedDateKey, isToday, canGoNext, goPrevious, goNext, returnToToday } =
    useDailyNavigation(todayKey);
  const header = formatTodayHeader(viewedDateKey, todayKey);
  useDocumentTitle(header.documentTitle);

  const { state: authState } = useAuth();
  const { state, reload, markSeen, completeDaily, pinDaily } = useProgress();

  const [sessionState, setSessionState] = useState<TodaySessionState>({
    viewedDateKey,
    lastTodayKey: todayKey,
    flipped: false,
    hasFlipped: false,
    animateStreak: false,
    statusMessage: '',
  });

  const rolledOverWhileOnToday =
    todayKey !== sessionState.lastTodayKey &&
    sessionState.viewedDateKey === sessionState.lastTodayKey &&
    viewedDateKey === todayKey;

  if (rolledOverWhileOnToday) {
    setSessionState({
      viewedDateKey,
      lastTodayKey: todayKey,
      flipped: false,
      hasFlipped: false,
      animateStreak: false,
      statusMessage: nl.today.newPhraseToday,
    });
  } else if (viewedDateKey !== sessionState.viewedDateKey) {
    setSessionState({
      viewedDateKey,
      lastTodayKey: todayKey,
      flipped: false,
      hasFlipped: false,
      animateStreak: false,
      statusMessage: nl.today.announceDate(header.announceLabel),
    });
  } else if (todayKey !== sessionState.lastTodayKey) {
    setSessionState((prev) => ({ ...prev, lastTodayKey: todayKey }));
  }

  const pinnedKeyRef = useRef<string | null>(null);
  const pinned = state.status === 'ready' ? state.progress.daily : null;
  const dailyTypes =
    authState.status === 'signed-in' && state.status === 'ready'
      ? state.progress.settings.dailyTypes
      : PHRASE_TYPES;
  const phrase = resolvePhraseForDate(phrasesList, viewedDateKey, todayKey, pinned, dailyTypes);

  useEffect(() => {
    if (state.status !== 'ready' || !isToday || !phrase) {
      return;
    }
    const expectedPinKey = `${todayKey}:${phrase.id}`;
    const alreadyPinned =
      state.progress.daily?.dateKey === todayKey && state.progress.daily.phraseId === phrase.id;

    if (!alreadyPinned && pinnedKeyRef.current !== expectedPinKey) {
      pinnedKeyRef.current = expectedPinKey;
      pinDaily({ dateKey: todayKey, phraseId: phrase.id });
    }
  }, [state, isToday, phrase, todayKey, pinDaily]);

  if (state.status === 'loading') {
    return (
      <div
        className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-10"
        aria-busy="true"
      >
        <div className="lg:col-start-2 lg:row-start-1 lg:self-end">
          <PageHeader eyebrow={header.eyebrow} title={header.title} />
        </div>
        <div className="flex flex-col items-center gap-4 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-center">
          <Skeleton className="rounded-card aspect-4/5 w-full max-w-(--card-max)" />
          <Skeleton className="h-14 w-full max-w-(--card-max) rounded-lg" />
        </div>
      </div>
    );
  }

  if (state.status === 'error') {
    return <RouteErrorBoundary onRetry={reload} />;
  }

  if (!phrase) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow={header.eyebrow} title={header.title} />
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
      if (isToday && state.progress.streak.lastDay !== todayKey) {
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

  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-10">
      <div className="flex items-start justify-between gap-4 lg:col-start-2 lg:row-start-1 lg:flex-col lg:justify-end lg:gap-4 lg:self-end">
        <PageHeader eyebrow={header.eyebrow} title={header.title} />
        <StreakBadge days={displayStreak} animateNew={sessionState.animateStreak} />
      </div>

      <div className="flex flex-col items-center gap-4 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-center">
        <PhraseCard
          key={`${viewedDateKey}-${phrase.id}`}
          phrase={phrase}
          flipped={sessionState.flipped}
          onFlippedChange={handleFlippedChange}
          size="hero"
          animateEntry
        />
        <DailyNavigator
          isToday={isToday}
          canGoNext={canGoNext}
          centerLabel={header.navLabel}
          onPrevious={goPrevious}
          onNext={goNext}
          onReturnToToday={returnToToday}
        />
      </div>

      <div className="lg:col-start-2 lg:row-start-2 lg:self-start">
        <div className="flex flex-col gap-6">
          <div
            inert={!sessionState.hasFlipped}
            aria-hidden={!sessionState.hasFlipped || undefined}
            className={clsx(
              'ease-standard min-h-24 transition-opacity duration-(--dur-base)',
              sessionState.hasFlipped ? 'opacity-100' : 'pointer-events-none opacity-0',
            )}
          >
            <PhraseActions phraseId={phrase.id} />
          </div>

          <div className="border-border flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <p className="t-ui-sm text-text-muted">
              {isToday ? nl.today.tomorrow : nl.today.viewingHistory}
            </p>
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
      </div>

      <VisuallyHidden role="status" aria-live="polite" aria-atomic="true">
        {sessionState.statusMessage}
      </VisuallyHidden>
    </div>
  );
}

export default TodayPage;
