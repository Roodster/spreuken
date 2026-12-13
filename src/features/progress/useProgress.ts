import { createContext, useContext } from 'react';
import { isFavorite, isKnown, type DailyPin, type ThemePreference } from '@/domain/progress';
import type { ProgressState } from './progressReducer';

export interface ProgressContextValue {
  readonly state: ProgressState;
  readonly reload: () => void;
  readonly setKnown: (phraseId: string, known: boolean) => void;
  readonly toggleFavorite: (phraseId: string) => void;
  readonly markSeen: (phraseId: string) => void;
  readonly completeDaily: () => void;
  readonly setTheme: (theme: ThemePreference) => void;
  readonly pinDaily: (pin: DailyPin) => void;
  readonly resetProgress: () => void;
}

export const ProgressContext = createContext<ProgressContextValue | null>(null);

export function useProgress(): ProgressContextValue {
  const ctx = useContext(ProgressContext);
  if (!ctx) {
    throw new Error('useProgress must be used within a ProgressProvider');
  }
  return ctx;
}

export function useIsKnown(phraseId: string): boolean {
  const { state } = useProgress();
  return state.status === 'ready' ? isKnown(state.progress, phraseId) : false;
}

export function useIsFavorite(phraseId: string): boolean {
  const { state } = useProgress();
  return state.status === 'ready' ? isFavorite(state.progress, phraseId) : false;
}
