import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const ACCOUNT_EMAIL = 'soorten@voorbeeld.nl';
const ACCOUNT_PASSWORD = 'wachtwoord1234';

async function registerAccount(page: Page, email: string, password: string): Promise<void> {
  await page.getByRole('button', { name: 'Inloggen' }).click();
  await page
    .getByRole('dialog', { name: 'Inloggen' })
    .getByRole('button', { name: 'Nog geen account? Maak er een aan' })
    .click();

  const registerDialog = page.getByRole('dialog', { name: 'Account aanmaken' });
  await registerDialog.getByLabel('E-mailadres', { exact: true }).fill(email);
  await registerDialog.getByLabel('Wachtwoord', { exact: true }).fill(password);
  await registerDialog.getByLabel('Herhaal wachtwoord', { exact: true }).fill(password);
  await registerDialog.getByRole('button', { name: 'Account aanmaken' }).click();
  await expect(registerDialog).toBeHidden();
}

async function signInAccount(page: Page, email: string, password: string): Promise<void> {
  await page.getByRole('button', { name: 'Inloggen' }).click();
  const dialog = page.getByRole('dialog', { name: 'Inloggen' });
  await dialog.getByLabel('E-mailadres', { exact: true }).fill(email);
  await dialog.getByLabel('Wachtwoord', { exact: true }).fill(password);
  await dialog.getByRole('button', { name: 'Inloggen' }).click();
  await expect(dialog).toBeHidden();
}

test.describe('R07 account-only daily expression type preferences', () => {
  test('restricts daily types to signed-in accounts, filters Today & Daily History, leaves Browse unchanged, and restores on sign-in', async ({
    page,
  }) => {
    await page.goto('/instellingen');

    // 1. Signed-out guest sees account-required notice (Option A) and no editable chips
    await expect(page.getByRole('heading', { name: 'Dagelijkse spreuken' })).toBeVisible();
    await expect(
      page.getByText(
        'Log in met een account om te kiezen welke soorten spreuken je elke dag op Vandaag ziet.',
      ),
    ).toBeVisible();
    await expect(page.getByRole('group', { name: 'Soorten voor dagelijkse spreuken' })).toHaveCount(
      0,
    );

    // 2. Register account -> chips become editable with all 3 pressed
    await registerAccount(page, ACCOUNT_EMAIL, ACCOUNT_PASSWORD);

    const group = page.getByRole('group', { name: 'Soorten voor dagelijkse spreuken' });
    await expect(group).toBeVisible();
    const proverbsChip = group.getByRole('button', { name: /^Spreekwoorden/ });
    const sayingsChip = group.getByRole('button', { name: /^Gezegden/ });
    const idiomsChip = group.getByRole('button', { name: /^Uitdrukkingen/ });

    await expect(proverbsChip).toHaveAttribute('aria-pressed', 'true');
    await expect(sayingsChip).toHaveAttribute('aria-pressed', 'true');
    await expect(idiomsChip).toHaveAttribute('aria-pressed', 'true');

    // Disable Spreekwoorden & Uitdrukkingen -> leave only Gezegden
    await proverbsChip.click();
    await idiomsChip.click();
    await expect(proverbsChip).toHaveAttribute('aria-pressed', 'false');
    await expect(idiomsChip).toHaveAttribute('aria-pressed', 'false');
    await expect(sayingsChip).toHaveAttribute('aria-pressed', 'true');

    // Trying to deselect the last remaining type keeps it enabled and shows inline warning
    await sayingsChip.click();
    await expect(sayingsChip).toHaveAttribute('aria-pressed', 'true');
    await expect(
      page.getByText('Kies minstens één soort voor je dagelijkse spreuk.'),
    ).toBeVisible();

    // Wait for debounced account sync to settle
    await expect(page.getByText('Gesynchroniseerd met je account')).toBeVisible();

    // 3. Navigate to Today (/) -> today's card and past days via DailyNavigator are all Gezegde
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Draai de kaart om' })).toBeVisible();
    await expect(page.getByText('Gezegde', { exact: true }).first()).toBeVisible();

    const prevBtn = page.getByRole('button', { name: 'Vorige dag' });
    for (let step = 0; step < 3; step += 1) {
      await prevBtn.click();
      await expect(page.getByText('Gezegde', { exact: true }).first()).toBeVisible();
    }

    // 4. Browse (/alle) still shows all phrase types by default
    await page.goto('/alle');
    await expect(page.getByText('Spreekwoord', { exact: true }).first()).toBeVisible();

    // 5. Sign out -> account-only notice returns; sign back in -> Gezegden-only preference restores
    await page.goto('/instellingen');
    await page.getByRole('button', { name: 'Uitloggen' }).click();
    await expect(
      page.getByText(
        'Log in met een account om te kiezen welke soorten spreuken je elke dag op Vandaag ziet.',
      ),
    ).toBeVisible();

    await signInAccount(page, ACCOUNT_EMAIL, ACCOUNT_PASSWORD);
    await expect(page.getByText('Gesynchroniseerd met je account')).toBeVisible();

    const restoredGroup = page.getByRole('group', { name: 'Soorten voor dagelijkse spreuken' });
    await expect(restoredGroup.getByRole('button', { name: /^Spreekwoorden/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await expect(restoredGroup.getByRole('button', { name: /^Gezegden/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(restoredGroup.getByRole('button', { name: /^Uitdrukkingen/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  test('Zero Axe WCAG violations on /instellingen and / in light and dark modes', async ({
    page,
  }) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.goto('/instellingen');

      // Signed-out scan (account-required notice)
      const signedOutScan = await new AxeBuilder({ page }).analyze();
      expect(
        signedOutScan.violations,
        `Signed-out settings violations (${colorScheme}): ${JSON.stringify(signedOutScan.violations)}`,
      ).toEqual([]);

      // Sign in and restrict types to scan active chips & min-1 warning
      await registerAccount(page, `a11y-daily-${colorScheme}@voorbeeld.nl`, ACCOUNT_PASSWORD);
      const group = page.getByRole('group', { name: 'Soorten voor dagelijkse spreuken' });
      await group.getByRole('button', { name: /^Spreekwoorden/ }).click();
      await group.getByRole('button', { name: /^Uitdrukkingen/ }).click();
      await group.getByRole('button', { name: /^Gezegden/ }).click();
      await expect(
        page.getByText('Kies minstens één soort voor je dagelijkse spreuk.'),
      ).toBeVisible();

      const signedInSettingsScan = await new AxeBuilder({ page }).analyze();
      expect(
        signedInSettingsScan.violations,
        `Signed-in settings violations (${colorScheme}): ${JSON.stringify(signedInSettingsScan.violations)}`,
      ).toEqual([]);

      await page.goto('/');
      await expect(page.getByRole('button', { name: 'Draai de kaart om' })).toBeVisible();
      const todayScan = await new AxeBuilder({ page }).analyze();
      expect(
        todayScan.violations,
        `Filtered Today violations (${colorScheme}): ${JSON.stringify(todayScan.violations)}`,
      ).toEqual([]);

      // Sign out before next color scheme iteration
      await page.goto('/instellingen');
      await page.getByRole('button', { name: 'Uitloggen' }).click();
      await expect(page.getByRole('button', { name: 'Inloggen' })).toBeVisible();
    }
  });
});
