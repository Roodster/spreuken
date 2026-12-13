import { useCallback, useEffect, useMemo, useRef, type ReactElement, type ReactNode } from 'react';
import { SyncedProgressRepository } from '@/data/synced/SyncedProgressRepository';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { ClockProvider } from '@/features/clock/ClockProvider';
import { ProgressProvider } from '@/features/progress/ProgressProvider';
import { useProgress } from '@/features/progress/useProgress';
import type { ProgressSyncController } from '@/features/progress/useProgressSync';
import { ThemeProvider } from '@/features/theme/ThemeProvider';
import { THEME_STORAGE_KEY, useTheme } from '@/features/theme/useTheme';
import { ToastProvider } from '@/features/toast/ToastProvider';
import { useToast } from '@/features/toast/useToast';
import { nl } from '@/i18n/nl';
import { getStorageItem } from '@/lib/safeStorage';
import type { Services } from './services';

function ThemeProgressSync(): null {
  const { state } = useProgress();
  const { setPreference } = useTheme();
  const initialSyncedRef = useRef(false);
  const lastAppliedHydrationRef = useRef(0);

  useEffect(() => {
    if (state.status !== 'ready') {
      return;
    }
    if (state.hydrationVersion === lastAppliedHydrationRef.current) {
      return;
    }

    const isInitialLoad = !initialSyncedRef.current;
    initialSyncedRef.current = true;
    lastAppliedHydrationRef.current = state.hydrationVersion;

    const savedTheme = state.progress.settings.theme;
    if (isInitialLoad) {
      const localMirror = getStorageItem(THEME_STORAGE_KEY);
      if (savedTheme !== 'system' || localMirror === null) {
        setPreference(savedTheme);
      }
      return;
    }

    setPreference(savedTheme);
  }, [state, setPreference]);

  return null;
}

function ProgressSaveToast(): null {
  const { state } = useProgress();
  const { showToast } = useToast();
  const prevStatusRef = useRef<string | null>(null);

  useEffect(() => {
    const currentStatus = state.status === 'ready' ? state.saveStatus : null;
    if (currentStatus === 'error' && prevStatusRef.current !== 'error') {
      showToast(nl.errors.saveFailed, 'error');
    }
    prevStatusRef.current = currentStatus;
  }, [state, showToast]);

  return null;
}

interface InnerProvidersProps {
  readonly services: Services;
  readonly children: ReactNode;
}

function InnerProviders({ services, children }: InnerProvidersProps): ReactElement {
  const { showToast } = useToast();
  const authService = useMemo(() => services.createAuthService(), [services]);
  const repository = useMemo(() => services.createProgressRepository(), [services]);
  const remoteRepository = useMemo(() => services.createRemoteProgressRepository(), [services]);
  const syncedRepository = useMemo(
    () =>
      remoteRepository
        ? new SyncedProgressRepository({
            localGuestRepo: repository,
            remoteRepo: remoteRepository,
          })
        : null,
    [remoteRepository, repository],
  );
  const syncControllerRef = useRef<ProgressSyncController | null>(null);

  const handleBeforeSignOut = useCallback(async (): Promise<void> => {
    await syncControllerRef.current?.flushPendingWrites();
  }, []);

  const handleBeforeDeleteAccount = useCallback(
    async (uid: string): Promise<void> => {
      syncControllerRef.current?.cancelPendingWrites();
      if (syncedRepository) {
        await syncedRepository.deleteAllUserData(uid);
      }
    },
    [syncedRepository],
  );

  const handleSyncToast = useCallback(
    (message: string): void => {
      showToast(message, 'success');
    },
    [showToast],
  );

  return (
    <AuthProvider
      authService={authService}
      onBeforeSignOut={handleBeforeSignOut}
      onBeforeDeleteAccount={handleBeforeDeleteAccount}
    >
      <ProgressProvider
        repository={repository}
        syncedRepository={syncedRepository}
        onSyncToast={handleSyncToast}
        syncControllerRef={syncControllerRef}
      >
        <ThemeProgressSync />
        <ProgressSaveToast />
        {children}
      </ProgressProvider>
    </AuthProvider>
  );
}

export interface ProvidersProps {
  readonly services: Services;
  readonly children: ReactNode;
}

export function Providers({ services, children }: ProvidersProps): ReactElement {
  return (
    <ThemeProvider>
      <ClockProvider clock={services.clock}>
        <ToastProvider>
          <InnerProviders services={services}>{children}</InnerProviders>
        </ToastProvider>
      </ClockProvider>
    </ThemeProvider>
  );
}
