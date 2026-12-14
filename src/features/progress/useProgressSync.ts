import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type Dispatch,
  type RefObject,
} from 'react';
import { CloudSyncError, type ProgressRepository, type SyncStatus } from '@/data/ports';
import type { SyncedProgressRepository } from '@/data/synced/SyncedProgressRepository';
import type { Clock } from '@/domain/date';
import type { Progress } from '@/domain/progress';
import type { AuthState } from '@/features/auth/useAuth';
import { nl } from '@/i18n/nl';
import { createDebouncedSaver, type DebouncedSaver } from '@/lib/debounce';
import { logger } from '@/lib/logger';
import type { ProgressAction, ProgressState } from './progressReducer';

export const LOCAL_SAVE_DEBOUNCE_MS = 500;
export const CLOUD_SAVE_DEBOUNCE_MS = 1500;
export const STALE_REFRESH_INTERVAL_MS = 60_000;

interface CloudSavePayload {
  readonly uid: string;
  readonly progress: Progress;
}

export interface ProgressSyncController {
  flushPendingWrites(): Promise<void>;
  cancelPendingWrites(): void;
}

export interface UseProgressSyncOptions {
  readonly repository: ProgressRepository;
  readonly syncedRepository: SyncedProgressRepository | null;
  readonly authState: AuthState;
  readonly clock: Clock;
  readonly stateRef: RefObject<ProgressState>;
  readonly dispatch: Dispatch<ProgressAction>;
  readonly onSyncToast?: (message: string) => void;
  readonly syncControllerRef?: RefObject<ProgressSyncController | null>;
}

export interface UseProgressSyncResult {
  readonly reload: () => void;
  readonly syncNow: () => Promise<void>;
  readonly schedulePersist: (nextProgress: Progress) => void;
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function toCloudFailureStatus(error: unknown): SyncStatus {
  if (error instanceof CloudSyncError && error.reason === 'offline') {
    return 'offline';
  }
  return isBrowserOffline() ? 'offline' : 'error';
}

/**
 * Manages local-first persistence, debounced cloud sync, auth transition hydration/cleanup,
 * online retry, and throttled tab-visibility remote refresh.
 */
export function useProgressSync({
  repository,
  syncedRepository,
  authState,
  clock,
  stateRef,
  dispatch,
  onSyncToast,
  syncControllerRef,
}: UseProgressSyncOptions): UseProgressSyncResult {
  const localSaverRef = useRef<DebouncedSaver<Progress> | null>(null);
  const cloudSaverRef = useRef<DebouncedSaver<CloudSavePayload> | null>(null);
  const loadRequestIdRef = useRef(0);
  const hydrationCounterRef = useRef(0);
  const lastSyncAtRef = useRef(0);
  const prevSignedInUidRef = useRef<string | null>(null);

  const signedInUid = authState.status === 'signed-in' ? authState.user.uid : null;
  const activeUidRef = useRef<string | null>(signedInUid);

  useLayoutEffect(() => {
    activeUidRef.current = signedInUid;
  }, [signedInUid]);

  const nextHydrationVersion = useCallback((): number => {
    hydrationCounterRef.current += 1;
    return hydrationCounterRef.current;
  }, []);

  const persistCloudNow = useCallback(
    async (uid: string, progress: Progress): Promise<void> => {
      if (!syncedRepository || activeUidRef.current !== uid) {
        return;
      }

      dispatch({ type: 'syncStatusChange', syncStatus: 'syncing' });
      try {
        await syncedRepository.save(uid, progress);
        if (activeUidRef.current !== uid) {
          return;
        }
        lastSyncAtRef.current = clock().getTime();
        dispatch({ type: 'saveSuccess' });
        dispatch({ type: 'syncStatusChange', syncStatus: 'synced' });
      } catch (error: unknown) {
        if (activeUidRef.current !== uid) {
          return;
        }
        const status = toCloudFailureStatus(error);
        if (status === 'error') {
          logger.error('Failed to sync progress to cloud', error);
        }
        dispatch({ type: 'syncStatusChange', syncStatus: status });
      }
    },
    [clock, dispatch, syncedRepository],
  );

  useEffect(() => {
    const localSaver = createDebouncedSaver<Progress>(async (progressToSave) => {
      dispatch({ type: 'saveStart' });
      try {
        await repository.save(progressToSave);
        dispatch({ type: 'saveSuccess' });
      } catch (error) {
        logger.error('Failed to persist progress', error);
        dispatch({ type: 'saveError' });
      }
    }, LOCAL_SAVE_DEBOUNCE_MS);

    const cloudSaver = createDebouncedSaver<CloudSavePayload>(async ({ uid, progress }) => {
      await persistCloudNow(uid, progress);
    }, CLOUD_SAVE_DEBOUNCE_MS);

    localSaverRef.current = localSaver;
    cloudSaverRef.current = cloudSaver;

    if (syncControllerRef) {
      syncControllerRef.current = {
        flushPendingWrites: async (): Promise<void> => {
          await cloudSaver.flush();
          await localSaver.flush();
        },
        cancelPendingWrites: (): void => {
          cloudSaver.cancel();
          localSaver.cancel();
        },
      };
    }

    const flushActive = (): void => {
      if (activeUidRef.current !== null && syncedRepository) {
        void cloudSaver.flush();
      } else {
        void localSaver.flush();
      }
    };

    const handlePageHide = (): void => {
      flushActive();
    };

    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      if (activeUidRef.current !== null && syncedRepository) {
        void cloudSaver.flush();
      } else {
        void localSaver.flush();
      }
      localSaverRef.current = null;
      cloudSaverRef.current = null;
      if (syncControllerRef) {
        syncControllerRef.current = null;
      }
    };
  }, [dispatch, persistCloudNow, repository, syncControllerRef, syncedRepository]);

