import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { InMemoryAuthService } from '@/data/memory/InMemoryAuthService';
import { InMemoryRemoteProgressRepository } from '@/data/memory/InMemoryRemoteProgressRepository';
import { createEmptyProgress, setDailyTypes, setPracticeCount } from '@/domain/progress';
import { nl } from '@/i18n/nl';
import { expectNoAxeViolations } from '@/test/a11y';
import { makePhrases } from '@/test/factories';
import { renderWithProviders } from '@/test/renderWithProviders';
import { PracticePage } from './PracticePage';
import { PracticeSessionPage } from './PracticeSessionPage';

describe('Practice setup, session, and summary', () => {
  it('defaults to all 3 types and 10 cards, validates min 1 type, and starts a valid session', async () => {
    const user = userEvent.setup();
    const list = makePhrases(6); // 2 of each type

    const { container } = renderWithProviders(null, {
      initialEntries: ['/oefenen'],
      routes: [
        { path: '/oefenen', element: <PracticePage phrasesList={list} /> },
        { path: '/oefenen/sessie', element: <PracticeSessionPage phrasesList={list} /> },
      ],
    });

    const startBtn = await screen.findByRole('button', { name: nl.practice.start });
    expect(startBtn).toBeEnabled();
    expect(screen.getByText(nl.practice.summaryAll(6))).toBeInTheDocument();
    await expectNoAxeViolations(container);

    // Uncheck all three types -> disabled + helper message
    await user.click(screen.getByRole('checkbox', { name: /Spreekwoorden/i }));
    await user.click(screen.getByRole('checkbox', { name: /Gezegden/i }));
    await user.click(screen.getByRole('checkbox', { name: /Uitdrukkingen/i }));
    expect(startBtn).toBeDisabled();
    expect(screen.getByText(nl.practice.needType)).toBeInTheDocument();

    // Re-enable proverb & idiom (4 available, count=5 -> shows summaryAll)
    await user.click(screen.getByRole('checkbox', { name: /Spreekwoorden/i }));
    await user.click(screen.getByRole('checkbox', { name: /Uitdrukkingen/i }));
    await user.click(screen.getByRole('radio', { name: '5' }));
    expect(screen.getByText(nl.practice.summaryAll(4))).toBeInTheDocument();
    expect(startBtn).toBeEnabled();

    await user.click(startBtn);
    expect(await screen.findByText(nl.practice.progress(1, 4))).toBeInTheDocument();
  });

  it('runs a keyboard-only session with stop dialog, summary, and retry-missed', async () => {
    const user = userEvent.setup();
    const list = makePhrases(3); // 1 proverb, 1 saying, 1 idiom

    const { container } = renderWithProviders(null, {
      initialEntries: ['/oefenen/sessie?types=proverb,saying&count=5&seed=testseed123'],
      routes: [
        { path: '/oefenen', element: <PracticePage phrasesList={list} /> },
        { path: '/oefenen/sessie', element: <PracticeSessionPage phrasesList={list} /> },
        { path: '/alle/:id', element: <h1>Detail</h1> },
        { path: '/', element: <h1>Vandaag</h1> },
      ],
    });

    const flipBtn = await screen.findByRole('button', { name: nl.card.flipLabel });
    expect(screen.getByText(nl.practice.progress(1, 2))).toBeInTheDocument();
    await expectNoAxeViolations(container);

    // Card 1: flip with keyboard, answer "Wist ik niet" via ArrowLeft
    flipBtn.focus();
    await user.keyboard('{Enter}');
    await user.keyboard('{ArrowLeft}');

    // After 1 answer, Stop opens confirm dialog
    await user.click(screen.getByRole('button', { name: nl.practice.stop }));
    expect(screen.getByRole('dialog', { name: nl.practice.stopTitle })).toHaveAttribute('open');
    await user.click(screen.getByRole('button', { name: nl.practice.continue }));

    // Card 2: flip and answer "Wist ik" via ArrowRight -> summary
    const flipBtn2 = screen.getByRole('button', { name: nl.card.flipLabel });
    flipBtn2.focus();
    await user.keyboard(' ');
    await user.keyboard('{ArrowRight}');

    expect(
      await screen.findByRole('heading', { level: 1, name: nl.practice.doneTitle }),
    ).toBeInTheDocument();
    expect(screen.getByText(nl.practice.doneScore(1, 2))).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: nl.practice.missedHeading })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    // Retry missed -> 1-card session; answer known -> allKnown summary
    await user.click(screen.getByRole('button', { name: nl.practice.retryMissed }));
    expect(await screen.findByText(nl.practice.progress(1, 1))).toBeInTheDocument();

    const retryFlip = screen.getByRole('button', { name: nl.card.flipLabel });
    await user.click(retryFlip);
    await user.click(screen.getByRole('button', { name: nl.practice.didKnow }));

    expect(await screen.findByText(nl.practice.doneAll)).toBeInTheDocument();
  });

  it('redirects invalid session params back to /oefenen with a toast', async () => {
    renderWithProviders(null, {
      initialEntries: ['/oefenen/sessie?types=invalid&count=99'],
      routes: [
        { path: '/oefenen', element: <PracticePage phrasesList={makePhrases(3)} /> },
        { path: '/oefenen/sessie', element: <PracticeSessionPage phrasesList={makePhrases(3)} /> },
      ],
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: nl.practice.title }),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(nl.practice.invalidSession);
  });

  it('initializes countOption from progress.settings.practiceCount and persists updates', async () => {
    const user = userEvent.setup();
    const list = makePhrases(24);
    const initialProgress = setPracticeCount(createEmptyProgress(), 20);

    const { repository } = renderWithProviders(<PracticePage phrasesList={list} />, {
      initialProgress,
    });

    const radio20 = await screen.findByRole('radio', { name: '20' });
    expect(radio20).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText(nl.practice.summary(20, 3))).toBeInTheDocument();

    const radioAll = screen.getByRole('radio', { name: nl.practice.countAll });
    await user.click(radioAll);
    expect(radioAll).toHaveAttribute('aria-checked', 'true');

    await act(async () => {
      window.dispatchEvent(new Event('pagehide'));
      await Promise.resolve();
    });

    expect(repository.getSnapshot().settings.practiceCount).toBe('all');
  });

  it('starts with all 3 types selected independently of dailyTypes preference (guest or signed-in)', async () => {
    const { unmount } = renderWithProviders(<PracticePage phrasesList={makePhrases(6)} />, {
      initialProgress: setDailyTypes(createEmptyProgress(), ['proverb']),
    });

    expect(await screen.findByText(nl.practice.summaryAll(6))).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Spreekwoorden/i })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Gezegden/i })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Uitdrukkingen/i })).toBeChecked();
    unmount();

    const user = { uid: 'u-practice-reg', email: 'oefen@voorbeeld.nl', displayName: null };
    const authService = new InMemoryAuthService({ initialUser: user });
    const remoteRepository = new InMemoryRemoteProgressRepository({
      [user.uid]: setDailyTypes(createEmptyProgress(), ['proverb']),
    });

    renderWithProviders(<PracticePage phrasesList={makePhrases(6)} />, {
      authService,
      remoteRepository,
    });

    expect(await screen.findByText(nl.practice.summaryAll(6))).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Spreekwoorden/i })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Gezegden/i })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Uitdrukkingen/i })).toBeChecked();
  });

  it('filters Practice availability counts and session cards independently by Nederlands/Vlaams chips', async () => {
    const user = userEvent.setup();
    const mixed = [
      ...makePhrases(3, () => ({ region: 'nl' })),
      ...makePhrases(3, () => ({ region: 'be' })),
    ];

    const { container } = renderWithProviders(null, {
      initialEntries: ['/oefenen'],
      routes: [
        { path: '/oefenen', element: <PracticePage phrasesList={mixed} /> },
        { path: '/oefenen/sessie', element: <PracticeSessionPage phrasesList={mixed} /> },
      ],
    });

    const nlChip = await screen.findByRole('button', { name: /Nederlands \(3\)/i });
    const beChip = screen.getByRole('button', { name: /Vlaams \(3\)/i });
    expect(nlChip).toHaveAttribute('aria-pressed', 'false');
    expect(beChip).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText(nl.practice.regionAllHint)).toBeInTheDocument();
    expect(screen.getByText(nl.practice.summaryAll(6))).toBeInTheDocument();
    await expectNoAxeViolations(container);

    // Select Vlaams -> pool shrinks to 3 and hint hides
    await user.click(beChip);
    expect(beChip).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText(nl.practice.regionAllHint)).not.toBeInTheDocument();
    expect(screen.getByText(nl.practice.summaryAll(3))).toBeInTheDocument();

    // Deselect Vlaams -> returns to full 6
    await user.click(beChip);
    expect(beChip).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText(nl.practice.summaryAll(6))).toBeInTheDocument();

    // Re-select Vlaams and start session -> session draws only Flemish cards (3 cards total)
    await user.click(beChip);
    await user.click(screen.getByRole('button', { name: nl.practice.start }));
    expect(await screen.findByText(nl.practice.progress(1, 3))).toBeInTheDocument();
    expect(screen.getAllByText(nl.phraseRegion.be.label).length).toBeGreaterThanOrEqual(1);
    await expectNoAxeViolations(container);
  });
});
