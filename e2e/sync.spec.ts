import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const MOCK_GOOGLE_UID = 'mock-google-user';
const MOCK_CLOUD_KEY = `spreuken:mock-cloud:${MOCK_GOOGLE_UID}:v2`;
const USER_MIRROR_KEY = `spreuken:progress:user:${MOCK_GOOGLE_UID}:v2`;

test.describe('R06 cloud-synced progression & preferences', () => {
  test('uploads guest progress & settings on sign-in, restores across sign-out/sign-in, and deletes on account deletion', async ({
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

    // Wait for guest settings to flush before sign-in
    await expect
      .poll(async () =>
        page.evaluate(() => window.localStorage.getItem('spreuken:progress:v1') ?? ''),
      )
      .toContain('"practiceCount":20');

    // 2. Sign in with Google -> verify upload toast, sync indicator, and cloud persistence
    await page.getByRole('button', { name: 'Inloggen' }).click();
    const authDialog = page.getByRole('dialog', { name: 'Inloggen' });
    await authDialog.getByRole('button', { name: 'Doorgaan met Google' }).click();
    await expect(authDialog).toBeHidden();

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
    await expect(page.getByText('Gekend: 1 van 12')).toBeVisible();
    await expect(page.getByText('Favorieten: 1')).toBeVisible();
    await expect(page.getByText('Langste reeks: 1 dag')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // 3. Sign out -> clean guest state on device, user mirror removed, cloud record preserved
    await page.getByRole('button', { name: 'Uitloggen' }).click();
    await expect(page.getByRole('button', { name: 'Inloggen' })).toBeVisible();
    await expect(page.getByText('Gekend: 0 van 12')).toBeVisible();
    await expect(page.getByText('Favorieten: 0')).toBeVisible();
    await expect(page.getByText('Langste reeks: 0 dagen')).toBeVisible();

    const mirrorAfterSignOut = await page.evaluate(
      (key) => window.localStorage.getItem(key),
      USER_MIRROR_KEY,
    );
    expect(mirrorAfterSignOut).toBeNull();

    // 4. Sign back in -> full account progress & settings restore from simulated cloud
    await page.getByRole('button', { name: 'Inloggen' }).click();
    await page
      .getByRole('dialog', { name: 'Inloggen' })
      .getByRole('button', { name: 'Doorgaan met Google' })
      .click();

    await expect(page.getByText('Gesynchroniseerd met je account')).toBeVisible();
    await expect(page.getByText('Gekend: 1 van 12')).toBeVisible();
    await expect(page.getByText('Favorieten: 1')).toBeVisible();
    await expect(page.getByText('Langste reeks: 1 dag')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Practice setup restores default practiceCount = 20 from cloud
    await page.goto('/oefenen');
    await expect(page.getByRole('radio', { name: '20' })).toHaveAttribute('aria-checked', 'true');

    // 5. Delete account -> signed out and simulated cloud record removed
    await page.goto('/instellingen');
    await page.getByRole('button', { name: 'Account verwijderen' }).click();
    const deleteDialog = page.getByRole('dialog', { name: 'Account verwijderen?' });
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

      // Sign in so the synced status indicator and account-aware reset UI are rendered
      await page.getByRole('button', { name: 'Inloggen' }).click();
      await page
        .getByRole('dialog', { name: 'Inloggen' })
        .getByRole('button', { name: 'Doorgaan met Google' })
        .click();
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
