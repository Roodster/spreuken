import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { InMemoryAuthService } from '@/data/memory/InMemoryAuthService';
import { InMemoryRemoteProgressRepository } from '@/data/memory/InMemoryRemoteProgressRepository';
import { getDailyPhrase } from '@/domain/dailyPick';
import {
  completeDaily,
  createEmptyProgress,
  pinDaily,
  setDailyRegions,
  setDailyTypes,
} from '@/domain/progress';
import { nl } from '@/i18n/nl';
import { expectNoAxeViolations } from '@/test/a11y';
import { makePhrases } from '@/test/factories';
import { renderWithProviders } from '@/test/renderWithProviders';
import { formatTodayHeader } from './todayDates';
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
    expect(screen.getByRole('button', { name: nl.today.previousDay })).toBeEnabled();
    expect(screen.getByRole('button', { name: nl.today.nextDay })).toBeDisabled();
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

  it('navigates backward arbitrarily, steps forward up to today, supports return-to-today, and resets card state', async () => {
    const user = userEvent.setup();
    const list = makePhrases(10);
    const todayDate = new Date(2026, 11, 13, 10, 0, 0);
    const todayKey = '2026-12-13';
    const yesterdayKey = '2026-12-12';
    const twoDaysAgoKey = '2026-12-11';
    const threeDaysAgoKey = '2026-12-10';

    const todayPhrase = getDailyPhrase(list, todayKey);
    const yesterdayPhrase = getDailyPhrase(list, yesterdayKey);
    const twoDaysAgoPhrase = getDailyPhrase(list, twoDaysAgoKey);
    const threeDaysAgoPhrase = getDailyPhrase(list, threeDaysAgoKey);

    const { container } = renderWithProviders(<TodayPage phrasesList={list} />, {
      initialDate: todayDate,
    });

    const flipBtn = await screen.findByRole('button', { name: nl.card.flipLabel });
    const prevBtn = screen.getByRole('button', { name: nl.today.previousDay });
    const nextBtn = screen.getByRole('button', { name: nl.today.nextDay });

    expect(prevBtn).toBeEnabled();
    expect(nextBtn).toBeDisabled();
    expect(screen.getByText(nl.today.tomorrow)).toBeInTheDocument();

    // Flip today's card before stepping back to confirm card resets on day switch
    await user.click(flipBtn);
    expect(flipBtn).toHaveAttribute('aria-pressed', 'true');

    // Step back to yesterday
    await user.click(prevBtn);
    expect(screen.getByRole('heading', { level: 1, name: nl.today.yesterday })).toBeInTheDocument();
    expect(screen.getAllByText(yesterdayPhrase?.text ?? '').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: nl.today.nextDay })).toBeEnabled();
    expect(screen.getByRole('button', { name: nl.today.backToToday })).toBeInTheDocument();
    expect(screen.getByText(nl.today.viewingHistory)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nl.card.flipLabel })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.queryByRole('button', { name: nl.today.known })).not.toBeInTheDocument();

    const yesterdayHeader = formatTodayHeader(yesterdayKey, todayKey);
    expect(screen.getByText(nl.today.announceDate(yesterdayHeader.announceLabel))).toBeVisible();
    await expectNoAxeViolations(container);

    // Step back two more days
    await user.click(prevBtn);
    expect(screen.getAllByText(twoDaysAgoPhrase?.text ?? '').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(nl.today.daysAgo(2))).toBeInTheDocument();

    await user.click(prevBtn);
    expect(screen.getAllByText(threeDaysAgoPhrase?.text ?? '').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(nl.today.daysAgo(3))).toBeInTheDocument();

    // Step forward one day at a time back to today
    await user.click(screen.getByRole('button', { name: nl.today.nextDay }));
    expect(screen.getAllByText(twoDaysAgoPhrase?.text ?? '').length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: nl.today.nextDay }));
    expect(screen.getByRole('heading', { level: 1, name: nl.today.yesterday })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: nl.today.nextDay }));
    expect(screen.getByRole('heading', { level: 1, name: nl.today.title })).toBeInTheDocument();
    expect(screen.getAllByText(todayPhrase?.text ?? '').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: nl.today.nextDay })).toBeDisabled();

    // Step back 3 days and jump directly back to today via "Terug naar vandaag"
    await user.click(prevBtn);
    await user.click(prevBtn);
    await user.click(prevBtn);
    await user.click(screen.getByRole('button', { name: nl.today.backToToday }));

    expect(screen.getByRole('heading', { level: 1, name: nl.today.title })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nl.today.nextDay })).toBeDisabled();
    expect(screen.queryByRole('button', { name: nl.today.backToToday })).not.toBeInTheDocument();
  });

  it('clamps future and invalid URL date parameters to today and never renders a future phrase', async () => {
    const list = makePhrases(10);
    const todayDate = new Date(2026, 11, 13, 10, 0, 0);
    const todayPhrase = getDailyPhrase(list, '2026-12-13');
    const futurePhrase = getDailyPhrase(list, '2099-01-01');

    const { unmount } = renderWithProviders(<TodayPage phrasesList={list} />, {
      initialDate: todayDate,
      initialEntries: ['/?dag=2099-01-01'],
    });

    await screen.findByRole('button', { name: nl.card.flipLabel });
    expect(screen.getByRole('heading', { level: 1, name: nl.today.title })).toBeInTheDocument();
    expect(screen.getAllByText(todayPhrase?.text ?? '').length).toBeGreaterThanOrEqual(1);
    if (futurePhrase && futurePhrase.id !== todayPhrase?.id) {
      expect(screen.queryByText(futurePhrase.text)).not.toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: nl.today.nextDay })).toBeDisabled();
    unmount();

    renderWithProviders(<TodayPage phrasesList={list} />, {
      initialDate: todayDate,
      initialEntries: ['/?dag=niet-geldig'],
    });

    await screen.findByRole('button', { name: nl.card.flipLabel });
    expect(screen.getByRole('heading', { level: 1, name: nl.today.title })).toBeInTheDocument();
    expect(screen.getAllByText(todayPhrase?.text ?? '').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: nl.today.nextDay })).toBeDisabled();
  });

  it('flipping a past card records seen/known/favourite without incrementing streak or overwriting daily pin', async () => {
    const user = userEvent.setup();
    const list = makePhrases(10);
    const todayDate = new Date(2026, 11, 13, 10, 0, 0);
    const todayKey = '2026-12-13';
    const yesterdayKey = '2026-12-12';
    const todayPhrase = getDailyPhrase(list, todayKey);
    const yesterdayPhrase = getDailyPhrase(list, yesterdayKey);

    expect(todayPhrase).not.toBeNull();
    expect(yesterdayPhrase).not.toBeNull();

    const { repository, unmount } = renderWithProviders(<TodayPage phrasesList={list} />, {
      initialDate: todayDate,
    });

    await screen.findByRole('button', { name: nl.card.flipLabel });

    // Navigate to yesterday before flipping today
    await user.click(screen.getByRole('button', { name: nl.today.previousDay }));
    expect(screen.getByRole('heading', { level: 1, name: nl.today.yesterday })).toBeInTheDocument();

    // Flip yesterday's card
    await user.click(screen.getByRole('button', { name: nl.card.flipLabel }));
    const knownBtn = screen.getByRole('button', { name: nl.today.known });
    const favBtn = screen.getByRole('button', { name: nl.today.favorite });

    await user.click(knownBtn);
    await user.click(favBtn);
    expect(knownBtn).toHaveAttribute('aria-pressed', 'true');
    expect(favBtn).toHaveAttribute('aria-pressed', 'true');

    // Streak must remain 0 ("Begin vandaag je reeks")
    expect(screen.getAllByText(nl.streak.none).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(nl.today.streakExtended(1))).not.toBeInTheDocument();

    // Unmount flushes the debounced progress saver cleanly
    unmount();

    await waitFor(async () => {
      const saved = await repository.load();
      expect(saved.streak).toEqual({ current: 0, longest: 0, lastDay: null });
      expect(saved.daily).toEqual({ dateKey: todayKey, phraseId: todayPhrase?.id });
      expect(saved.seen[yesterdayPhrase?.id ?? '']).toBe(todayKey);
      expect(saved.known).toContain(yesterdayPhrase?.id);
      expect(saved.favorites).toContain(yesterdayPhrase?.id);
    });
  });

  it('navigates history via ArrowLeft and ArrowRight keyboard shortcuts and stops at today', async () => {
    const user = userEvent.setup();
    const list = makePhrases(10);
    const todayDate = new Date(2026, 11, 13, 10, 0, 0);

    renderWithProviders(<TodayPage phrasesList={list} />, {
      initialDate: todayDate,
    });

    await screen.findByRole('button', { name: nl.card.flipLabel });

    // ArrowRight on today is a no-op
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('heading', { level: 1, name: nl.today.title })).toBeInTheDocument();

    // ArrowLeft steps back to yesterday, then 2 days ago
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('heading', { level: 1, name: nl.today.yesterday })).toBeInTheDocument();

    await user.keyboard('{ArrowLeft}');
    expect(screen.getByText(nl.today.daysAgo(2))).toBeInTheDocument();

    // ArrowRight steps forward back to yesterday, then today, and stops
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('heading', { level: 1, name: nl.today.yesterday })).toBeInTheDocument();

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('heading', { level: 1, name: nl.today.title })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nl.today.nextDay })).toBeDisabled();

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('heading', { level: 1, name: nl.today.title })).toBeInTheDocument();
  });

  it('stays on a past day when midnight passes and allows stepping forward to the new today', async () => {
    const user = userEvent.setup();
    const list = makePhrases(10);
    const day1Date = new Date(2026, 11, 13, 23, 55, 0);
    const yesterdayPhrase = getDailyPhrase(list, '2026-12-12');
    const newTodayPhrase = getDailyPhrase(list, '2026-12-14');

    const { advanceClock } = renderWithProviders(<TodayPage phrasesList={list} />, {
      initialDate: day1Date,
    });

    await screen.findByRole('button', { name: nl.card.flipLabel });
    await user.click(screen.getByRole('button', { name: nl.today.previousDay }));
    expect(screen.getAllByText(yesterdayPhrase?.text ?? '').length).toBeGreaterThanOrEqual(1);

    // Midnight passes -> Dec 14
    advanceClock(new Date(2026, 11, 14, 0, 5, 0));

    // User stays on Dec 12 (now 2 days ago)
    expect(screen.getAllByText(yesterdayPhrase?.text ?? '').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(nl.today.daysAgo(2))).toBeInTheDocument();

    // Stepping forward twice reaches the new today (Dec 14)
    await user.click(screen.getByRole('button', { name: nl.today.nextDay }));
    expect(screen.getByRole('heading', { level: 1, name: nl.today.yesterday })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: nl.today.nextDay }));
    expect(screen.getByRole('heading', { level: 1, name: nl.today.title })).toBeInTheDocument();
    expect(screen.getAllByText(newTodayPhrase?.text ?? '').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: nl.today.nextDay })).toBeDisabled();
  });

  it('filters Today and Daily History by dailyTypes for signed-in users and safely re-pins without breaking streak', async () => {
    const user = userEvent.setup();
    const list = makePhrases(9); // 3 proverb, 3 saying, 3 idiom
    const todayDate = new Date(2026, 11, 13, 10, 0, 0);
    const todayKey = '2026-12-13';
    const proverb = list.find((p) => p.type === 'proverb');
    expect(proverb).toBeDefined();

    const signedInUser = { uid: 'u-today-filter', email: 'dag@voorbeeld.nl', displayName: null };
    let remoteProgress = createEmptyProgress();
    remoteProgress = completeDaily(remoteProgress, todayKey);
    remoteProgress = pinDaily(remoteProgress, { dateKey: todayKey, phraseId: proverb?.id ?? '' });
    remoteProgress = setDailyTypes(remoteProgress, ['saying'], '2026-12-13T09:00:00.000Z');

    const authService = new InMemoryAuthService({ initialUser: signedInUser });
    const remoteRepository = new InMemoryRemoteProgressRepository({
      [signedInUser.uid]: remoteProgress,
    });

    const sayingsOnly = list.filter((p) => p.type === 'saying');
    const expectedTodaySaying = getDailyPhrase(sayingsOnly, todayKey);
    const expectedYesterdaySaying = getDailyPhrase(sayingsOnly, '2026-12-12');

    const { unmount } = renderWithProviders(<TodayPage phrasesList={list} />, {
      initialDate: todayDate,
      authService,
      remoteRepository,
    });

    await screen.findByRole('button', { name: nl.card.flipLabel });
    // Proverb pin was replaced by deterministic saying without losing today's 1-day streak
    expect(screen.getAllByText(expectedTodaySaying?.text ?? '').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(nl.streak.days(1)).length).toBeGreaterThanOrEqual(1);

    // Stepping back in Daily History also resolves strictly within sayings
    await user.click(screen.getByRole('button', { name: nl.today.previousDay }));
    expect(screen.getAllByText(expectedYesterdaySaying?.text ?? '').length).toBeGreaterThanOrEqual(
      1,
    );

    // Flush debounced cloud save before checking remote repository
    await act(async () => {
      window.dispatchEvent(new Event('pagehide'));
      await Promise.resolve();
    });

    await waitFor(() => {
      const synced = remoteRepository.getSnapshot(signedInUser.uid);
      expect(synced?.daily).toEqual({
        dateKey: todayKey,
        phraseId: expectedTodaySaying?.id,
      });
      expect(synced?.streak.current).toBe(1);
    });
    unmount();
  });

  it('filters Today and Daily History by dailyTypes for guests and safely re-pins without breaking streak', async () => {
    const user = userEvent.setup();
    const list = makePhrases(9);
    const todayDate = new Date(2026, 11, 13, 10, 0, 0);
    const todayKey = '2026-12-13';
    const proverb = list.find((p) => p.type === 'proverb');
    expect(proverb).toBeDefined();

    let guestProgress = createEmptyProgress();
    guestProgress = completeDaily(guestProgress, todayKey);
    guestProgress = pinDaily(guestProgress, { dateKey: todayKey, phraseId: proverb?.id ?? '' });
    guestProgress = setDailyTypes(guestProgress, ['idiom'], '2026-12-13T09:00:00.000Z');

    const idiomsOnly = list.filter((p) => p.type === 'idiom');
    const expectedTodayIdiom = getDailyPhrase(idiomsOnly, todayKey);
    const expectedYesterdayIdiom = getDailyPhrase(idiomsOnly, '2026-12-12');

    const { repository, unmount } = renderWithProviders(<TodayPage phrasesList={list} />, {
      initialDate: todayDate,
      initialProgress: guestProgress,
      authService: new InMemoryAuthService(),
    });

    await screen.findByRole('button', { name: nl.card.flipLabel });
    expect(screen.getAllByText(expectedTodayIdiom?.text ?? '').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(nl.streak.days(1)).length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: nl.today.previousDay }));
    expect(screen.getAllByText(expectedYesterdayIdiom?.text ?? '').length).toBeGreaterThanOrEqual(
      1,
    );

    unmount();

    await waitFor(async () => {
      const saved = await repository.load();
      expect(saved.daily).toEqual({
        dateKey: todayKey,
        phraseId: expectedTodayIdiom?.id,
      });
      expect(saved.streak.current).toBe(1);
    });
  });

  it('filters Today and Daily History by dailyRegions for guests and re-pins cleanly when switching regions without breaking streak', async () => {
    const user = userEvent.setup();
    const nlPhrases = makePhrases(6, () => ({ region: 'nl' }));
    const bePhrases = makePhrases(4, () => ({ region: 'be' }));
    const combined = [...nlPhrases, ...bePhrases];
    const todayDate = new Date(2026, 11, 13, 10, 0, 0);
    const todayKey = '2026-12-13';

    let guestProgress = createEmptyProgress();
    guestProgress = completeDaily(guestProgress, todayKey);
    guestProgress = pinDaily(guestProgress, {
      dateKey: todayKey,
      phraseId: nlPhrases[0]?.id ?? '',
    });
    guestProgress = setDailyRegions(guestProgress, ['be'], '2026-12-13T09:00:00.000Z');

    const expectedTodayBe = getDailyPhrase(bePhrases, todayKey);
    const expectedYesterdayBe = getDailyPhrase(bePhrases, '2026-12-12');

    const { repository, unmount } = renderWithProviders(<TodayPage phrasesList={combined} />, {
      initialDate: todayDate,
      initialProgress: guestProgress,
    });

    await screen.findByRole('button', { name: nl.card.flipLabel });
    expect(screen.getAllByText(expectedTodayBe?.text ?? '').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(nl.phraseRegion.be.label).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(nl.streak.days(1)).length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: nl.today.previousDay }));
    expect(screen.getAllByText(expectedYesterdayBe?.text ?? '').length).toBeGreaterThanOrEqual(1);

    unmount();

    await waitFor(async () => {
      const saved = await repository.load();
      expect(saved.daily).toEqual({
        dateKey: todayKey,
        phraseId: expectedTodayBe?.id,
      });
      expect(saved.streak.current).toBe(1);
    });
  });

  it('draws from the full combined pool when dailyRegions is empty', async () => {
    const combined = [
      ...makePhrases(4, () => ({ region: 'nl' })),
      ...makePhrases(4, () => ({ region: 'be' })),
    ];
    const todayDate = new Date(2026, 11, 13, 10, 0, 0);
    const expectedToday = getDailyPhrase(combined, '2026-12-13');

    renderWithProviders(<TodayPage phrasesList={combined} />, {
      initialDate: todayDate,
      initialProgress: createEmptyProgress(),
    });

    await screen.findByRole('button', { name: nl.card.flipLabel });
    expect(screen.getAllByText(expectedToday?.text ?? '').length).toBeGreaterThanOrEqual(1);
  });

  it('shows EmptyState when the phrase list is empty', async () => {
    const { container } = renderWithProviders(<TodayPage phrasesList={[]} />);

    expect(await screen.findByRole('heading', { name: nl.today.emptyTitle })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});
