import { createContext, useContext } from 'react';
import type { ThemePreference } from '@/domain/progress';

export type ResolvedTheme = 'light' | 'dark';

export interface ThemeContextValue {
  readonly preference: ThemePreference;
  readonly resolved: ResolvedTheme;
  readonly setPreference: (next: ThemePreference) => void;
}

export const THEME_STORAGE_KEY = 'spreuken:theme';

export const THEME_COLORS: Readonly<Record<ResolvedTheme, string>> = {
  light: '#f3efe8',
  dark: '#12100d',
};

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function isThemePreference(value: string | null): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
