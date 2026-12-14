import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const SYNC_EMAIL = 'sync@voorbeeld.nl';
const SYNC_PASSWORD = 'syncwachtwoord';
const MOCK_EMAIL_UID = `mock-email-${SYNC_EMAIL}`;
const MOCK_CLOUD_KEY = `spreuken:mock-cloud:${MOCK_EMAIL_UID}:v2`;
const USER_MIRROR_KEY = `spreuken:progress:user:${MOCK_EMAIL_UID}:v2`;

async function registerEmailAccount(page: Page, email: string, password: string): Promise<void> {
  await page.getByRole('button', { name: 'Inloggen' }).click();
  const signInDialog = page.getByRole('dialog', { name: 'Inloggen' });
  await signInDialog.getByRole('button', { name: 'Nog geen account? Maak er een aan' }).click();

  const registerDialog = page.getByRole('dialog', { name: 'Account aanmaken' });
  await registerDialog.getByLabel('E-mailadres', { exact: true }).fill(email);
  await registerDialog.getByLabel('Wachtwoord', { exact: true }).fill(password);
  await registerDialog.getByLabel('Herhaal wachtwoord', { exact: true }).fill(password);
  await registerDialog.getByRole('button', { name: 'Account aanmaken' }).click();
  await expect(registerDialog).toBeHidden();
}

async function signInEmailAccount(page: Page, email: string, password: string): Promise<void> {
  await page.getByRole('button', { name: 'Inloggen' }).click();
  const signInDialog = page.getByRole('dialog', { name: 'Inloggen' });
  await signInDialog.getByLabel('E-mailadres', { exact: true }).fill(email);
  await signInDialog.getByLabel('Wachtwoord', { exact: true }).fill(password);
  await signInDialog.getByRole('button', { name: 'Inloggen' }).click();
  await expect(signInDialog).toBeHidden();
}

