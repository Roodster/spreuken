import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DisabledAuthService } from '@/data/local/DisabledAuthService';
import { InMemoryAuthService } from '@/data/memory/InMemoryAuthService';
import { nl } from '@/i18n/nl';
import { expectNoAxeViolations } from '@/test/a11y';
import { renderWithProviders } from '@/test/renderWithProviders';
import { AccountActionPage } from './AccountActionPage';

describe('AccountActionPage', () => {
  it('shows local-only notice when auth is disabled', async () => {
    const { container } = renderWithProviders(<AccountActionPage />, {
      authService: new DisabledAuthService(),
      initialEntries: ['/account/actie?mode=resetPassword&oobCode=abc'],
    });

    expect(screen.getByText(nl.auth.localOnlyNotice)).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('renders invalid-link state when query parameters are missing or unsupported', async () => {
    const authService = new InMemoryAuthService();
    const { container } = renderWithProviders(<AccountActionPage />, {
      authService,
      initialEntries: ['/account/actie?mode=verifyEmail&oobCode=abc'],
    });

    expect(screen.getByText(nl.auth.actionInvalidLink)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nl.auth.goToSettings })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('renders expired-link state when verifyPasswordResetCode rejects the code', async () => {
    const authService = new InMemoryAuthService();
    authService.failNextWith('expired-action-code');

    const { container } = renderWithProviders(<AccountActionPage />, {
      authService,
      initialEntries: ['/account/actie?mode=resetPassword&oobCode=expired-code'],
    });

    expect(await screen.findByText(nl.auth.actionExpiredLink)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nl.auth.goToSettings })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('verifies a valid code, validates new password fields, saves the new password, and renders success', async () => {
    const user = userEvent.setup();
    const authService = new InMemoryAuthService();
    authService.seedAccount('jan@voorbeeld.nl', 'oudwachtwoord');
    authService.seedResetCode('geldig-123', 'jan@voorbeeld.nl');

    const { container } = renderWithProviders(<AccountActionPage />, {
      authService,
      initialEntries: ['/account/actie?mode=resetPassword&oobCode=geldig-123'],
    });

    expect(await screen.findByText(nl.auth.actionForEmail('jan@voorbeeld.nl'))).toBeInTheDocument();
    await expectNoAxeViolations(container);

    const newField = screen.getByLabelText(nl.auth.newPasswordLabel);
    const confirmField = screen.getByLabelText(nl.auth.confirmNewPasswordLabel);

    // Mismatch fails client validation
    await user.type(newField, 'nieuw1234');
    await user.type(confirmField, 'anders123');
    await user.click(screen.getByRole('button', { name: nl.auth.actionSubmit }));
    expect(screen.getByText(nl.auth.validation.passwordMismatch)).toBeInTheDocument();

    // Matching password completes reset
    await user.clear(confirmField);
    await user.type(confirmField, 'nieuw1234');
    await user.click(screen.getByRole('button', { name: nl.auth.actionSubmit }));

    expect(await screen.findByText(nl.auth.actionSuccess)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nl.auth.goToSignIn })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    // Old password rejected, new password works
    expect(await authService.signInWithEmail('jan@voorbeeld.nl', 'oudwachtwoord')).toEqual({
      ok: false,
      code: 'invalid-credentials',
    });
    expect((await authService.signInWithEmail('jan@voorbeeld.nl', 'nieuw1234')).ok).toBe(true);
  });
});
