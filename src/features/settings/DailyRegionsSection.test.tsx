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
import { DailyRegionsSection } from './DailyRegionsSection';

const SIGNED_IN_USER: AuthUser = {
  uid: 'u-daily-regions',
  email: 'herkomst@voorbeeld.nl',
  displayName: null,
};

describe('DailyRegionsSection', () => {
  it('starts with neither chip pressed (= all), allows toggling on/off cleanly for guests, and passes axe', async () => {
    const user = userEvent.setup();
    const list = [
      ...makePhrases(4, () => ({ region: 'nl' })),
      ...makePhrases(2, () => ({ region: 'be' })),
    ];

    const { container, repository, unmount } = renderWithProviders(
      <DailyRegionsSection phrasesList={list} />,
      {
        authService: new DisabledAuthService(),
      },
    );

    const nlChip = await screen.findByRole('button', { name: /Nederlands \(4\)/i });
    const beChip = screen.getByRole('button', { name: /Vlaams \(2\)/i });

    expect(nlChip).toHaveAttribute('aria-pressed', 'false');
    expect(beChip).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('status')).toHaveTextContent(nl.settings.dailyRegionsSummaryAll(6));
    await expectNoAxeViolations(container);

    // Select Vlaams -> strictly ['be']
    await user.click(beChip);
    expect(beChip).toHaveAttribute('aria-pressed', 'true');
    expect(nlChip).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('status')).toHaveTextContent(
      nl.settings.dailyRegionsSummarySelected(nl.phraseRegion.be.label, 2, 6),
    );
    await expectNoAxeViolations(container);

    // Click Vlaams again -> deselects cleanly back to [] (no min-1 lock)
    await user.click(beChip);
    expect(beChip).toHaveAttribute('aria-pressed', 'false');
    expect(nlChip).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('status')).toHaveTextContent(nl.settings.dailyRegionsSummaryAll(6));

    // Select Nederlands and flush local persistence
    await user.click(nlChip);
    expect(nlChip).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('status')).toHaveTextContent(
      nl.settings.dailyRegionsSummarySelected(nl.phraseRegion.nl.label, 4, 6),
    );

    unmount();

    await waitFor(async () => {
      const saved = await repository.load();
      expect(saved.settings.dailyRegions).toEqual(['nl']);
    });
  });

  it('syncs dailyRegions to remote account document when signed in', async () => {
    const user = userEvent.setup();
    const list = [
      ...makePhrases(3, () => ({ region: 'nl' })),
      ...makePhrases(2, () => ({ region: 'be' })),
    ];
    const authService = new InMemoryAuthService({ initialUser: SIGNED_IN_USER });
    const remoteRepository = new InMemoryRemoteProgressRepository({
      [SIGNED_IN_USER.uid]: createEmptyProgress(),
    });

    renderWithProviders(<DailyRegionsSection phrasesList={list} />, {
      authService,
      remoteRepository,
    });

    const beChip = await screen.findByRole('button', { name: /Vlaams \(2\)/i });
    await user.click(beChip);
    expect(beChip).toHaveAttribute('aria-pressed', 'true');

    await act(async () => {
      window.dispatchEvent(new Event('pagehide'));
      await Promise.resolve();
    });

    expect(remoteRepository.getSnapshot(SIGNED_IN_USER.uid)?.settings.dailyRegions).toEqual(['be']);
  });
});
