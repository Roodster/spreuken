import { readFileSync } from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

interface BundledPhraseSummary {
  readonly region: 'nl' | 'be';
}

const BUNDLED_PHRASES = (
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, '../src/content/phrases.json'), 'utf8'),
  ) as { readonly phrases: readonly BundledPhraseSummary[] }
).phrases;
const TOTAL_PHRASES_COUNT = BUNDLED_PHRASES.length;
const FLEMISH_PHRASES_COUNT = BUNDLED_PHRASES.filter((p) => p.region === 'be').length;

const ACCOUNT_EMAIL = 'herkomst@voorbeeld.nl';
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

test.describe('R07b Dutch (Nederlands) & Flemish (Vlaams) regional variants', () => {
  test('supports guest Settings -> Today/History filtering, independent Browse & Practice filters, and per-account sync', async ({
    page,
  }) => {
    // 1. Guest Settings -> Today & Daily History
    await page.goto('/instellingen');
    const regionGroup = page.getByRole('group', { name: 'Herkomst voor dagelijkse spreuken' });
    await expect(regionGroup).toBeVisible();

    const nlChip = regionGroup.getByRole('button', { name: /^Nederlands/ });
    const beChip = regionGroup.getByRole('button', { name: /^Vlaams/ });
    await expect(nlChip).toHaveAttribute('aria-pressed', 'false');
    await expect(beChip).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByText(/Alle herkomsten actief/)).toBeVisible();

    // Select Vlaams
    await beChip.click();
    await expect(beChip).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText(/Alleen Vlaams:/)).toBeVisible();

    // Today & past days via DailyNavigator carry the Vlaams badge
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Draai de kaart om' })).toBeVisible();
    await expect(page.getByText('Vlaams', { exact: true }).first()).toBeVisible();

    const prevBtn = page.getByRole('button', { name: 'Vorige dag' });
    for (let step = 0; step < 3; step += 1) {
      await prevBtn.click();
      await expect(page.getByText('Vlaams', { exact: true }).first()).toBeVisible();
    }

    // Deselect Vlaams -> returns cleanly to all regions active
    await page.goto('/instellingen');
    const guestRegionGroup = page.getByRole('group', { name: 'Herkomst voor dagelijkse spreuken' });
    await guestRegionGroup.getByRole('button', { name: /^Vlaams/ }).click();
    await expect(guestRegionGroup.getByRole('button', { name: /^Vlaams/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await expect(page.getByText(/Alle herkomsten actief/)).toBeVisible();

    // 2. Browse (/alle): both regions appear with nothing selected, ?regions=be persists across reload
    await page.goto('/alle');
    const browseRegionGroup = page.getByRole('group', { name: 'Filter op herkomst' });
    const browseBeChip = browseRegionGroup.getByRole('button', { name: 'Vlaams' });
    await expect(browseBeChip).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByText(`${String(TOTAL_PHRASES_COUNT)} resultaten`)).toBeVisible();

    await browseBeChip.click();
    await expect(browseBeChip).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/regions=be/);
    await expect(page.getByText(`${String(FLEMISH_PHRASES_COUNT)} resultaten`)).toBeVisible();

    await page.reload();
    await expect(page.getByText(`${String(FLEMISH_PHRASES_COUNT)} resultaten`)).toBeVisible();
    await page
      .getByRole('group', { name: 'Filter op herkomst' })
      .getByRole('button', { name: 'Vlaams' })
      .click();
    await expect(page.getByText(`${String(TOTAL_PHRASES_COUNT)} resultaten`)).toBeVisible();

    // 3. Practice (/oefenen): select Vlaams -> session cards are all Vlaams
    await page.goto('/oefenen');
    const practiceRegionGroup = page.getByRole('group', { name: 'Herkomst' });
    await practiceRegionGroup
      .getByRole('button', { name: new RegExp(`^Vlaams \\(${String(FLEMISH_PHRASES_COUNT)}\\)`) })
      .click();
    await page.getByRole('button', { name: 'Start oefenen' }).click();
    await expect(page.getByRole('button', { name: 'Draai de kaart om' })).toBeVisible();
    await expect(page.getByText('Vlaams', { exact: true }).first()).toBeVisible();

    // 4. Account sync: sign in -> select Vlaams -> reload -> sign out -> sign back in -> restores
    await page.goto('/instellingen');
    await registerAccount(page, ACCOUNT_EMAIL, ACCOUNT_PASSWORD);
    await expect(page.getByText('Gesynchroniseerd met je account')).toBeVisible();

    const accountRegionGroup = page.getByRole('group', {
      name: 'Herkomst voor dagelijkse spreuken',
    });
    await accountRegionGroup.getByRole('button', { name: /^Vlaams/ }).click();
    await expect(accountRegionGroup.getByRole('button', { name: /^Vlaams/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByText('Gesynchroniseerd met je account')).toBeVisible();

    await page.reload();
    await expect(
      page
        .getByRole('group', { name: 'Herkomst voor dagelijkse spreuken' })
        .getByRole('button', { name: /^Vlaams/ }),
    ).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('button', { name: 'Uitloggen' }).click();
    await expect(
      page
        .getByRole('group', { name: 'Herkomst voor dagelijkse spreuken' })
        .getByRole('button', { name: /^Vlaams/ }),
    ).toHaveAttribute('aria-pressed', 'false');

    await signInAccount(page, ACCOUNT_EMAIL, ACCOUNT_PASSWORD);
    await expect(page.getByText('Gesynchroniseerd met je account')).toBeVisible();
    await expect(
      page
        .getByRole('group', { name: 'Herkomst voor dagelijkse spreuken' })
        .getByRole('button', { name: /^Vlaams/ }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  test('Zero Axe WCAG violations on /, /alle, /oefenen, and /instellingen in light and dark modes', async ({
    page,
  }) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });

      for (const route of ['/instellingen', '/', '/alle?regions=be', '/oefenen']) {
        await page.goto(route);
        await expect(page.locator('main')).toBeVisible();
        const scan = await new AxeBuilder({ page }).analyze();
        expect(
          scan.violations,
          `Violations on ${route} (${colorScheme}): ${JSON.stringify(scan.violations)}`,
        ).toEqual([]);
      }
    }
  });
});