  const loadLocalGuest = useCallback((): void => {
    loadRequestIdRef.current += 1;
    const requestId = loadRequestIdRef.current;
    dispatch({ type: 'loadStart' });

    repository
      .load()
      .then((loaded) => {
        if (loadRequestIdRef.current === requestId) {
          dispatch({
            type: 'loadSuccess',
            progress: loaded,
            syncStatus: 'local',
            hydrationVersion: nextHydrationVersion(),
          });
        }
      })
      .catch((error: unknown) => {
        if (loadRequestIdRef.current === requestId) {
          const normalized = error instanceof Error ? error : new Error(String(error));
          logger.error('Failed to load progress', normalized);
          dispatch({ type: 'loadError', error: normalized });
        }
      });
  }, [dispatch, nextHydrationVersion, repository]);

  const hydrateSignedInUser = useCallback(
    (uid: string): void => {
      if (!syncedRepository) {
        loadLocalGuest();
        return;
      }

      loadRequestIdRef.current += 1;
      const requestId = loadRequestIdRef.current;

      if (stateRef.current.status === 'ready') {
        dispatch({ type: 'syncStatusChange', syncStatus: 'syncing' });
      } else {
        dispatch({ type: 'loadStart' });
      }

      void (async (): Promise<void> => {
        // Ensure any very recent guest edit is written to guest storage before reconciling.
        await localSaverRef.current?.flush();
        localSaverRef.current?.cancel();

        try {
          const result = await syncedRepository.hydrateOnSignIn(uid, clock().toISOString());
          if (loadRequestIdRef.current !== requestId) {
            return;
          }

          lastSyncAtRef.current = clock().getTime();
          const syncStatus: SyncStatus =
            result.outcome === 'offline-fallback'
              ? isBrowserOffline()
                ? 'offline'
                : 'error'
              : 'synced';

          dispatch({
            type: 'replaceProgress',
            progress: result.progress,
            syncStatus,
            hydrationVersion: nextHydrationVersion(),
          });

          if (result.didUploadLocalData && onSyncToast) {
            if (result.outcome === 'uploaded-local') {
              onSyncToast(nl.sync.uploadedLocalToast);
            } else if (result.outcome === 'merged') {
              onSyncToast(nl.sync.mergedToast);
            }
          }
        } catch (error: unknown) {
          if (loadRequestIdRef.current === requestId) {
            const normalized = error instanceof Error ? error : new Error(String(error));
            logger.error('Failed to hydrate signed-in progress', normalized);
            if (stateRef.current.status === 'ready') {
              dispatch({ type: 'syncStatusChange', syncStatus: toCloudFailureStatus(error) });
            } else {
              dispatch({ type: 'loadError', error: normalized });
            }
          }
        }
      })();
    },
    [
      clock,
      dispatch,
      loadLocalGuest,
      nextHydrationVersion,
      onSyncToast,
      stateRef,
      syncedRepository,
    ],
  );

