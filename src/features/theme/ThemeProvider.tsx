import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import type { ThemePreference } from '@/domain/progress';
import { getStorageItem, setStorageItem } from '@/lib/safeStorage';
import {
  isThemePreference,
  THEME_COLORS,
  THEME_STORAGE_KEY,
  ThemeContext,
  type ResolvedTheme,
} from './useTheme';

const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

function readInitialPreference(): ThemePreference {
  const stored = getStorageItem(THEME_STORAGE_KEY);
  return isThemePreference(stored) ? stored : 'system';
}

function readSystemDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(DARK_MEDIA_QUERY).matches;
}

function syncThemeColorMeta(resolved: ResolvedTheme): void {
  const color = THEME_COLORS[resolved];
  let meta = document.querySelector('meta[name="theme-color"]');

  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    document.head.appendChild(meta);
  }

  meta.setAttribute('content', color);
}

export interface ThemeProviderProps {
  readonly children: ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps): ReactElement {
  const [preference, setPreferenceState] = useState<ThemePreference>(readInitialPreference);
  const [systemDark, setSystemDark] = useState<boolean>(readSystemDark);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const mediaQuery = window.matchMedia(DARK_MEDIA_QUERY);
    const handleChange = (event: MediaQueryListEvent): void => {
      setSystemDark(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => {
      mediaQuery.removeEventListener('change', handleChange);
    };
  }, []);

  const resolved: ResolvedTheme =
    preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;

  useEffect(() => {
    const root = document.documentElement;
    if (preference === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', preference);
    }
    syncThemeColorMeta(resolved);
  }, [preference, resolved]);

  const setPreference = (next: ThemePreference): void => {
    setPreferenceState(next);
    setStorageItem(THEME_STORAGE_KEY, next);
  };

  return (
    <ThemeContext.Provider value={{ preference, resolved, setPreference }}>
      {children}
    </ThemeContext.Provider>
  );
}
