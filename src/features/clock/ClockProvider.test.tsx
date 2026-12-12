import { act, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ClockProvider } from './ClockProvider';
import { useToday } from './useClock';

function TodayProbe(): ReactElement {
  const today = useToday();
  return <span data-testid="today">{today}</span>;
}

describe('ClockProvider & useToday', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('rolls over automatically shortly after local midnight and cleans up timers on unmount', () => {
    const start = new Date(2026, 4, 10, 23, 59, 55, 0);
    vi.setSystemTime(start);
    const clock = (): Date => new Date(vi.getMockedSystemTime() ?? start.getTime());

    const { unmount } = render(
      <ClockProvider clock={clock}>
        <TodayProbe />
      </ClockProvider>,
    );

    expect(screen.getByTestId('today')).toHaveTextContent('2026-05-10');

    act(() => {
      vi.advanceTimersByTime(6_000);
    });

    expect(screen.getByTestId('today')).toHaveTextContent('2026-05-11');

    const clearSpy = vi.spyOn(globalThis, 'clearTimeout');
    unmount();
    expect(clearSpy).toHaveBeenCalled();
  });

  it('handles DST transition days and updates on visibilitychange and window focus', () => {
    let current = new Date(2026, 2, 29, 23, 59, 0, 0); // EU spring-forward DST day
    const clock = (): Date => current;

    render(
      <ClockProvider clock={clock}>
        <TodayProbe />
      </ClockProvider>,
    );

    expect(screen.getByTestId('today')).toHaveTextContent('2026-03-29');

    current = new Date(2026, 2, 30, 0, 5, 0, 0);
    act(() => {
      Object.defineProperty(document, 'visibilityState', {
        value: 'visible',
        configurable: true,
      });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByTestId('today')).toHaveTextContent('2026-03-30');

    current = new Date(2026, 2, 31, 8, 0, 0, 0);
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(screen.getByTestId('today')).toHaveTextContent('2026-03-31');
  });
});
