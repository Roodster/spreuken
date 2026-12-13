import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('R05 account & authentication journeys', () => {
  test('Google sign-in persists across reload and signs out cleanly', async ({ page }) => {
    await page.goto('/instellingen');

    await expect(page.getByRole('heading', { name: 'Account' })).toBeVisible();
    const signInBtn = page.getByRole('button', { name: 'Inloggen' });
    await expect(signInBtn).toBeVisible();

    await signInBtn.click();
    const dialog = page.getByRole('dialog', { name: 'Inloggen' });
    await expect(dialog).toBeVisible();

    await dialog.getByRole('button', { name: 'Doorgaan met Google' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('Testgebruiker')).toBeVisible();
    await expect(page.getByText('gebruiker@voorbeeld.nl')).toBeVisible();
    await expect(page.getByText('Google', { exact: true })).toBeVisible();

    // Reload preserves signed-in state via sessionStorage mock adapter
    await page.reload();
    await expect(page.getByText('Testgebruiker')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Uitloggen' })).toBeVisible();

    // Sign out returns to guest state
    await page.getByRole('button', { name: 'Uitloggen' }).click();
    await expect(page.getByText('Je bent uitgelogd.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Inloggen' })).toBeVisible();
  });

  test('Email registration validates short password, creates account, and deletes via confirmation dialog', async ({
    page,
  }) => {
    await page.goto('/instellingen');

    await page.getByRole('button', { name: 'Inloggen' }).click();
    const authDialog = page.getByRole('dialog', { name: 'Inloggen' });
    await authDialog.getByRole('button', { name: 'Nog geen account? Maak er een aan' }).click();

    const registerDialog = page.getByRole('dialog', { name: 'Account aanmaken' });
    await expect(registerDialog).toBeVisible();

    const emailField = registerDialog.getByLabel('E-mailadres', { exact: true });
    const passwordField = registerDialog.getByLabel('Wachtwoord', { exact: true });
    await emailField.fill('sanne@voorbeeld.nl');
    await passwordField.fill('kort');
    await registerDialog.getByRole('button', { name: 'Account aanmaken' }).click();

    await expect(
      registerDialog.getByText('Gebruik minimaal 8 tekens voor je wachtwoord.'),
    ).toBeVisible();
    await expect(passwordField).toHaveAttribute('aria-invalid', 'true');

    // Fix password and toggle visibility check
    await passwordField.fill('geheim1234');
    const showBtn = registerDialog.getByRole('button', { name: 'Wachtwoord tonen' });
    await showBtn.click();
    await expect(passwordField).toHaveAttribute('type', 'text');

    await registerDialog.getByRole('button', { name: 'Account aanmaken' }).click();
    await expect(registerDialog).toBeHidden();
    await expect(page.getByText('Je account is aangemaakt.')).toBeVisible();
    await expect(page.getByText('sanne@voorbeeld.nl')).toBeVisible();
    await expect(page.getByText('E-mail', { exact: true })).toBeVisible();

    // Delete account via destructive dialog
    await page.getByRole('button', { name: 'Account verwijderen' }).click();
    const deleteDialog = page.getByRole('dialog', { name: 'Account verwijderen?' });
    await expect(deleteDialog).toBeVisible();

    await deleteDialog.getByRole('button', { name: 'Ja, verwijder account' }).click();
    await expect(deleteDialog).toBeHidden();
    await expect(page.getByText('Je account is verwijderd.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Inloggen' })).toBeVisible();
  });

  test('Password reset flow displays neutral confirmation message', async ({ page }) => {
    await page.goto('/instellingen');

    await page.getByRole('button', { name: 'Inloggen' }).click();
    const dialog = page.getByRole('dialog', { name: 'Inloggen' });
    await dialog.getByRole('button', { name: 'Wachtwoord vergeten?' }).click();

    const resetDialog = page.getByRole('dialog', { name: 'Wachtwoord herstellen' });
    await expect(resetDialog).toBeVisible();

    await resetDialog.getByLabel('E-mailadres').fill('jan@voorbeeld.nl');
    await resetDialog.getByRole('button', { name: 'Verstuur herstellink' }).click();

    await expect(
      resetDialog.getByText(
        'Als dit e-mailadres bekend is, ontvang je zo een e-mail om je wachtwoord opnieuw in te stellen.',
      ),
    ).toBeVisible();
  });

  test('Zero Axe WCAG violations on /instellingen and inside AuthDialog & DeleteAccountDialog in light & dark modes', async ({
    page,
  }) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.goto('/instellingen');
      await expect(page.getByRole('heading', { name: 'Account' })).toBeVisible();

      const settingsScan = await new AxeBuilder({ page }).analyze();
      expect(
        settingsScan.violations,
        `Settings violations (${colorScheme}): ${JSON.stringify(settingsScan.violations)}`,
      ).toEqual([]);

      // Open AuthDialog and scan
      await page.getByRole('button', { name: 'Inloggen' }).click();
      const authDialog = page.getByRole('dialog', { name: 'Inloggen' });
      await expect(authDialog).toBeVisible();

      const authDialogScan = await new AxeBuilder({ page }).analyze();
      expect(
        authDialogScan.violations,
        `AuthDialog violations (${colorScheme}): ${JSON.stringify(authDialogScan.violations)}`,
      ).toEqual([]);

      // Sign in with Google and open DeleteAccountDialog to scan
      await authDialog.getByRole('button', { name: 'Doorgaan met Google' }).click();
      await expect(page.getByRole('button', { name: 'Account verwijderen' })).toBeVisible();

      await page.getByRole('button', { name: 'Account verwijderen' }).click();
      const deleteDialog = page.getByRole('dialog', { name: 'Account verwijderen?' });
      await expect(deleteDialog).toBeVisible();

      const deleteDialogScan = await new AxeBuilder({ page }).analyze();
      expect(
        deleteDialogScan.violations,
        `DeleteAccountDialog violations (${colorScheme}): ${JSON.stringify(deleteDialogScan.violations)}`,
      ).toEqual([]);

      // Clean up session before next color scheme iteration
      await deleteDialog.getByRole('button', { name: 'Ja, verwijder account' }).click();
      await expect(page.getByRole('button', { name: 'Inloggen' })).toBeVisible();
    }
  });
});
