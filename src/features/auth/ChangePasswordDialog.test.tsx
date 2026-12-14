import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { InMemoryAuthService } from '@/data/memory/InMemoryAuthService';
import { nl } from '@/i18n/nl';
import { expectNoAxeViolations } from '@/test/a11y';
import { renderWithProviders } from '@/test/renderWithProviders';
import { ChangePasswordDialog } from './ChangePasswordDialog';

describe('ChangePasswordDialog', () => {
  it('validates fields, handles wrong current password, updates password cleanly, and passes axe', async () => {
    const user = userEvent.setup();
    const authService = new InMemoryAuthService({
      initialUser: { uid: 'u-1', email: 'sanne@voorbeeld.nl', displayName: null },
      initialPassword: 'oudwachtwoord',
    });
    const onClose = vi.fn();

    const { container } = renderWithProviders(<ChangePasswordDialog open onClose={onClose} />, {
      authService,
    });

    await expectNoAxeViolations(container);

    // Empty submit triggers client validation
    await user.click(screen.getByRole('button', { name: nl.auth.changePasswordSubmit }));
    expect(screen.getByText(nl.auth.validation.currentPasswordRequired)).toBeInTheDocument();
    expect(screen.getByText(nl.auth.validation.passwordRequired)).toBeInTheDocument();
    expect(screen.getByText(nl.auth.validation.confirmPasswordRequired)).toBeInTheDocument();

    const currentField = screen.getByLabelText(nl.auth.currentPasswordLabel);
    const newField = screen.getByLabelText(nl.auth.newPasswordLabel);
    const confirmField = screen.getByLabelText(nl.auth.confirmNewPasswordLabel);

    // Wrong current password -> server error without closing
    await user.type(currentField, 'verkeerd');
    await user.type(newField, 'nieuwwachtwoord');
    await user.type(confirmField, 'nieuwwachtwoord');
    await user.click(screen.getByRole('button', { name: nl.auth.changePasswordSubmit }));
    expect(await screen.findByText(nl.auth.errors['invalid-credentials'])).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    // Correct current password -> closes dialog, shows toast, and new password works
    await user.clear(currentField);
    await user.type(currentField, 'oudwachtwoord');
    await user.click(screen.getByRole('button', { name: nl.auth.changePasswordSubmit }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(nl.auth.passwordChangedToast)).toBeInTheDocument();

    await authService.signOut();
    expect((await authService.signInWithEmail('sanne@voorbeeld.nl', 'nieuwwachtwoord')).ok).toBe(
      true,
    );
  });
});
