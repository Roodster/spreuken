import { expect, test } from '@playwright/test';

test('loads home page with title and main heading', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle('Spreuken');
  await expect(page.getByRole('heading', { level: 1, name: 'Spreuken' })).toBeVisible();
});
