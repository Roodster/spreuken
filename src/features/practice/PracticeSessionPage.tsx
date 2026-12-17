import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactElement,
} from 'react';
import { clsx } from 'clsx';
import { X } from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import { PhraseCard } from '@/components/FlipCard/PhraseCard';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { IconButton } from '@/components/ui/IconButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { phrases as bundledPhrases } from '@/content/loadPhrases';
import type { Phrase } from '@/domain/phrase';
import { parsePracticeSettings, selectPracticePhrases } from '@/domain/practice';
import { isAllRegions, normalizePhraseRegions } from '@/domain/progress';
import { createRng, hashStringToSeed, shuffle } from '@/domain/random';
import { useProgress } from '@/features/progress/useProgress';
import { useToast } from '@/features/toast/useToast';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { usePointerKind } from '@/hooks/usePointerKind';
import { nl } from '@/i18n/nl';
import { createPracticeSeed } from '@/lib/seed';
import {
  buildSummary,
  createInitialPracticeState,
  isFinished,
  practiceReducer,
} from './practiceReducer';
import { PracticeSummary } from './PracticeSummary';

const retryStateSchema = z.object({
  retryIds: z.array(z.string()).min(1),
});

function isEditableOrDialogTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return Boolean(target.closest('input, textarea, select, dialog, [contenteditable="true"]'));
}

export interface PracticeSessionPageProps {
  readonly phrasesList?: readonly Phrase[];
}

export function PracticeSessionPage({
  phrasesList = bundledPhrases,
}: PracticeSessionPageProps): ReactElement | null {
  useDocumentTitle(nl.practice.title);
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { setKnown, markSeen } = useProgress();
  const { showToast } = useToast();
  const pointerKind = usePointerKind();

  const settings = useMemo(() => parsePracticeSettings(searchParams), [searchParams]);
  const retryIds = useMemo(() => {
    const parsed = retryStateSchema.safeParse(location.state);
    return parsed.success ? parsed.data.retryIds : null;
  }, [location.state]);

  const sessionPhrases = useMemo<readonly Phrase[]>(() => {
    if (!settings) {
      return [];
    }
    if (retryIds) {
      const idSet = new Set(retryIds);
      const matching = phrasesList.filter((phrase) => idSet.has(phrase.id));
      return shuffle(matching, createRng(hashStringToSeed(settings.seed)));
    }
    return selectPracticePhrases(phrasesList, settings);
  }, [phrasesList, settings, retryIds]);

  const sessionKey = `${searchParams.toString()}:${retryIds?.join(',') ?? ''}`;
  const [state, dispatch] = useReducer(practiceReducer, undefined, createInitialPracticeState);
  const [trackedKey, setTrackedKey] = useState(sessionKey);
  const [stopDialogOpen, setStopDialogOpen] = useState(false);
  const cardRegionRef = useRef<HTMLDivElement | null>(null);
  const answeredAtLeastOnceRef = useRef(false);

  if (trackedKey !== sessionKey) {
    setTrackedKey(sessionKey);
    dispatch({ type: 'restart' });
  }

  useEffect(() => {
    if (!settings || sessionPhrases.length === 0) {
      showToast(nl.practice.invalidSession, 'error');
      void navigate('/oefenen', { replace: true });
    }
  }, [settings, sessionPhrases.length, showToast, navigate]);

  const finished = isFinished(state, sessionPhrases.length);
  const currentPhrase = !finished ? (sessionPhrases[state.index] ?? null) : null;

  useEffect(() => {
    if (!answeredAtLeastOnceRef.current || finished) {
      return;
    }
    const flipButton = cardRegionRef.current?.querySelector<HTMLButtonElement>('button');
    flipButton?.focus();
  }, [state.index, finished]);

  const handleAnswer = useCallback(
    (known: boolean): void => {
      if (!currentPhrase || !state.flipped) {
        return;
      }
      answeredAtLeastOnceRef.current = true;
      setKnown(currentPhrase.id, known);
      markSeen(currentPhrase.id);
      dispatch({ type: 'answer', phraseId: currentPhrase.id, known });
    },
    [currentPhrase, state.flipped, setKnown, markSeen],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (
        !state.flipped ||
        stopDialogOpen ||
        finished ||
        isEditableOrDialogTarget(event.target) ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handleAnswer(false);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        handleAnswer(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [state.flipped, stopDialogOpen, finished, handleAnswer]);

  if (!settings || sessionPhrases.length === 0) {
    return null;
  }

  if (finished) {
    const summary = buildSummary(sessionPhrases, state.answers);
    const handleRetryMissed = (): void => {
      const nextParams = new URLSearchParams({
        types: settings.types.join(','),
        count: String(settings.count),
        seed: createPracticeSeed(),
      });
      if (settings.regions && !isAllRegions(settings.regions)) {
        nextParams.set('regions', normalizePhraseRegions(settings.regions).join(','));
      }
      void navigate(`/oefenen/sessie?${nextParams.toString()}`, {
        state: { retryIds: summary.missed.map((phrase) => phrase.id) },
      });
    };
    return <PracticeSummary summary={summary} onRetryMissed={handleRetryMissed} />;
  }

  if (!currentPhrase) {
    return null;
  }

  const answeredCount = Object.keys(state.answers).length;

  const handleStopRequest = (): void => {
    if (answeredCount > 0) {
      setStopDialogOpen(true);
    } else {
      void navigate('/oefenen');
    }
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 tabIndex={-1} className="sr-only">
        {nl.practice.title}
      </h1>

      <div className="flex items-center gap-4">
        <IconButton label={nl.practice.stop} variant="secondary" onClick={handleStopRequest}>
          <X size={18} strokeWidth={1.75} aria-hidden="true" />
        </IconButton>

        <ProgressBar
          value={answeredCount}
          max={sessionPhrases.length}
          label={nl.practice.title}
          valueText={nl.practice.progress(state.index + 1, sessionPhrases.length)}
          className="flex-1"
        />
      </div>

      <div ref={cardRegionRef} className="flex justify-center">
        <div key={currentPhrase.id} className="animate-card-enter flex w-full justify-center">
          <PhraseCard
            phrase={currentPhrase}
            flipped={state.flipped}
            onFlippedChange={(next) => dispatch({ type: 'flip', flipped: next })}
            size="compact"
          />
        </div>
      </div>

      <div
        inert={!state.flipped}
        aria-hidden={!state.flipped || undefined}
        className={clsx(
          'ease-standard flex min-h-24 flex-col gap-3 transition-opacity duration-(--dur-base)',
          state.flipped ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      >
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="secondary"
            size="lg"
            aria-keyshortcuts="ArrowLeft"
            onClick={() => handleAnswer(false)}
          >
            {nl.practice.didNotKnow}
          </Button>
          <Button
            variant="primary"
            size="lg"
            aria-keyshortcuts="ArrowRight"
            onClick={() => handleAnswer(true)}
          >
            {nl.practice.didKnow}
          </Button>
        </div>

        {pointerKind === 'pointer' ? (
          <p className="t-ui-sm text-text-muted text-center">{nl.practice.shortcuts}</p>
        ) : null}
      </div>

      <Dialog
        open={stopDialogOpen}
        onClose={() => setStopDialogOpen(false)}
        title={nl.practice.stopTitle}
      >
        <p className="t-ui text-text-muted">{nl.practice.stopText}</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setStopDialogOpen(false)}>
            {nl.practice.continue}
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setStopDialogOpen(false);
              void navigate('/oefenen');
            }}
          >
            {nl.practice.stop}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

export default PracticeSessionPage;
