import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import type { ProgressRepository } from '@/data/ports';
import type { DailyPin, Progress, ThemePreference } from '@/domain/progress';
import { useToday } from '@/features/clock/useClock';
import { createDebouncedSaver, type DebouncedSaver } from '@/lib/debounce';
import { logger } from '@/lib/logger';
import { progressReducer, type ProgressAction } from './progressReducer';
import { ProgressContext } from './useProgress';

const SAVE_DEBOUNCE_MS = 500;

export interface ProgressProviderProps {
  readonly repository: ProgressRepository;
  readonly children: ReactNode;
}

export function ProgressProvider({ repository, children }: ProgressProviderProps): ReactElement {
  const todayKey = useToday();
  const [state, dispatch] = useReducer(progressReducer, { status: 'loading' });
  const stateRef = useRef(state);
  const saverRef = useRef<DebouncedSaver<Progress> | null>(null);
  const loadRequestIdRef = useRef(0);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const saver = createDebouncedSaver<Progress>(async (progressToSave) => {
      dispatch({ type: 'saveStart' });
      try {
        await repository.save(progressToSave);
        dispatch({ type: 'saveSuccess' });
      } catch (error) {
        logger.error('Failed to persist progress', error);
        dispatch({ type: 'saveError' });
      }
    }, SAVE_DEBOUNCE_MS);

    saverRef.current = saver;

    const handlePageHide = (): void => {
      void saver.flush();
    };
    const handleVisibilityChange = (): void => {
      if (document.visibilityState === 'hidden') {
        void saver.flush();
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void saver.flush();
      saverRef.current = null;
    };
  }, [repository]);

  const loadProgress = useCallback((): void => {
    loadRequestIdRef.current += 1;
    const requestId = loadRequestIdRef.current;
    dispatch({ type: 'loadStart' });

    repository
      .load()
      .then((loaded) => {
        if (loadRequestIdRef.current === requestId) {
          dispatch({ type: 'loadSuccess', progress: loaded });
        }
      })
      .catch((error: unknown) => {
        if (loadRequestIdRef.current === requestId) {
          const normalized = error instanceof Error ? error : new Error(String(error));
          logger.error('Failed to load progress', normalized);
          dispatch({ type: 'loadError', error: normalized });
        }
      });
  }, [repository]);

  useEffect(() => {
    loadProgress();
    return () => {
      loadRequestIdRef.current += 1;
    };
  }, [loadProgress]);

  const dispatchAndPersist = useCallback((action: ProgressAction): void => {
    const currentState = stateRef.current;
    const nextState = progressReducer(currentState, action);
    dispatch(action);
    stateRef.current = nextState;

    if (
      currentState.status === 'ready' &&
      nextState.status === 'ready' &&
      nextState.progress !== currentState.progress
    ) {
      saverRef.current?.schedule(nextState.progress);
    }
  }, []);

  const setKnown = useCallback(
    (phraseId: string, known: boolean): void => {
      dispatchAndPersist({ type: 'setKnown', phraseId, known });
    },
    [dispatchAndPersist],
  );

  const toggleFavorite = useCallback(
    (phraseId: string): void => {
      dispatchAndPersist({ type: 'toggleFavorite', phraseId });
    },
    [dispatchAndPersist],
  );

  const markSeen = useCallback(
    (phraseId: string): void => {
      dispatchAndPersist({ type: 'markSeen', phraseId, dateKey: todayKey });
    },
    [dispatchAndPersist, todayKey],
  );

  const completeDaily = useCallback((): void => {
    dispatchAndPersist({ type: 'completeDaily', dateKey: todayKey });
  }, [dispatchAndPersist, todayKey]);

  const setTheme = useCallback(
    (theme: ThemePreference): void => {
      dispatchAndPersist({ type: 'setTheme', theme });
    },
    [dispatchAndPersist],
  );

  const pinDaily = useCallback(
    (pin: DailyPin): void => {
      dispatchAndPersist({ type: 'pinDaily', pin });
    },
    [dispatchAndPersist],
  );

  const resetProgress = useCallback((): void => {
    dispatchAndPersist({ type: 'resetProgress' });
  }, [dispatchAndPersist]);

  return (
    <ProgressContext.Provider
      value={{
        state,
        reload: loadProgress,
        setKnown,
        toggleFavorite,
        markSeen,
        completeDaily,
        setTheme,
        pinDaily,
        resetProgress,
      }}
    >
      {children}
    </ProgressContext.Provider>
  );
}