  const authSyncKey = !syncedRepository
    ? 'local'
    : authState.status === 'loading'
      ? 'loading'
      : authState.status === 'signed-in'
        ? `user:${authState.user.uid}`
        : 'guest';

  useEffect(() => {
    if (authSyncKey === 'local') {
      loadLocalGuest();
      return () => {
        loadRequestIdRef.current += 1;
      };
    }

    if (authSyncKey === 'loading') {
      return undefined;
    }

    const prevUid = prevSignedInUidRef.current;
    if (authSyncKey.startsWith('user:')) {
      const nextUid = authSyncKey.slice('user:'.length);
      prevSignedInUidRef.current = nextUid;
      hydrateSignedInUser(nextUid);
    } else {
      prevSignedInUidRef.current = null;
      if (prevUid !== null && syncedRepository) {
        cloudSaverRef.current?.cancel();
        loadRequestIdRef.current += 1;
        const requestId = loadRequestIdRef.current;
        void (async (): Promise<void> => {
          await syncedRepository.cleanupOnSignOut(prevUid);
          if (loadRequestIdRef.current === requestId) {
            loadLocalGuest();
          }
        })();
      } else {
        loadLocalGuest();
      }
    }

    return () => {
      loadRequestIdRef.current += 1;
    };
  }, [authSyncKey, hydrateSignedInUser, loadLocalGuest, syncedRepository]);

  const syncNow = useCallback(async (): Promise<void> => {
    const uid = activeUidRef.current;
    const current = stateRef.current;
    if (!syncedRepository || uid === null || current.status !== 'ready') {
      return;
    }

    cloudSaverRef.current?.cancel();
    await persistCloudNow(uid, current.progress);
  }, [persistCloudNow, stateRef, syncedRepository]);

  useEffect(() => {
    const handleOnline = (): void => {
      const uid = activeUidRef.current;
      const current = stateRef.current;
      if (!syncedRepository || uid === null || current.status !== 'ready') {
        return;
      }
      if (
        syncedRepository.isDirty(uid) ||
        current.syncStatus === 'offline' ||
        current.syncStatus === 'error'
      ) {
        void syncNow();
      }
    };

    const handleVisibilityChange = (): void => {
      if (document.visibilityState === 'hidden') {
        if (activeUidRef.current !== null && syncedRepository) {
          void cloudSaverRef.current?.flush();
        } else {
          void localSaverRef.current?.flush();
        }
        return;
      }

      const uid = activeUidRef.current;
      if (
        document.visibilityState === 'visible' &&
        syncedRepository &&
        uid !== null &&
        clock().getTime() - lastSyncAtRef.current >= STALE_REFRESH_INTERVAL_MS
      ) {
        void (async (): Promise<void> => {
          try {
            const refreshed = await syncedRepository.refreshIfStale(uid, clock().toISOString());
            if (activeUidRef.current !== uid) {
              return;
            }
            lastSyncAtRef.current = clock().getTime();
            if (refreshed?.changed) {
              dispatch({
                type: 'replaceProgress',
                progress: refreshed.progress,
                syncStatus: 'synced',
                hydrationVersion: nextHydrationVersion(),
              });
            }
          } catch (error: unknown) {
            if (activeUidRef.current === uid) {
              dispatch({ type: 'syncStatusChange', syncStatus: toCloudFailureStatus(error) });
            }
          }
        })();
      }
    };

    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [clock, dispatch, nextHydrationVersion, stateRef, syncNow, syncedRepository]);

  const reload = useCallback((): void => {
    const uid = activeUidRef.current;
    if (uid !== null && syncedRepository) {
      hydrateSignedInUser(uid);
      return;
    }
    loadLocalGuest();
  }, [hydrateSignedInUser, loadLocalGuest, syncedRepository]);

  const schedulePersist = useCallback(
    (nextProgress: Progress): void => {
      const uid = activeUidRef.current;
      if (uid !== null && syncedRepository) {
        void syncedRepository.saveLocalMirror(uid, nextProgress).catch((error: unknown) => {
          logger.error('Failed to persist local user progress mirror', error);
          dispatch({ type: 'saveError' });
        });
        cloudSaverRef.current?.schedule({ uid, progress: nextProgress });
        return;
      }

      localSaverRef.current?.schedule(nextProgress);
    },
    [dispatch, syncedRepository],
  );

  return { reload, syncNow, schedulePersist };
}
