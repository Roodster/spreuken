import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { toDateKey, type Clock } from '@/domain/date';
import { ClockContext } from './useClock';

const MIDNIGHT_BUFFER_MS = 100;

function msUntilNextLocalMidnight(now: Date): number {
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  const delta = nextMidnight.getTime() - now.getTime();
  return Math.max(delta, 0) + MIDNIGHT_BUFFER_MS;
}

export interface ClockProviderProps {
  readonly clock: Clock;
  readonly children: ReactNode;
}

export function ClockProvider({ clock, children }: ClockProviderProps): ReactElement {
  const [todayKey, setTodayKey] = useState<string>(() => toDateKey(clock()));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;

    const refreshAndSchedule = (): void => {
      const now = clock();
      const nextKey = toDateKey(now);
      setTodayKey((prev) => (prev === nextKey ? prev : nextKey));

      if (timer !== null) {
        clearTimeout(timer);
      }
      timer = setTimeout(refreshAndSchedule, msUntilNextLocalMidnight(now));
    };

    const handleVisibilityChange = (): void => {
      if (document.visibilityState === 'visible') {
        refreshAndSchedule();
      }
    };

    const handleFocus = (): void => {
      refreshAndSchedule();
    };

    refreshAndSchedule();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);

    return () => {
      if (timer !== null) {
        clearTimeout(timer);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, [clock]);

  return <ClockContext.Provider value={{ clock, todayKey }}>{children}</ClockContext.Provider>;
}
