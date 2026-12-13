import { useEffect, useMemo, useRef, type ReactElement, type ReactNode } from 'react';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { ClockProvider } from '@/features/clock/ClockProvider';
import { ProgressProvider } from '@/features/progress/ProgressProvider';
import { useProgress } from '@/features/progress/useProgress';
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
  const syncedRef = useRef(false);

  useEffect(() => {
    if (syncedRef.current || state.status !== 'ready') {
      return;
    }
    syncedRef.current = true;
    const savedTheme = state.progress.settings.theme;
    const localMirror = getStorageItem(THEME_STORAGE_KEY);
    if (savedTheme !== 'system' || localMirror === null) {
      setPreference(savedTheme);
    }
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

export interface ProvidersProps {
  readonly services: Services;
  readonly children: ReactNode;
}

export function Providers({ services, children }: ProvidersProps): ReactElement {
  const authService = useMemo(() => services.createAuthService(), [services]);
  const repository = useMemo(() => services.createProgressRepository(), [services]);

  return (
    <ThemeProvider>
      <ClockProvider clock={services.clock}>
        <AuthProvider authService={authService}>
          <ProgressProvider repository={repository}>
            <ToastProvider>
              <ThemeProgressSync />
              <ProgressSaveToast />
              {children}
            </ToastProvider>
          </ProgressProvider>
        </AuthProvider>
      </ClockProvider>
    </ThemeProvider>
  );
}