test.describe('R06 cloud-synced progression & preferences', () => {
  test('uploads guest progress & settings on sign-up, restores across sign-out/sign-in, and deletes only after password confirmation', async ({
    page,
  }) => {
    // 1. As guest: mark Today card known & favourite (also extends streak to 1)
    await page.goto('/');
    const flipBtn = page.getByRole('button', { name: 'Draai de kaart om' });
    await expect(flipBtn).toBeVisible();
    await flipBtn.click();
    await page.getByRole('button', { name: 'Dit kende ik' }).click();
    await page.getByRole('button', { name: 'Favoriet' }).click();

    // Wait for debounced local guest save
    await expect
      .poll(async () =>
        page.evaluate(() => window.localStorage.getItem('spreuken:progress:v1') ?? ''),
      )
      .toContain('"known"');

    // Change default practice count to 20 as guest
    await page.goto('/oefenen');
    await page.getByRole('radio', { name: '20' }).click();
    await expect(page.getByRole('radio', { name: '20' })).toHaveAttribute('aria-checked', 'true');

    // Change theme to Donker as guest
    await page.goto('/instellingen');
    await page.getByRole('radio', { name: 'Donker' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Wait for guest settings to flush before sign-up
    await expect
      .poll(async () =>
        page.evaluate(() => window.localStorage.getItem('spreuken:progress:v1') ?? ''),
      )
      .toContain('"practiceCount":20');

    // 2. Register with Email & Password -> verify upload toast, sync indicator, and cloud persistence
    await registerEmailAccount(page, SYNC_EMAIL, SYNC_PASSWORD);

    await expect(page.getByText('Je voortgang is opgeslagen in je account.')).toBeVisible();
    await expect(page.getByText('Gesynchroniseerd met je account')).toBeVisible();
    await expect(
      page.getByText(
        'Wis al je gekende spreuken, favorieten en reeks in je account en op dit apparaat.',
      ),
    ).toBeVisible();

    // Cloud document exists and guest storage was cleared
    await expect
      .poll(async () =>
        page.evaluate((key) => window.localStorage.getItem(key) ?? '', MOCK_CLOUD_KEY),
      )
      .toContain('"practiceCount":20');
    const guestAfterUpload = await page.evaluate(() =>
      window.localStorage.getItem('spreuken:progress:v1'),
    );
    expect(guestAfterUpload).toBeNull();

    // Reload preserves signed-in synced progress & settings
    await page.reload();
    await expect(page.getByText('Gesynchroniseerd met je account')).toBeVisible();
    await expect(page.getByText(/^Gekend: 1 van \d+$/)).toBeVisible();
    await expect(page.getByText('Favorieten: 1')).toBeVisible();
    await expect(page.getByText('Langste reeks: 1 dag')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // 3. Sign out -> clean guest state on device, user mirror removed, cloud record preserved
    await page.getByRole('button', { name: 'Uitloggen' }).click();
    await expect(page.getByRole('button', { name: 'Inloggen' })).toBeVisible();
    await expect(page.getByText(/^Gekend: 0 van \d+$/)).toBeVisible();
    await expect(page.getByText('Favorieten: 0')).toBeVisible();
    await expect(page.getByText('Langste reeks: 0 dagen')).toBeVisible();

    const mirrorAfterSignOut = await page.evaluate(
      (key) => window.localStorage.getItem(key),
      USER_MIRROR_KEY,
    );
    expect(mirrorAfterSignOut).toBeNull();

    // 4. Sign back in -> full account progress & settings restore from simulated cloud
    await signInEmailAccount(page, SYNC_EMAIL, SYNC_PASSWORD);

    await expect(page.getByText('Gesynchroniseerd met je account')).toBeVisible();
    await expect(page.getByText(/^Gekend: 1 van \d+$/)).toBeVisible();
    await expect(page.getByText('Favorieten: 1')).toBeVisible();
    await expect(page.getByText('Langste reeks: 1 dag')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Practice setup restores default practiceCount = 20 from cloud
    await page.goto('/oefenen');
    await expect(page.getByRole('radio', { name: '20' })).toHaveAttribute('aria-checked', 'true');

    // 5. Delete account -> wrong password keeps cloud progress; correct password wipes cloud record
    await page.goto('/instellingen');
    await page.getByRole('button', { name: 'Account verwijderen' }).click();
    const deleteDialog = page.getByRole('dialog', { name: 'Account verwijderen?' });

    await deleteDialog.getByLabel('Huidig wachtwoord', { exact: true }).fill('verkeerdwachtwoord');
    await deleteDialog.getByRole('button', { name: 'Ja, verwijder account' }).click();
    await expect(deleteDialog.getByText('E-mailadres of wachtwoord klopt niet.')).toBeVisible();

    const cloudAfterFailedDelete = await page.evaluate(
      (key) => window.localStorage.getItem(key) ?? '',
      MOCK_CLOUD_KEY,
    );
    expect(cloudAfterFailedDelete).toContain('"practiceCount":20');

    await deleteDialog.getByLabel('Huidig wachtwoord', { exact: true }).fill(SYNC_PASSWORD);
    await deleteDialog.getByRole('button', { name: 'Ja, verwijder account' }).click();

    await expect(page.getByText('Je account is verwijderd.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Inloggen' })).toBeVisible();

    const cloudAfterDelete = await page.evaluate(
      (key) => window.localStorage.getItem(key),
      MOCK_CLOUD_KEY,
    );
    expect(cloudAfterDelete).toBeNull();
  });

  test('Zero Axe WCAG violations on synced /instellingen and /oefenen in light and dark modes', async ({
    page,
  }) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.goto('/instellingen');

      // Register so the synced status indicator and account-aware reset UI are rendered
      await registerEmailAccount(page, `sync-${colorScheme}@voorbeeld.nl`, SYNC_PASSWORD);
      await expect(page.getByText('Gesynchroniseerd met je account')).toBeVisible();

      const settingsScan = await new AxeBuilder({ page }).analyze();
      expect(
        settingsScan.violations,
        `Synced settings violations (${colorScheme}): ${JSON.stringify(settingsScan.violations)}`,
      ).toEqual([]);

      await page.goto('/oefenen');
      await expect(page.getByRole('heading', { level: 1, name: 'Oefenen' })).toBeVisible();

      const practiceScan = await new AxeBuilder({ page }).analyze();
      expect(
        practiceScan.violations,
        `Synced practice violations (${colorScheme}): ${JSON.stringify(practiceScan.violations)}`,
      ).toEqual([]);

      // Clean up session before next color scheme
      await page.goto('/instellingen');
      await page.getByRole('button', { name: 'Uitloggen' }).click();
      await expect(page.getByRole('button', { name: 'Inloggen' })).toBeVisible();
    }
  });
});
