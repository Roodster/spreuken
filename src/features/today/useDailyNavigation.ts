import { useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { canStepForward, clampDateKeyToPresent, stepDailyDate } from '@/domain/dailyNavigation';

const DATE_QUERY_PARAM = 'dag';
const IGNORED_KEYBOARD_TARGET_SELECTOR =
  'input, textarea, select, [contenteditable="true"], [role="radiogroup"]';

function isEditableOrNavigableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return false;
  }

  return target.closest(IGNORED_KEYBOARD_TARGET_SELECTOR) !== null;
}

export interface DailyNavigationState {
  readonly viewedDateKey: string;
  readonly isToday: boolean;
  readonly canGoNext: boolean;
  readonly goPrevious: () => void;
  readonly goNext: () => void;
  readonly returnToToday: () => void;
}

/**
 * Manages the Today screen's historical date state, URL query synchronisation (`?dag=YYYY-MM-DD`),
 * future/invalid date clamping, and ArrowLeft/ArrowRight keyboard shortcuts.
 */
export function useDailyNavigation(todayKey: string): DailyNavigationState {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawDag = searchParams.get(DATE_QUERY_PARAM);
  const viewedDateKey = clampDateKeyToPresent(rawDag, todayKey);
  const isToday = viewedDateKey === todayKey;
  const canGoNext = canStepForward(viewedDateKey, todayKey);

  useEffect(() => {
    if (rawDag === null) {
      return;
    }

    if (viewedDateKey === todayKey || rawDag !== viewedDateKey) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (viewedDateKey === todayKey) {
            next.delete(DATE_QUERY_PARAM);
          } else {
            next.set(DATE_QUERY_PARAM, viewedDateKey);
          }
          return next;
        },
        { replace: true },
      );
    }
  }, [rawDag, viewedDateKey, todayKey, setSearchParams]);

  const updateDateParam = useCallback(
    (nextKey: string): void => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (nextKey === todayKey) {
            next.delete(DATE_QUERY_PARAM);
          } else {
            next.set(DATE_QUERY_PARAM, nextKey);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams, todayKey],
  );

  const goPrevious = useCallback((): void => {
    updateDateParam(stepDailyDate(viewedDateKey, 'prev', todayKey));
  }, [updateDateParam, viewedDateKey, todayKey]);

  const goNext = useCallback((): void => {
    if (!canGoNext) {
      return;
    }
    updateDateParam(stepDailyDate(viewedDateKey, 'next', todayKey));
  }, [canGoNext, updateDateParam, viewedDateKey, todayKey]);

  const returnToToday = useCallback((): void => {
    if (isToday) {
      return;
    }
    updateDateParam(todayKey);
  }, [isToday, updateDateParam, todayKey]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        document.querySelector('dialog[open]') !== null ||
        isEditableOrNavigableTarget(event.target)
      ) {
        return;
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goPrevious();
      } else if (event.key === 'ArrowRight' && canGoNext) {
        event.preventDefault();
        goNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [goPrevious, goNext, canGoNext]);

  return {
    viewedDateKey,
    isToday,
    canGoNext,
    goPrevious,
    goNext,
    returnToToday,
  };
}
