import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { getDailyPhrase } from '@/domain/dailyPick';
import { nl } from '@/i18n/nl';
import { expectNoAxeViolations } from '@/test/a11y';
import { makePhrases } from '@/test/factories';
import { renderWithProviders } from '@/test/renderWithProviders';
import { TodayPage } from './TodayPage';

describe('TodayPage', () => {
  it('pins daily pick once, completes streak on first flip only, unlocks actions, and handles day rollover', async () => {
    const user = userEvent.setup();
    const list = makePhrases(7);
    const day1Date = new Date(2026, 5, 15, 10, 0, 0);
    const day1Phrase = getDailyPhrase(list, '2026-06-15');
    const day2Phrase = getDailyPhrase(list, '2026-06-16');

    expect(day1Phrase).not.toBeNull();
    expect(day2Phrase).not.toBeNull();

    const { container, advanceClock } = renderWithProviders(<TodayPage phrasesList={list} />, {
      initialDate: day1Date,
    });

    const flipBtn = await screen.findByRole('button', { name: nl.card.flipLabel });
    expect(screen.getAllByText(day1Phrase?.text ?? '').length).toBeGreaterThanOrEqual(1);
    await expectNoAxeViolations(container);

    // Actions are hidden/inert before first flip
    expect(screen.queryByRole('button', { name: nl.today.known })).not.toBeInTheDocument();

    // First flip completes daily and unlocks actions
    await user.click(flipBtn);
    const knownBtn = screen.getByRole('button', { name: nl.today.known });
    const learningBtn = screen.getByRole('button', { name: nl.today.learning });
    const favBtn = screen.getByRole('button', { name: nl.today.favorite });

    expect(knownBtn).toHaveAttribute('aria-pressed', 'false');
    expect(learningBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByText(nl.streak.days(1)).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(nl.today.streakExtended(1))).toBeInTheDocument();

    // Second flip on same day does not increment streak again
    await user.click(flipBtn);
    await user.click(flipBtn);
    expect(screen.getAllByText(nl.streak.days(1)).length).toBeGreaterThanOrEqual(1);

    // Toggle known and favorite
    await user.click(knownBtn);
    expect(knownBtn).toHaveAttribute('aria-pressed', 'true');
    expect(learningBtn).toHaveAttribute('aria-pressed', 'false');

    await user.click(favBtn);
    expect(favBtn).toHaveAttribute('aria-pressed', 'true');
    await expectNoAxeViolations(container);

    // Rollover to next day resets card to front and displays new phrase
    advanceClock(new Date(2026, 5, 16, 0, 5, 0));
    expect((await screen.findAllByText(day2Phrase?.text ?? '')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: nl.card.flipLabel })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByText(nl.today.newPhraseToday)).toBeInTheDocument();
  });

  it('shows EmptyState when the phrase list is empty', async () => {
    const { container } = renderWithProviders(<TodayPage phrasesList={[]} />);

    expect(await screen.findByRole('heading', { name: nl.today.emptyTitle })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});
