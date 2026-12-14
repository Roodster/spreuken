import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const BRAND_MARK_PATH =
  'M 45.8 23.2 C 44.8 16.2 39.4 12 31.8 12 C 23.8 12 18.2 16.6 18.2 23.2 C 18.2 29.2 22.4 32.6 30.2 34.4 L 34.4 35.4 C 37.8 36.2 39.4 37.5 39.4 39.8 C 39.4 42.7 36.6 44.6 32.2 44.6 C 27.6 44.6 24.6 42.4 23.8 38.6 L 16.4 40 C 17.6 47.4 23.6 52 32.2 52 C 41.2 52 47.4 47 47.4 39.8 C 47.4 33.4 43.2 29.8 35.2 28 L 31 27 C 27.6 26.2 26.2 24.9 26.2 22.8 C 26.2 20.2 28.6 18.6 32 18.6 C 35.6 18.6 38.1 20.4 38.8 23.6 Z';

test.describe('AppShell navigation, theming and responsive layout', () => {
  test('shows the appropriate nav variant per viewport and navigates across all routes', async ({
    page,
  }) => {
    await page.goto('/');

    const viewport = page.viewportSize();
    const isDesktop = (viewport?.width ?? 0) >= 1024;
    await page.emulateMedia({ reducedMotion: 'reduce' });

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
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0b0d11');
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
    await expect(page.getByTestId('tab-bar')).toBeVisible();
    await expect(page.getByTestId('side-rail')).toHaveCount(0);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(externalFontRequests).toEqual([]);
  });

  test('serves the bold blue S SVG favicon linked from document head', async ({
    page,
    request,
  }) => {
    await page.goto('/');

    const faviconLink = page.locator('head link[rel="icon"]');
    await expect(faviconLink).toHaveAttribute('type', 'image/svg+xml');
    await expect(faviconLink).toHaveAttribute('href', '/favicon.svg');

    const response = await request.get('/favicon.svg');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('image/svg+xml');

    const body = await response.text();
    expect(body).toContain('viewBox="0 0 64 64"');
    expect(body).toContain(BRAND_MARK_PATH);
    expect(body).not.toContain('<text');
  });

  test('renders desktop SideRail Wordmark and unchanged mobile TabBar in light and dark themes with zero axe violations', async ({
    page,
  }) => {
    const viewport = page.viewportSize();
    const isDesktop = (viewport?.width ?? 0) >= 1024;
    await page.emulateMedia({ reducedMotion: 'reduce' });

    for (const theme of ['light', 'dark'] as const) {
      await page.goto('/');
      await page.evaluate((nextTheme) => {
        window.localStorage.setItem('spreuken:theme', nextTheme);
      }, theme);
      await page.reload();

      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

      if (isDesktop) {
        const sideRail = page.getByTestId('side-rail');
        await expect(sideRail).toBeVisible();
        await expect(sideRail.getByText('Spreuken', { exact: true })).toBeVisible();
        await expect(sideRail.locator(`svg path[d="${BRAND_MARK_PATH}"]`)).toBeVisible();
      } else {
        await expect(page.getByTestId('tab-bar')).toBeVisible();
        await expect(page.getByTestId('side-rail')).toHaveCount(0);
      }

      const axeResults = await new AxeBuilder({ page }).analyze();
      expect(
        axeResults.violations,
        `Axe violations in ${theme} theme: ${JSON.stringify(axeResults.violations)}`,
      ).toEqual([]);
    }
  });
});
