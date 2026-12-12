import { useEffect, useState } from 'react';

export type PointerKind = 'touch' | 'pointer';

const COARSE_POINTER_QUERY = '(pointer: coarse)';

function detectPointerKind(): PointerKind {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'pointer';
  }
  return window.matchMedia(COARSE_POINTER_QUERY).matches ? 'touch' : 'pointer';
}

/**
 * Detects whether the user's primary pointer is coarse (touch) or fine (mouse/trackpad).
 */
export function usePointerKind(): PointerKind {
  const [kind, setKind] = useState<PointerKind>(detectPointerKind);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const mediaQuery = window.matchMedia(COARSE_POINTER_QUERY);
    const handleChange = (event: MediaQueryListEvent): void => {
      setKind(event.matches ? 'touch' : 'pointer');
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => {
      mediaQuery.removeEventListener('change', handleChange);
    };
  }, []);

  return kind;
}
