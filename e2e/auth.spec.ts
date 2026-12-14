import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function registerAccount(page: Page, email: string, password: string): Promise<void> {
  await page.getByRole('button', { name: 'Inloggen' }).click();
  const signInDialog = page.getByRole('dialog', { name: 'Inloggen' });
  await expect(signInDialog).toBeVisible();
  await expect(signInDialog.getByRole('button', { name: /google/i })).toHaveCount(0);

  await signInDialog.getByRole('button', { name: 'Nog geen account? Maak er een aan' }).click();
  const registerDialog = page.getByRole('dialog', { name: 'Account aanmaken' });
  await expect(registerDialog).toBeVisible();

  await registerDialog.getByLabel('E-mailadres', { exact: true }).fill(email);
  await registerDialog.getByLabel('Wachtwoord', { exact: true }).fill(password);
  await registerDialog.getByLabel('Herhaal wachtwoord', { exact: true }).fill(password);
  await registerDialog.getByRole('button', { name: 'Account aanmaken' }).click();
  await expect(registerDialog).toBeHidden();
}

async function signInWithEmail(page: Page, email: string, password: string): Promise<void> {
  await page.getByRole('button', { name: 'Inloggen' }).click();
  const dialog = page.getByRole('dialog', { name: 'Inloggen' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('E-mailadres', { exact: true }).fill(email);
  await dialog.getByLabel('Wachtwoord', { exact: true }).fill(password);
  await dialog.getByRole('button', { name: 'Inloggen' }).click();
}

test.describe('R05b email & password accounts and password recovery', () => {
  test('registers with validation, persists across reload, signs out, and signs back in with email & password', async ({
    page,
  }) => {
    await page.goto('/instellingen');
    await expect(page.getByRole('heading', { name: 'Account' })).toBeVisible();
    await expect(page.getByText('Demo-modus (lokaal)')).toBeVisible();

    await page.getByRole('button', { name: 'Inloggen' }).click();
    const authDialog = page.getByRole('dialog', { name: 'Inloggen' });
    await expect(authDialog.getByRole('button', { name: /google/i })).toHaveCount(0);
    await authDialog.getByRole('button', { name: 'Nog geen account? Maak er een aan' }).click();

    const registerDialog = page.getByRole('dialog', { name: 'Account aanmaken' });
    const emailField = registerDialog.getByLabel('E-mailadres', { exact: true });
    const passwordField = registerDialog.getByLabel('Wachtwoord', { exact: true });
    const confirmField = registerDialog.getByLabel('Herhaal wachtwoord', { exact: true });

    // Short password + mismatch validation
    await emailField.fill('sanne@voorbeeld.nl');
    await passwordField.fill('kort');
    await confirmField.fill('anders');
    await registerDialog.getByRole('button', { name: 'Account aanmaken' }).click();

    await expect(
      registerDialog.getByText('Gebruik minimaal 8 tekens voor je wachtwoord.'),
    ).toBeVisible();
    await expect(registerDialog.getByText('De wachtwoorden komen niet overeen.')).toBeVisible();
    await expect(passwordField).toHaveAttribute('aria-invalid', 'true');

    // Fix password, check visibility toggle, and register
    await passwordField.fill('geheim1234');
    await confirmField.fill('geheim1234');
    await registerDialog.getByRole('button', { name: 'Wachtwoord tonen' }).first().click();
    await expect(passwordField).toHaveAttribute('type', 'text');

    await registerDialog.getByRole('button', { name: 'Account aanmaken' }).click();
    await expect(registerDialog).toBeHidden();
    await expect(page.getByText('Je account is aangemaakt.')).toBeVisible();
    await expect(page.getByText('sanne@voorbeeld.nl')).toBeVisible();

    // Reload preserves signed-in state
    await page.reload();
    await expect(page.getByText('sanne@voorbeeld.nl')).toBeVisible();

    // Sign out and sign back in with email & password
    await page.getByRole('button', { name: 'Uitloggen' }).click();
    await expect(page.getByText('Je bent uitgelogd.')).toBeVisible();

    await signInWithEmail(page, 'sanne@voorbeeld.nl', 'geheim1234');
    await expect(page.getByRole('dialog', { name: 'Inloggen' })).toBeHidden();
    await expect(page.getByText('sanne@voorbeeld.nl')).toBeVisible();
  });

  test('completes end-to-end password recovery via /account/actie and rejects the old password', async ({
    page,
  }) => {
    await page.goto('/instellingen');
    await registerAccount(page, 'herstel@voorbeeld.nl', 'oudwachtwoord');
    await page.getByRole('button', { name: 'Uitloggen' }).click();
    await expect(page.getByRole('button', { name: 'Inloggen' })).toBeVisible();

    // Request password reset link
    await page.getByRole('button', { name: 'Inloggen' }).click();
    await page
      .getByRole('dialog', { name: 'Inloggen' })
      .getByRole('button', { name: 'Wachtwoord vergeten?' })
      .click();

    const resetDialog = page.getByRole('dialog', { name: 'Wachtwoord herstellen' });
    await resetDialog.getByLabel('E-mailadres', { exact: true }).fill('herstel@voorbeeld.nl');
    await resetDialog.getByRole('button', { name: 'Verstuur herstellink' }).click();

    await expect(
      resetDialog.getByText(
        'Als dit e-mailadres bekend is, ontvang je zo een e-mail om je wachtwoord opnieuw in te stellen.',
      ),
    ).toBeVisible();
    await expect(
      resetDialog.getByText('Geen e-mail gezien? Controleer ook je ongewenste e-mail (spam).'),
    ).toBeVisible();

    // Visit in-app password recovery route with mock oobCode
    await page.goto('/account/actie?mode=resetPassword&oobCode=mock-reset-herstel@voorbeeld.nl');
    await expect(
      page.getByText('Kies een nieuw wachtwoord voor herstel@voorbeeld.nl.'),
    ).toBeVisible();

    await page.getByLabel('Nieuw wachtwoord', { exact: true }).fill('nieuwwachtwoord');
    await page.getByLabel('Herhaal nieuw wachtwoord', { exact: true }).fill('nieuwwachtwoord');
    await page.getByRole('button', { name: 'Nieuw wachtwoord opslaan' }).click();

    await expect(
      page.getByText(
        'Je wachtwoord is opnieuw ingesteld. Je kunt nu inloggen met je nieuwe wachtwoord.',
      ),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Ga naar inloggen' }).click();
    await expect(page).toHaveURL(/\/instellingen$/);

    // Old password rejected, new password accepted
    await signInWithEmail(page, 'herstel@voorbeeld.nl', 'oudwachtwoord');
    const dialog = page.getByRole('dialog', { name: 'Inloggen' });
    await expect(dialog.getByText('E-mailadres of wachtwoord klopt niet.')).toBeVisible();

    await dialog.getByLabel('Wachtwoord', { exact: true }).fill('nieuwwachtwoord');
    await dialog.getByRole('button', { name: 'Inloggen' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('herstel@voorbeeld.nl')).toBeVisible();
  });

  test('changes password in Settings and requires re-authentication before deleting account', async ({
    page,
  }) => {
    await page.goto('/instellingen');
    await registerAccount(page, 'wijzig@voorbeeld.nl', 'start1234');

    // Change password inside Settings
    await page.getByRole('button', { name: 'Wachtwoord wijzigen' }).click();
    const changeDialog = page.getByRole('dialog', { name: 'Wachtwoord wijzigen' });
    await expect(changeDialog).toBeVisible();

    await changeDialog.getByLabel('Huidig wachtwoord', { exact: true }).fill('start1234');
    await changeDialog.getByLabel('Nieuw wachtwoord', { exact: true }).fill('gewijzigd123');
    await changeDialog.getByLabel('Herhaal nieuw wachtwoord', { exact: true }).fill('gewijzigd123');
    await changeDialog.getByRole('button', { name: 'Wachtwoord opslaan' }).click();

    await expect(changeDialog).toBeHidden();
    await expect(page.getByText('Je wachtwoord is gewijzigd.')).toBeVisible();

    // Sign out and sign back in with the changed password
    await page.getByRole('button', { name: 'Uitloggen' }).click();
    await signInWithEmail(page, 'wijzig@voorbeeld.nl', 'gewijzigd123');
    await expect(page.getByText('wijzig@voorbeeld.nl')).toBeVisible();

    // Delete account: wrong password fails without deleting account
    await page.getByRole('button', { name: 'Account verwijderen' }).click();
    const deleteDialog = page.getByRole('dialog', { name: 'Account verwijderen?' });
    await expect(deleteDialog).toBeVisible();

    await deleteDialog.getByLabel('Huidig wachtwoord', { exact: true }).fill('foutwachtwoord');
    await deleteDialog.getByRole('button', { name: 'Ja, verwijder account' }).click();
    await expect(deleteDialog.getByText('E-mailadres of wachtwoord klopt niet.')).toBeVisible();
    await expect(page.getByText('wijzig@voorbeeld.nl')).toBeVisible();

    // Correct password deletes account and returns to guest state
    await deleteDialog.getByLabel('Huidig wachtwoord', { exact: true }).fill('gewijzigd123');
    await deleteDialog.getByRole('button', { name: 'Ja, verwijder account' }).click();
    await expect(deleteDialog).toBeHidden();
    await expect(page.getByText('Je account is verwijderd.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Inloggen' })).toBeVisible();
  });

  test('Zero Axe WCAG violations on /instellingen, /account/actie, AuthDialog, ChangePasswordDialog, and DeleteAccountDialog in light & dark modes', async ({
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

      // Scan AuthDialog
      await page.getByRole('button', { name: 'Inloggen' }).click();
      const authDialog = page.getByRole('dialog', { name: 'Inloggen' });
      await expect(authDialog).toBeVisible();

      const authDialogScan = await new AxeBuilder({ page }).analyze();
      expect(
        authDialogScan.violations,
        `AuthDialog violations (${colorScheme}): ${JSON.stringify(authDialogScan.violations)}`,
      ).toEqual([]);

      // Register to scan ChangePasswordDialog and DeleteAccountDialog
      await authDialog.getByRole('button', { name: 'Nog geen account? Maak er een aan' }).click();
      const registerDialog = page.getByRole('dialog', { name: 'Account aanmaken' });
      const email = `a11y-${colorScheme}@voorbeeld.nl`;
      await registerDialog.getByLabel('E-mailadres', { exact: true }).fill(email);
      await registerDialog.getByLabel('Wachtwoord', { exact: true }).fill('geheim1234');
      await registerDialog.getByLabel('Herhaal wachtwoord', { exact: true }).fill('geheim1234');
      await registerDialog.getByRole('button', { name: 'Account aanmaken' }).click();
      await expect(registerDialog).toBeHidden();

      // Scan ChangePasswordDialog
      await page.getByRole('button', { name: 'Wachtwoord wijzigen' }).click();
      const changeDialog = page.getByRole('dialog', { name: 'Wachtwoord wijzigen' });
      await expect(changeDialog).toBeVisible();
      const changeScan = await new AxeBuilder({ page }).analyze();
      expect(
        changeScan.violations,
        `ChangePasswordDialog violations (${colorScheme}): ${JSON.stringify(changeScan.violations)}`,
      ).toEqual([]);
      await changeDialog.getByRole('button', { name: 'Annuleren' }).click();
      await expect(changeDialog).toBeHidden();

      // Scan DeleteAccountDialog
      await page.getByRole('button', { name: 'Account verwijderen' }).click();
      const deleteDialog = page.getByRole('dialog', { name: 'Account verwijderen?' });
      await expect(deleteDialog).toBeVisible();
      const deleteScan = await new AxeBuilder({ page }).analyze();
      expect(
        deleteScan.violations,
        `DeleteAccountDialog violations (${colorScheme}): ${JSON.stringify(deleteScan.violations)}`,
      ).toEqual([]);

      // Clean up account
      await deleteDialog.getByLabel('Huidig wachtwoord', { exact: true }).fill('geheim1234');
      await deleteDialog.getByRole('button', { name: 'Ja, verwijder account' }).click();
      await expect(page.getByRole('button', { name: 'Inloggen' })).toBeVisible();

      // Scan /account/actie
      await page.goto('/account/actie');
      await expect(
        page.getByRole('heading', { level: 1, name: 'Wachtwoord herstellen' }),
      ).toBeVisible();
      const actionScan = await new AxeBuilder({ page }).analyze();
      expect(
        actionScan.violations,
        `AccountActionPage violations (${colorScheme}): ${JSON.stringify(actionScan.violations)}`,
      ).toEqual([]);
    }
  });
});
