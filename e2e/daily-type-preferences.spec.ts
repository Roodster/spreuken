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

test.describe('R07 daily expression type preferences (local guest & account sync)', () => {
  test('filters Today & Daily History locally for guests, leaves Browse unchanged, syncs to account, resets guest on sign-out, and restores on sign-in', async ({
    page,
  }) => {
    await page.goto('/instellingen');

    // 1. Guest sees editable chips with all 3 pressed by default
    await expect(page.getByRole('heading', { name: 'Dagelijkse spreuken' })).toBeVisible();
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

    // 2. Navigate to Today (/) -> today's card and past days via DailyNavigator are all Gezegde
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Draai de kaart om' })).toBeVisible();
    await expect(page.getByText('Gezegde', { exact: true }).first()).toBeVisible();

    const prevBtn = page.getByRole('button', { name: 'Vorige dag' });
    for (let step = 0; step < 3; step += 1) {
      await prevBtn.click();
      await expect(page.getByText('Gezegde', { exact: true }).first()).toBeVisible();
    }

    // 3. Browse (/alle) still shows all phrase types by default
    await page.goto('/alle');
    await expect(page.getByText('Spreekwoord', { exact: true }).first()).toBeVisible();

    // 4. Register account -> guest preference uploads to account; reload preserves it
    await page.goto('/instellingen');
    await registerAccount(page, ACCOUNT_EMAIL, ACCOUNT_PASSWORD);
    await expect(page.getByText('Gesynchroniseerd met je account')).toBeVisible();

    await page.reload();
    const reloadedGroup = page.getByRole('group', { name: 'Soorten voor dagelijkse spreuken' });
    await expect(reloadedGroup.getByRole('button', { name: /^Spreekwoorden/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await expect(reloadedGroup.getByRole('button', { name: /^Gezegden/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(reloadedGroup.getByRole('button', { name: /^Uitdrukkingen/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    // 5. Sign out -> guest defaults reset to all 3 types pressed
    await page.getByRole('button', { name: 'Uitloggen' }).click();
    const guestGroup = page.getByRole('group', { name: 'Soorten voor dagelijkse spreuken' });
    await expect(guestGroup.getByRole('button', { name: /^Spreekwoorden/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(guestGroup.getByRole('button', { name: /^Gezegden/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(guestGroup.getByRole('button', { name: /^Uitdrukkingen/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // 6. Sign back in -> Gezegden-only preference restores from account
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
    await page.goto('/instellingen');
    const initialGroup = page.getByRole('group', { name: 'Soorten voor dagelijkse spreuken' });
    await initialGroup.getByRole('button', { name: /^Spreekwoorden/ }).click();
    await initialGroup.getByRole('button', { name: /^Uitdrukkingen/ }).click();
    await expect(initialGroup.getByRole('button', { name: /^Spreekwoorden/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await expect(initialGroup.getByRole('button', { name: /^Uitdrukkingen/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.goto('/instellingen');

      // Trigger the min-1 warning so both active chips and live status text are scanned
      const group = page.getByRole('group', { name: 'Soorten voor dagelijkse spreuken' });
      await group.getByRole('button', { name: /^Gezegden/ }).click();
      await expect(
        page.getByText('Kies minstens één soort voor je dagelijkse spreuk.'),
      ).toBeVisible();

      const settingsScan = await new AxeBuilder({ page }).analyze();
      expect(
        settingsScan.violations,
        `Settings violations (${colorScheme}): ${JSON.stringify(settingsScan.violations)}`,
      ).toEqual([]);

      await page.goto('/');
      await expect(page.getByRole('button', { name: 'Draai de kaart om' })).toBeVisible();
      const todayScan = await new AxeBuilder({ page }).analyze();
      expect(
        todayScan.violations,
        `Filtered Today violations (${colorScheme}): ${JSON.stringify(todayScan.violations)}`,
      ).toEqual([]);
    }
  });
});
