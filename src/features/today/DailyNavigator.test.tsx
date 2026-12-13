import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { nl } from '@/i18n/nl';
import { expectNoAxeViolations } from '@/test/a11y';
import { DailyNavigator } from './DailyNavigator';

describe('DailyNavigator', () => {
  it('renders accessible landmark with Previous enabled, Next disabled, and center label on today', async () => {
    const user = userEvent.setup();
    const onPrevious = vi.fn();
    const onNext = vi.fn();
    const onReturnToToday = vi.fn();

    const { container } = render(
      <DailyNavigator
        isToday
        canGoNext={false}
        centerLabel="Vandaag · 13 dec"
        onPrevious={onPrevious}
        onNext={onNext}
        onReturnToToday={onReturnToToday}
      />,
    );

    expect(screen.getByRole('navigation', { name: nl.today.historyNav })).toBeInTheDocument();
    expect(screen.getByText('Vandaag · 13 dec')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: nl.today.backToToday })).not.toBeInTheDocument();

    const prevButton = screen.getByRole('button', { name: nl.today.previousDay });
    const nextButton = screen.getByRole('button', { name: nl.today.nextDay });

    expect(prevButton).toBeEnabled();
    expect(nextButton).toBeDisabled();

    await user.click(prevButton);
    expect(onPrevious).toHaveBeenCalledTimes(1);

    await user.click(nextButton);
    expect(onNext).not.toHaveBeenCalled();

    await expectNoAxeViolations(container);
  });

  it('enables Next and shows return-to-today button when viewing a past day', async () => {
    const user = userEvent.setup();
    const onPrevious = vi.fn();
    const onNext = vi.fn();
    const onReturnToToday = vi.fn();

    const { container } = render(
      <DailyNavigator
        isToday={false}
        canGoNext
        centerLabel={nl.today.yesterday}
        onPrevious={onPrevious}
        onNext={onNext}
        onReturnToToday={onReturnToToday}
      />,
    );

    const prevButton = screen.getByRole('button', { name: nl.today.previousDay });
    const nextButton = screen.getByRole('button', { name: nl.today.nextDay });
    const returnButton = screen.getByRole('button', { name: nl.today.backToToday });

    expect(prevButton).toBeEnabled();
    expect(nextButton).toBeEnabled();
    expect(returnButton).toBeEnabled();

    await user.click(prevButton);
    await user.click(nextButton);
    await user.click(returnButton);

    expect(onPrevious).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onReturnToToday).toHaveBeenCalledTimes(1);

    await expectNoAxeViolations(container);
  });
});
