import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DisabledAuthService } from '@/data/local/DisabledAuthService';
import { InMemoryAuthService } from '@/data/memory/InMemoryAuthService';
import { InMemoryProgressRepository } from '@/data/memory/InMemoryProgressRepository';
import { InMemoryRemoteProgressRepository } from '@/data/memory/InMemoryRemoteProgressRepository';
import type { AuthUser } from '@/domain/auth';
import {
  completeDaily,
  createEmptyProgress,
  setDailyRegions,
  setDailyTypes,
  setKnown,
  setPracticeCount,
  setTheme,
  toggleFavorite,
} from '@/domain/progress';
import { SyncStatusIndicator } from '@/features/auth/SyncStatusIndicator';
import { nl } from '@/i18n/nl';
import { logger } from '@/lib/logger';
import { expectNoAxeViolations } from '@/test/a11y';
import { makePhrases } from '@/test/factories';
import { renderWithProviders } from '@/test/renderWithProviders';
import { SettingsPage } from './SettingsPage';

describe('SettingsPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('displays progress stats, syncs theme changes, and resets progress via destructive dialog', async () => {
    const user = userEvent.setup();
    const list = makePhrases(4);
    const first = list[0];
    const second = list[1];
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    if (!first || !second) {
      return;
    }

    let progress = createEmptyProgress();
    progress = setKnown(progress, first.id, true);
    progress = setKnown(progress, 'deleted-old-id', true); // ignored by countKnown
    progress = toggleFavorite(progress, second.id);
    progress = completeDaily(progress, '2026-06-14');
    progress = completeDaily(progress, '2026-06-15');

    const { container } = renderWithProviders(<SettingsPage phrasesList={list} />, {
      initialProgress: progress,
    });

    expect(await screen.findByText(nl.settings.knownOf(1, 4))).toBeInTheDocument();
    expect(screen.getByText(nl.settings.favorites(1))).toBeInTheDocument();
    expect(screen.getByText(nl.settings.longestStreak(2))).toBeInTheDocument();
    expect(screen.getByText(nl.settings.version(__APP_VERSION__))).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('radio', { name: nl.theme.dark }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(window.localStorage.getItem('spreuken:theme')).toBe('dark');

    // Restrict daily regions and daily types before resetting progress
    const beChip = screen.getByRole('button', { name: /^Vlaams/ });
    await user.click(beChip);
    expect(beChip).toHaveAttribute('aria-pressed', 'true');
    const proverbsChip = screen.getByRole('button', { name: /^Spreekwoorden/ });
    await user.click(proverbsChip);
    expect(proverbsChip).toHaveAttribute('aria-pressed', 'false');

    // Open destructive reset dialog and confirm
    await user.click(screen.getByRole('button', { name: nl.settings.resetButton }));
    expect(screen.getByRole('dialog', { name: nl.settings.resetTitle })).toHaveAttribute('open');
    expect(screen.getByText(nl.settings.resetConfirmText)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: nl.settings.resetConfirm }));

    expect(await screen.findByText(nl.settings.knownOf(0, 4))).toBeInTheDocument();
    expect(screen.getByText(nl.settings.favorites(0))).toBeInTheDocument();
    expect(screen.getByText(nl.settings.longestStreak(0))).toBeInTheDocument();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(beChip).toHaveAttribute('aria-pressed', 'true');
    expect(proverbsChip).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText(nl.settings.resetSuccess)).toBeInTheDocument();
  });

  it('renders local-only Account notice when auth is disabled', async () => {
    const { container } = renderWithProviders(<SettingsPage phrasesList={makePhrases(2)} />, {
      authService: new DisabledAuthService(),
    });

    expect(await screen.findByText(nl.auth.localOnlyNotice)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: nl.auth.signInButton })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('displays demo-mode badge and notice when authService.isMock is true', async () => {
    const authService = new InMemoryAuthService({ isMock: true });
    const { container } = renderWithProviders(<SettingsPage phrasesList={makePhrases(2)} />, {
      authService,
    });

    expect(await screen.findByText(nl.auth.mockModeBadge)).toBeInTheDocument();
    expect(screen.getByText(nl.auth.mockModeNotice)).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('renders loading skeletons while auth state is loading', async () => {
    const authService = new InMemoryAuthService({ deferInitialEmit: true });
    const { container } = renderWithProviders(<SettingsPage phrasesList={makePhrases(2)} />, {
      authService,
    });

    expect(await screen.findByText(nl.settings.knownOf(0, 2))).toBeInTheDocument();
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('supports signing in with email/password and signing out with toast feedback', async () => {
    const user = userEvent.setup();
    const authService = new InMemoryAuthService();
    authService.seedAccount('jan@voorbeeld.nl', 'geheim1234');

    const { container } = renderWithProviders(<SettingsPage phrasesList={makePhrases(2)} />, {
      authService,
    });

    expect(await screen.findByText(nl.auth.signedOutDescription)).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: nl.auth.signInButton }));
    const dialog = screen.getByRole('dialog', { name: nl.auth.dialogSignInTitle });
    expect(dialog).toHaveAttribute('open');
    expect(screen.queryByRole('button', { name: /google/i })).not.toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(nl.auth.emailLabel), 'jan@voorbeeld.nl');
    await user.type(within(dialog).getByLabelText(nl.auth.passwordLabel), 'geheim1234');
    await user.click(within(dialog).getByRole('button', { name: nl.auth.submitSignIn }));

    expect(await screen.findByText('jan@voorbeeld.nl')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nl.auth.changePasswordButton })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: nl.auth.signOutButton }));
    expect(await screen.findByText(nl.auth.signedOutToast)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nl.auth.signInButton })).toBeInTheDocument();
  });

  it('requires current password before deleting account, keeping data intact on wrong password', async () => {
    const user = userEvent.setup();
    const list = makePhrases(2);
    const first = list[0];
    expect(first).toBeDefined();
    if (!first) {
      return;
    }

    const initialUser: AuthUser = {
      uid: 'u-del',
      email: 'sanne@voorbeeld.nl',
      displayName: null,
    };
    const authService = new InMemoryAuthService({
      initialUser,
      initialPassword: 'juistwachtwoord',
    });
    const remoteRepository = new InMemoryRemoteProgressRepository({
      'u-del': setKnown(createEmptyProgress(), first.id, true),
    });

    const { container } = renderWithProviders(<SettingsPage phrasesList={list} />, {
      authService,
      remoteRepository,
    });

    expect(await screen.findByText('sanne@voorbeeld.nl')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: nl.auth.deleteAccountButton }));
    expect(screen.getByRole('dialog', { name: nl.auth.deleteTitle })).toHaveAttribute('open');
    await expectNoAxeViolations(container);

    // Wrong password rejects and keeps cloud progress intact
    const passwordField = screen.getByLabelText(nl.auth.currentPasswordLabel);
    await user.type(passwordField, 'verkeerdwachtwoord');
    await user.click(screen.getByRole('button', { name: nl.auth.deleteConfirm }));
    expect(await screen.findByText(nl.auth.errors['invalid-credentials'])).toBeInTheDocument();
    expect(remoteRepository.getSnapshot('u-del')?.known).toEqual([first.id]);

    // Correct password deletes cloud progress and account
    await user.clear(passwordField);
    await user.type(passwordField, 'juistwachtwoord');
    await user.click(screen.getByRole('button', { name: nl.auth.deleteConfirm }));
    expect(await screen.findByText(nl.auth.accountDeletedToast)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nl.auth.signInButton })).toBeInTheDocument();
    expect(remoteRepository.getSnapshot('u-del')).toBeNull();
  });

  it('displays account-aware reset copy, sync status, and retry recovery when signed in with cloud sync', async () => {
    const user = userEvent.setup();
    vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    const list = makePhrases(3);
    const first = list[0];
    expect(first).toBeDefined();
    if (!first) {
      return;
    }

    const initialUser: AuthUser = {
      uid: 'uid-sync-1',
      email: 'sync@voorbeeld.nl',
      displayName: 'Sync Gebruiker',
    };
    let remoteDoc = createEmptyProgress();
    remoteDoc = setKnown(remoteDoc, first.id, true);
    remoteDoc = setTheme(remoteDoc, 'dark');
    remoteDoc = setPracticeCount(remoteDoc, 20, '2026-06-15T09:00:00.000Z');
    remoteDoc = setDailyTypes(remoteDoc, ['saying', 'idiom'], '2026-06-15T09:05:00.000Z');
    remoteDoc = setDailyRegions(remoteDoc, ['be'], '2026-06-15T09:06:00.000Z');

    const authService = new InMemoryAuthService({ initialUser });
    const remoteRepository = new InMemoryRemoteProgressRepository({ 'uid-sync-1': remoteDoc });

    const { container } = renderWithProviders(<SettingsPage phrasesList={list} />, {
      authService,
      remoteRepository,
    });

    expect(await screen.findByText(nl.sync.synced)).toBeInTheDocument();
    expect(screen.getByText(nl.settings.resetDescriptionSynced)).toBeInTheDocument();
    expect(screen.getByText(nl.settings.knownOf(1, 3))).toBeInTheDocument();
    await expectNoAxeViolations(container);

    // Open reset dialog and verify account-aware copy, preserving theme and practiceCount
    await user.click(screen.getByRole('button', { name: nl.settings.resetButton }));
    expect(screen.getByText(nl.settings.resetConfirmTextSynced)).toBeInTheDocument();

    remoteRepository.failNextSave(new Error('Simulated network hiccup'));
    await user.click(screen.getByRole('button', { name: nl.settings.resetConfirm }));
    expect(await screen.findByText(nl.settings.knownOf(0, 3))).toBeInTheDocument();

    // Flush debounced cloud save via pagehide to hit the error state immediately
    await act(async () => {
      window.dispatchEvent(new Event('pagehide'));
      await Promise.resolve();
    });

    expect(await screen.findByText(nl.sync.error)).toBeInTheDocument();
    const retryBtn = screen.getByRole('button', { name: nl.sync.retry });
    await expectNoAxeViolations(container);

    // Clicking retry syncs cleanly and preserves theme + practiceCount in remote
    await user.click(retryBtn);
    expect(await screen.findByText(nl.sync.synced)).toBeInTheDocument();
    expect(remoteRepository.getSnapshot('uid-sync-1')?.known).toEqual([]);
    expect(remoteRepository.getSnapshot('uid-sync-1')?.settings).toEqual({
      theme: 'dark',
      practiceCount: 20,
      dailyTypes: ['saying', 'idiom'],
      dailyRegions: ['be'],
    });
  });

  it('renders synced, syncing, offline, and error states cleanly in SyncStatusIndicator with zero axe violations', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    for (const status of ['synced', 'syncing', 'offline', 'error'] as const) {
      const { container, unmount } = render(
        <SyncStatusIndicator syncStatus={status} onRetry={onRetry} />,
      );

      expect(screen.getByText(nl.sync[status])).toBeInTheDocument();
      if (status === 'error') {
        await user.click(screen.getByRole('button', { name: nl.sync.retry }));
        expect(onRetry).toHaveBeenCalledTimes(1);
      }
      await expectNoAxeViolations(container);
      unmount();
    }
  });

  it('keeps Settings and Account accessible and shows inline retry when progress loading fails', async () => {
    const user = userEvent.setup();
    vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    const repository = new InMemoryProgressRepository();
    repository.failNextLoad(new Error('Simulated progress read failure'));

    const { container } = renderWithProviders(<SettingsPage phrasesList={makePhrases(2)} />, {
      repository,
    });

    expect((await screen.findAllByText(nl.errors.text)).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('heading', { level: 1, name: nl.settings.title })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: nl.auth.heading })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: nl.common.retry }));
    expect(await screen.findByText(nl.settings.knownOf(0, 2))).toBeInTheDocument();
  });
});
