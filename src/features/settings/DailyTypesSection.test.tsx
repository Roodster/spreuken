import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DisabledAuthService } from '@/data/local/DisabledAuthService';
import { InMemoryAuthService } from '@/data/memory/InMemoryAuthService';
import { InMemoryRemoteProgressRepository } from '@/data/memory/InMemoryRemoteProgressRepository';
import type { AuthUser } from '@/domain/auth';
import { createEmptyProgress } from '@/domain/progress';
import { nl } from '@/i18n/nl';
import { expectNoAxeViolations } from '@/test/a11y';
import { makePhrases } from '@/test/factories';
import { renderWithProviders } from '@/test/renderWithProviders';
import { DailyTypesSection } from './DailyTypesSection';

const SIGNED_IN_USER: AuthUser = {
  uid: 'u-daily-types',
  email: 'voorkeur@voorbeeld.nl',
  displayName: null,
};

describe('DailyTypesSection', () => {
  it('renders all 3 chips pressed for guests, updates local progress, enforces min-1 guard, and passes axe', async () => {
    const user = userEvent.setup();
    const list = makePhrases(9); // 3 proverb, 3 saying, 3 idiom

    const { container, repository, unmount } = renderWithProviders(
      <DailyTypesSection phrasesList={list} />,
      {
        authService: new DisabledAuthService(),
      },
    );

    expect(
      screen.getByRole('heading', { name: nl.settings.dailyTypesHeading }),
    ).toBeInTheDocument();
    expect(screen.getByText(nl.settings.dailyTypesDescription)).toBeInTheDocument();

    const proverbsBtn = await screen.findByRole('button', { name: /Spreekwoorden \(3\)/i });
    const sayingsBtn = screen.getByRole('button', { name: /Gezegden \(3\)/i });
    const idiomsBtn = screen.getByRole('button', { name: /Uitdrukkingen \(3\)/i });

    expect(proverbsBtn).toHaveAttribute('aria-pressed', 'true');
    expect(sayingsBtn).toHaveAttribute('aria-pressed', 'true');
    expect(idiomsBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(nl.settings.dailyTypesCount(9, 9))).toBeInTheDocument();
    await expectNoAxeViolations(container);

    // Disable proverbs & idioms -> only sayings left
    await user.click(proverbsBtn);
    expect(proverbsBtn).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText(nl.settings.dailyTypesCount(6, 9))).toBeInTheDocument();

    await user.click(idiomsBtn);
    expect(idiomsBtn).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText(nl.settings.dailyTypesCount(3, 9))).toBeInTheDocument();

    // Attempting to deselect the last remaining active chip keeps it pressed and shows live warning
    await user.click(sayingsBtn);
    expect(sayingsBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('status')).toHaveTextContent(nl.settings.dailyTypesMinOne);
    await expectNoAxeViolations(container);

    // Re-enabling another type clears the warning
    await user.click(proverbsBtn);
    expect(proverbsBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText(nl.settings.dailyTypesMinOne)).not.toBeInTheDocument();
    expect(screen.getByText(nl.settings.dailyTypesCount(6, 9))).toBeInTheDocument();

    // Unmount flushes local debounced saver
    unmount();

    await waitFor(async () => {
      const saved = await repository.load();
      expect(saved.settings.dailyTypes).toEqual(['proverb', 'saying']);
    });
  });

  it('syncs dailyTypes changes to the remote account document when signed in', async () => {
    const user = userEvent.setup();
    const list = makePhrases(9);
    const authService = new InMemoryAuthService({ initialUser: SIGNED_IN_USER });
    const remoteRepository = new InMemoryRemoteProgressRepository({
      [SIGNED_IN_USER.uid]: createEmptyProgress(),
    });

    const { container } = renderWithProviders(<DailyTypesSection phrasesList={list} />, {
      authService,
      remoteRepository,
    });

    const idiomsBtn = await screen.findByRole('button', { name: /Uitdrukkingen \(3\)/i });
    await user.click(idiomsBtn);
    expect(idiomsBtn).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText(nl.settings.dailyTypesCount(6, 9))).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await act(async () => {
      window.dispatchEvent(new Event('pagehide'));
      await Promise.resolve();
    });

    expect(remoteRepository.getSnapshot(SIGNED_IN_USER.uid)?.settings.dailyTypes).toEqual([
      'proverb',
      'saying',
    ]);
  });
});
