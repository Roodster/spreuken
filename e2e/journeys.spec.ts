import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('R04 user journeys and accessibility', () => {
  test('Journey A: Today -> flip -> mark known -> favourite -> reload persists', async ({
    page,
  }) => {
    await page.goto('/');

    const flipBtn = page.getByRole('button', { name: 'Draai de kaart om' });
    await expect(flipBtn).toBeVisible();
    await flipBtn.click();
    await expect(flipBtn).toHaveAttribute('aria-pressed', 'true');

    const knownBtn = page.getByRole('button', { name: 'Dit kende ik' });
    const favBtn = page.getByRole('button', { name: 'Favoriet' });
    await knownBtn.click();
    await favBtn.click();

    await expect(knownBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(favBtn).toHaveAttribute('aria-pressed', 'true');

    // Wait for debounced save to hit localStorage
    await expect
      .poll(async () =>
        page.evaluate(() => window.localStorage.getItem('spreuken:progress:v1') ?? ''),
      )
      .toContain('"known"');

    await page.reload();

    const flipAfterReload = page.getByRole('button', { name: 'Draai de kaart om' });
    await flipAfterReload.click();

    await expect(page.getByRole('button', { name: 'Dit kende ik' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('button', { name: 'Favoriet' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByText('1 dag op rij')).toBeAttached();
  });

  test('Journey B: Browse -> search -> type filter -> detail -> favourite -> back & reload keep URL state', async ({
    page,
  }) => {
    await page.goto('/alle');

    const search = page.getByRole('searchbox', { name: 'Zoek in spreuken en betekenissen' });
    await search.fill('kat');
    await page.getByRole('button', { name: 'Uitdrukkingen' }).click();

    await expect(page).toHaveURL(/q=kat/);
    await expect(page).toHaveURL(/types=idiom/);
    await expect(page.getByText('1 resultaat')).toBeVisible();

    await page.getByRole('link', { name: /De kat uit de boom kijken/i }).click();
    await expect(page).toHaveURL(/\/alle\/de-kat-uit-de-boom-kijken\?/);

    const favBtn = page.getByRole('button', { name: 'Favoriet' });
    await favBtn.click();
    await expect(favBtn).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('link', { name: 'Alle spreuken' }).click();
    await expect(page).toHaveURL(/q=kat/);
    await expect(page).toHaveURL(/types=idiom/);
    await expect(page.getByText('1 resultaat')).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole('searchbox', { name: 'Zoek in spreuken en betekenissen' }),
    ).toHaveValue('kat');
    await expect(page.getByText('1 resultaat')).toBeVisible();
  });

  test('Journey C: Practice -> setup -> keyboard-only session -> summary -> retry missed', async ({
    page,
  }) => {
    await page.goto('/oefenen');

    // Pick 5 cards from default all 3 types and start
    await page.getByRole('radio', { name: '5' }).click();
    await page.getByRole('button', { name: 'Start oefenen' }).click();

    await expect(page).toHaveURL(/\/oefenen\/sessie\?/);
    await expect(page.getByText('1 van 5')).toBeVisible();

    // Card 1: flip via Enter, mark missed via ArrowLeft
    const firstFlip = page.getByRole('button', { name: 'Draai de kaart om' });
    await firstFlip.focus();
    await page.keyboard.press('Enter');
    await expect(firstFlip).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('ArrowLeft');

    // Cards 2..5: flip via Space, mark known via ArrowRight
    for (let card = 2; card <= 5; card += 1) {
      await expect(page.getByText(`${String(card)} van 5`)).toBeVisible();
      const flip = page.getByRole('button', { name: 'Draai de kaart om' });
      await flip.focus();
      await page.keyboard.press('Space');
      await expect(flip).toHaveAttribute('aria-pressed', 'true');
      await page.keyboard.press('ArrowRight');
    }

    await expect(page.getByRole('heading', { level: 1, name: 'Klaar!' })).toBeVisible();
    await expect(page.getByText('Je kende 4 van de 5.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Nog te leren' })).toBeVisible();

    await page.getByRole('button', { name: 'Oefen de gemiste opnieuw' }).click();
    await expect(page.getByText('1 van 1')).toBeVisible();
  });

  test('Journey D: Settings -> switch theme -> reload persists without flash', async ({ page }) => {
    await page.goto('/instellingen');

    await page.getByRole('radio', { name: 'Donker' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#12100d');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#12100d');
    await expect(page.getByRole('radio', { name: 'Donker' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  test('Axe WCAG scan passes on every route in light & dark mode with reduced motion', async ({
    page,
  }) => {
    const routes = [
      '/',
      '/alle',
      '/alle/de-kat-uit-de-boom-kijken',
      '/oefenen',
      '/instellingen',
    ] as const;

    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });

      for (const route of routes) {
        await page.goto(route);
        await expect(page.locator('main')).toBeVisible();
        // Wait for route heading to render
        await expect(page.locator('main h1')).toBeAttached();

        const results = await new AxeBuilder({ page }).analyze();
        expect(
          results.violations,
          `Axe violations on ${route} (${colorScheme}): ${JSON.stringify(results.violations)}`,
        ).toEqual([]);
      }
    }
  });
});
