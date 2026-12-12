import { createContext, useContext } from 'react';
import type { Clock } from '@/domain/date';

export interface ClockContextValue {
  readonly clock: Clock;
  readonly todayKey: string;
}

export const ClockContext = createContext<ClockContextValue | null>(null);

export function useToday(): string {
  const ctx = useContext(ClockContext);
  if (!ctx) {
    throw new Error('useToday must be used within a ClockProvider');
  }
  return ctx.todayKey;
}

export function useClock(): Clock {
  const ctx = useContext(ClockContext);
  if (!ctx) {
    throw new Error('useClock must be used within a ClockProvider');
  }
  return ctx.clock;
}
