import { expect, test } from '@playwright/test';

test.describe('AppShell navigation, theming and responsive layout', () => {
  test('shows the appropriate nav variant per viewport and navigates across all routes', async ({
    page,
  }) => {
    await page.goto('/');

    const viewport = page.viewportSize();
    const isDesktop = (viewport?.width ?? 0) >= 1024;

    if (isDesktop) {
      await expect(page.getByTestId('side-rail')).toBeVisible();
      await expect(page.getByTestId('tab-bar')).toHaveCount(0);
    } else {
      await expect(page.getByTestId('tab-bar')).toBeVisible();
      await expect(page.getByTestId('side-rail')).toHaveCount(0);
    }

    const nav = page.getByRole('navigation', { name: 'Hoofdnavigatie' });
    await expect(nav).toBeVisible();

    await nav.getByRole('link', { name: 'Alle' }).click();
    await expect(page).toHaveTitle('Alle · Spreuken');
    await expect(page.getByRole('heading', { level: 1, name: 'Alle spreuken' })).toBeVisible();

    await nav.getByRole('link', { name: 'Oefenen' }).click();
    await expect(page).toHaveTitle('Oefenen · Spreuken');
    await expect(page.getByRole('heading', { level: 1, name: 'Oefenen' })).toBeVisible();

    await nav.getByRole('link', { name: 'Instellingen' }).click();
    await expect(page).toHaveTitle('Instellingen · Spreuken');
    await expect(page.getByRole('heading', { level: 1, name: 'Instellingen' })).toBeVisible();

    await page.goto('/bestaat-niet');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Deze pagina bestaat niet' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Terug naar vandaag' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Vandaag' })).toBeVisible();
  });

  test('skip link targets #main', async ({ page }) => {
    await page.goto('/');

    const skipLink = page.getByRole('link', { name: 'Ga naar de inhoud' });
    await skipLink.focus();
    await expect(skipLink).toBeVisible();
    await skipLink.click();

    await expect(page).toHaveURL(/#main$/);
  });

  test('persists theme preference across reloads on production build', async ({ page }) => {
    await page.goto('/');

    await page.evaluate(() => {
      window.localStorage.setItem('spreuken:theme', 'dark');
    });

    await page.reload();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#12100d');
  });

  test('has no horizontal overflow at 320px viewport width and loads fonts locally only', async ({
    page,
  }) => {
    const externalFontRequests: string[] = [];
    page.on('request', (request) => {
      if (request.resourceType() === 'font' && !request.url().startsWith('http://localhost:')) {
        externalFontRequests.push(request.url());
      }
    });

    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Vandaag' })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(externalFontRequests).toEqual([]);
  });
});
