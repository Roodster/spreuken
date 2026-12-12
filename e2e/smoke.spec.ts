import { expect, test } from '@playwright/test';

test('loads home page with title and main heading', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle('Vandaag · Spreuken');
  await expect(page.getByRole('heading', { level: 1, name: 'Vandaag' })).toBeVisible();
});
