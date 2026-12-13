import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { InMemoryAuthService } from '@/data/memory/InMemoryAuthService';
import { nl } from '@/i18n/nl';
import { expectNoAxeViolations } from '@/test/a11y';
import { renderWithProviders } from '@/test/renderWithProviders';
import { AuthDialog } from './AuthDialog';

describe('AuthDialog', () => {
  it('signs in with Google, closes dialog, and ignores popup-closed without showing an error alert', async () => {
    const user = userEvent.setup();
    const authService = new InMemoryAuthService();
    const onClose = vi.fn();

    authService.failNextWith('popup-closed');

    const { container } = renderWithProviders(<AuthDialog open onClose={onClose} />, {
      authService,
    });

    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: nl.auth.continueWithGoogle }));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: nl.auth.continueWithGoogle }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(authService.getCurrentUser()?.providerId).toBe('google');
    expect(await screen.findByText(nl.auth.signedInToast)).toBeInTheDocument();
  });

  it('validates email/password client-side, toggles password visibility, and shows server errors', async () => {
    const user = userEvent.setup();
    const authService = new InMemoryAuthService();
    const onClose = vi.fn();

    renderWithProviders(<AuthDialog open onClose={onClose} />, { authService });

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

  it('switches between sign-in, register, and password reset modes cleanly with zero axe violations', async () => {
    const user = userEvent.setup();
    const authService = new InMemoryAuthService();
    const onClose = vi.fn();

    const { container } = renderWithProviders(<AuthDialog open onClose={onClose} />, {
      authService,
    });

    // Switch to register mode
    await user.click(screen.getByRole('button', { name: nl.auth.switchToRegister }));
    expect(screen.getByRole('heading', { name: nl.auth.dialogRegisterTitle })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    // Short password fails client validation
    await user.type(screen.getByLabelText(nl.auth.emailLabel), 'sanne@voorbeeld.nl');
    await user.type(screen.getByLabelText(nl.auth.passwordLabel), 'kort');
    await user.click(screen.getByRole('button', { name: nl.auth.submitRegister }));
    expect(screen.getByText(nl.auth.validation.passwordTooShort)).toBeInTheDocument();

    // Switch back to sign-in, then to password reset mode
    await user.click(screen.getByRole('button', { name: nl.auth.switchToSignIn }));
    expect(screen.getByRole('heading', { name: nl.auth.dialogSignInTitle })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: nl.auth.forgotPassword }));
    expect(screen.getByRole('heading', { name: nl.auth.dialogResetTitle })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    // Email is preserved from previous input -> submit password reset
    await user.click(screen.getByRole('button', { name: nl.auth.submitReset }));
    expect(await screen.findByText(nl.auth.resetSent)).toBeInTheDocument();
    expect(authService.calls).toContain('sendPasswordReset:sanne@voorbeeld.nl');
  });
});
