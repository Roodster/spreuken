import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { InMemoryAuthService } from '@/data/memory/InMemoryAuthService';
import { nl } from '@/i18n/nl';
import { expectNoAxeViolations } from '@/test/a11y';
import { renderWithProviders } from '@/test/renderWithProviders';
import { AuthDialog } from './AuthDialog';

describe('AuthDialog', () => {
  it('renders Email & Password sign-in only (zero Google buttons), validates inputs, and toggles password visibility', async () => {
    const user = userEvent.setup();
    const authService = new InMemoryAuthService();
    const onClose = vi.fn();

    const { container } = renderWithProviders(<AuthDialog open onClose={onClose} />, {
      authService,
    });

    expect(screen.queryByRole('button', { name: /google/i })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: nl.auth.submitSignIn }));

    const emailInput = screen.getByLabelText(nl.auth.emailLabel);
    const passwordInput = screen.getByLabelText(nl.auth.passwordLabel);
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
    expect(passwordInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getAllByRole('alert')).toHaveLength(2);
    expect(screen.getByText(nl.auth.validation.emailRequired)).toBeInTheDocument();
    expect(screen.getByText(nl.auth.validation.passwordRequired)).toBeInTheDocument();

    // Toggle password visibility
    const toggleBtn = screen.getByRole('button', { name: nl.auth.showPassword });
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');
    expect(passwordInput).toHaveAttribute('type', 'password');

    await user.click(toggleBtn);
    const hideBtn = screen.getByRole('button', { name: nl.auth.hidePassword });
    expect(hideBtn).toHaveAttribute('aria-pressed', 'true');
    expect(passwordInput).toHaveAttribute('type', 'text');

    // Submit unknown credentials -> server error banner
    await user.type(emailInput, 'jan@voorbeeld.nl');
    await user.type(passwordInput, 'verkeerdwachtwoord');
    await user.click(screen.getByRole('button', { name: nl.auth.submitSignIn }));

    expect(await screen.findByText(nl.auth.errors['invalid-credentials'])).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('validates registration password match, offers quick switch on duplicate email, and creates account cleanly', async () => {
    const user = userEvent.setup();
    const authService = new InMemoryAuthService();
    authService.seedAccount('bestaat@voorbeeld.nl', 'geheim1234');
    const onClose = vi.fn();

    const { container } = renderWithProviders(<AuthDialog open onClose={onClose} />, {
      authService,
    });

    await user.click(screen.getByRole('button', { name: nl.auth.switchToRegister }));
    expect(screen.getByRole('heading', { name: nl.auth.dialogRegisterTitle })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    const emailInput = screen.getByLabelText(nl.auth.emailLabel);
    const passwordInput = screen.getByLabelText(nl.auth.passwordLabel);
    const confirmInput = screen.getByLabelText(nl.auth.confirmPasswordLabel);

    // Mismatched passwords fail client validation
    await user.type(emailInput, 'bestaat@voorbeeld.nl');
    await user.type(passwordInput, 'nieuw1234');
    await user.type(confirmInput, 'anders123');
    await user.click(screen.getByRole('button', { name: nl.auth.submitRegister }));
    expect(screen.getByText(nl.auth.validation.passwordMismatch)).toBeInTheDocument();

    // Fix confirmation -> duplicate email offers quick switch to sign-in with email preserved
    await user.clear(confirmInput);
    await user.type(confirmInput, 'nieuw1234');
    await user.click(screen.getByRole('button', { name: nl.auth.submitRegister }));
    expect(await screen.findByText(nl.auth.errors['email-already-in-use'])).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: nl.auth.switchToSignInWithEmail }));
    expect(screen.getByRole('heading', { name: nl.auth.dialogSignInTitle })).toBeInTheDocument();
    expect(screen.getByLabelText(nl.auth.emailLabel)).toHaveValue('bestaat@voorbeeld.nl');

    // Switch back to register with a brand new email and complete registration
    await user.click(screen.getByRole('button', { name: nl.auth.switchToRegister }));
    const newEmailInput = screen.getByLabelText(nl.auth.emailLabel);
    await user.clear(newEmailInput);
    await user.type(newEmailInput, 'nieuw@voorbeeld.nl');
    await user.type(screen.getByLabelText(nl.auth.passwordLabel), 'geheim1234');
    await user.type(screen.getByLabelText(nl.auth.confirmPasswordLabel), 'geheim1234');
    await user.click(screen.getByRole('button', { name: nl.auth.submitRegister }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(authService.getCurrentUser()?.email).toBe('nieuw@voorbeeld.nl');
    expect(await screen.findByText(nl.auth.accountCreatedToast)).toBeInTheDocument();
  });

  it('shows spam guidance on password reset and clears success banner immediately when editing email', async () => {
    const user = userEvent.setup();
    const authService = new InMemoryAuthService({ isMock: true });
    const onClose = vi.fn();

    const { container } = renderWithProviders(<AuthDialog open onClose={onClose} />, {
      authService,
    });

    expect(screen.getByText(nl.auth.mockModeBadge)).toBeInTheDocument();
    expect(screen.getByText(nl.auth.mockModeNotice)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: nl.auth.forgotPassword }));
    expect(screen.getByRole('heading', { name: nl.auth.dialogResetTitle })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    const emailInput = screen.getByLabelText(nl.auth.emailLabel);
    await user.type(emailInput, 'sanne@voorbeeld.nl');
    await user.click(screen.getByRole('button', { name: nl.auth.submitReset }));

    expect(await screen.findByText(nl.auth.resetSent)).toBeInTheDocument();
    expect(screen.getByText(nl.auth.resetSentHint)).toBeInTheDocument();
    expect(authService.calls).toContain('sendPasswordReset:sanne@voorbeeld.nl');

    // Editing email immediately clears the success banner and error on retry never overlaps success
    await user.type(emailInput, 'x');
    expect(screen.queryByText(nl.auth.resetSent)).not.toBeInTheDocument();

    authService.failNextWith('too-many-requests');
    await user.click(screen.getByRole('button', { name: nl.auth.submitReset }));
    expect(await screen.findByText(nl.auth.errors['too-many-requests'])).toBeInTheDocument();
    expect(screen.queryByText(nl.auth.resetSent)).not.toBeInTheDocument();
  });
});
