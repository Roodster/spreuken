import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { DisabledAuthService } from '@/data/local/DisabledAuthService';
import { InMemoryAuthService } from '@/data/memory/InMemoryAuthService';
import type { AuthUser } from '@/domain/auth';
import { completeDaily, createEmptyProgress, setKnown, toggleFavorite } from '@/domain/progress';
import { nl } from '@/i18n/nl';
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

    // Open destructive reset dialog and confirm
    await user.click(screen.getByRole('button', { name: nl.settings.resetButton }));
    expect(screen.getByRole('dialog', { name: nl.settings.resetTitle })).toHaveAttribute('open');
    await user.click(screen.getByRole('button', { name: nl.settings.resetConfirm }));

    expect(await screen.findByText(nl.settings.knownOf(0, 4))).toBeInTheDocument();
    expect(screen.getByText(nl.settings.favorites(0))).toBeInTheDocument();
    expect(screen.getByText(nl.settings.longestStreak(0))).toBeInTheDocument();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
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

  it('renders loading skeletons while auth state is loading', async () => {
    const authService = new InMemoryAuthService({ deferInitialEmit: true });
    const { container } = renderWithProviders(<SettingsPage phrasesList={makePhrases(2)} />, {
      authService,
    });

    expect(await screen.findByText(nl.settings.knownOf(0, 2))).toBeInTheDocument();
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('supports signing in from signed-out state and signing out with toast feedback', async () => {
    const user = userEvent.setup();
    const authService = new InMemoryAuthService();

    const { container } = renderWithProviders(<SettingsPage phrasesList={makePhrases(2)} />, {
      authService,
    });

    expect(await screen.findByText(nl.auth.signedOutDescription)).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: nl.auth.signInButton }));
    expect(screen.getByRole('dialog', { name: nl.auth.dialogSignInTitle })).toHaveAttribute('open');

    await user.click(screen.getByRole('button', { name: nl.auth.continueWithGoogle }));

    expect(await screen.findByText('Jan Jansen')).toBeInTheDocument();
    expect(screen.getByText('jan@voorbeeld.nl')).toBeInTheDocument();
    expect(screen.getByText(nl.auth.providerGoogle)).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: nl.auth.signOutButton }));
    expect(await screen.findByText(nl.auth.signedOutToast)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nl.auth.signInButton })).toBeInTheDocument();
  });

  it('handles requires-recent-login error and completes destructive account deletion', async () => {
    const user = userEvent.setup();
    const initialUser: AuthUser = {
      uid: 'u-del',
      email: 'sanne@voorbeeld.nl',
      displayName: null,
      providerId: 'password',
    };
    const authService = new InMemoryAuthService({ initialUser });

    const { container } = renderWithProviders(<SettingsPage phrasesList={makePhrases(2)} />, {
      authService,
    });

    expect(await screen.findByText('sanne@voorbeeld.nl')).toBeInTheDocument();
    expect(screen.getByText(nl.auth.providerPassword)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: nl.auth.deleteAccountButton }));
    expect(screen.getByRole('dialog', { name: nl.auth.deleteTitle })).toHaveAttribute('open');
    await expectNoAxeViolations(container);

    authService.failNextWith('requires-recent-login');
    await user.click(screen.getByRole('button', { name: nl.auth.deleteConfirm }));
    expect(await screen.findByText(nl.auth.errors['requires-recent-login'])).toBeInTheDocument();

    // Retry succeeds
    await user.click(screen.getByRole('button', { name: nl.auth.deleteConfirm }));
    expect(await screen.findByText(nl.auth.accountDeletedToast)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nl.auth.signInButton })).toBeInTheDocument();
  });
});
