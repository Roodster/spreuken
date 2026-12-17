import {
  useCallback,
  useLayoutEffect,
  useReducer,
  useRef,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import type { ProgressRepository, SyncStatus } from '@/data/ports';
import type { SyncedProgressRepository } from '@/data/synced/SyncedProgressRepository';
import type { PhraseRegion, PhraseType } from '@/domain/phrase';
import type { PracticeCount } from '@/domain/practice';
import type { DailyPin, ThemePreference } from '@/domain/progress';
import { useAuth } from '@/features/auth/useAuth';
import { useClock, useToday } from '@/features/clock/useClock';
import { progressReducer, type ProgressAction } from './progressReducer';
import { ProgressContext } from './useProgress';
import { useProgressSync, type ProgressSyncController } from './useProgressSync';

export interface ProgressProviderProps {
  readonly repository: ProgressRepository;
  readonly syncedRepository?: SyncedProgressRepository | null;
  readonly onSyncToast?: (message: string) => void;
  readonly syncControllerRef?: RefObject<ProgressSyncController | null>;
  readonly children: ReactNode;
}

export function ProgressProvider({
  repository,
  syncedRepository = null,
  onSyncToast,
  syncControllerRef,
  children,
}: ProgressProviderProps): ReactElement {
  const clock = useClock();
  const todayKey = useToday();
  const { state: authState } = useAuth();
  const [state, dispatch] = useReducer(progressReducer, { status: 'loading' });
  const stateRef = useRef(state);

  useLayoutEffect(() => {
    stateRef.current = state;
  }, [state]);

  const { reload, syncNow, schedulePersist } = useProgressSync({
    repository,
    syncedRepository,
    authState,
    clock,
    stateRef,
    dispatch,
    onSyncToast,
    syncControllerRef,
  });

  const dispatchAndPersist = useCallback(
    (action: ProgressAction): void => {
      const currentState = stateRef.current;
      const nextState = progressReducer(currentState, action);
      dispatch(action);
      stateRef.current = nextState;

      if (
        currentState.status === 'ready' &&
        nextState.status === 'ready' &&
        nextState.progress !== currentState.progress
      ) {
        schedulePersist(nextState.progress);
      }
    },
    [schedulePersist],
  );

  const nowIso = useCallback((): string => clock().toISOString(), [clock]);

  const setKnown = useCallback(
    (phraseId: string, known: boolean): void => {
      dispatchAndPersist({ type: 'setKnown', phraseId, known, updatedAt: nowIso() });
    },
    [dispatchAndPersist, nowIso],
  );

  const toggleFavorite = useCallback(
    (phraseId: string): void => {
      dispatchAndPersist({ type: 'toggleFavorite', phraseId, updatedAt: nowIso() });
    },
    [dispatchAndPersist, nowIso],
  );

  const markSeen = useCallback(
    (phraseId: string): void => {
      dispatchAndPersist({ type: 'markSeen', phraseId, dateKey: todayKey, updatedAt: nowIso() });
    },
    [dispatchAndPersist, nowIso, todayKey],
  );

  const completeDaily = useCallback((): void => {
    dispatchAndPersist({ type: 'completeDaily', dateKey: todayKey, updatedAt: nowIso() });
  }, [dispatchAndPersist, nowIso, todayKey]);

  const setTheme = useCallback(
    (theme: ThemePreference): void => {
      dispatchAndPersist({ type: 'setTheme', theme, updatedAt: nowIso() });
    },
    [dispatchAndPersist, nowIso],
  );

  const setPracticeCount = useCallback(
    (count: PracticeCount): void => {
      dispatchAndPersist({ type: 'setPracticeCount', count, updatedAt: nowIso() });
    },
    [dispatchAndPersist, nowIso],
  );

  const setDailyTypes = useCallback(
    (types: readonly PhraseType[]): void => {
      dispatchAndPersist({ type: 'setDailyTypes', types, updatedAt: nowIso() });
    },
    [dispatchAndPersist, nowIso],
  );

  const setDailyRegions = useCallback(
    (regions: readonly PhraseRegion[]): void => {
      dispatchAndPersist({ type: 'setDailyRegions', regions, updatedAt: nowIso() });
    },
    [dispatchAndPersist, nowIso],
  );

  const pinDaily = useCallback(
    (pin: DailyPin): void => {
      dispatchAndPersist({ type: 'pinDaily', pin, updatedAt: nowIso() });
    },
    [dispatchAndPersist, nowIso],
  );

  const resetProgress = useCallback((): void => {
    dispatchAndPersist({ type: 'resetProgress', updatedAt: nowIso() });
  }, [dispatchAndPersist, nowIso]);

  const syncStatus: SyncStatus = state.status === 'ready' ? state.syncStatus : 'local';

  return (
    <ProgressContext.Provider
      value={{
        state,
        syncStatus,
        reload,
        syncNow,
        setKnown,
        toggleFavorite,
        markSeen,
        completeDaily,
        setTheme,
        setPracticeCount,
        setDailyTypes,
        setDailyRegions,
        pinDaily,
        resetProgress,
      }}
    >
      {children}
    </ProgressContext.Provider>
  );
}
