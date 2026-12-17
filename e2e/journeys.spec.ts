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
    await search.fill('kat uit de boom');
    await page.getByRole('button', { name: 'Uitdrukkingen' }).click();

    await expect(page).toHaveURL(/q=kat\+uit\+de\+boom/);
    await expect(page).toHaveURL(/types=idiom/);
    await expect(page.getByText('1 resultaat')).toBeVisible();

    await page.getByRole('link', { name: /De kat uit de boom kijken/i }).click();
    await expect(page).toHaveURL(/\/alle\/de-kat-uit-de-boom-kijken\?/);

    const favBtn = page.getByRole('button', { name: 'Favoriet' });
    await favBtn.click();
    await expect(favBtn).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('link', { name: 'Alle spreuken' }).click();
    await expect(page).toHaveURL(/q=kat\+uit\+de\+boom/);
    await expect(page).toHaveURL(/types=idiom/);
    await expect(page.getByText('1 resultaat')).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole('searchbox', { name: 'Zoek in spreuken en betekenissen' }),
    ).toHaveValue('kat uit de boom');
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
    await firstFlip.press('Enter');
    await expect(firstFlip).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('ArrowLeft');

    // Cards 2..5: flip via Space, mark known via ArrowRight
    for (let card = 2; card <= 5; card += 1) {
      await expect(page.getByText(`${String(card)} van 5`)).toBeVisible();
      const flip = page.getByRole('button', { name: 'Draai de kaart om' });
      await flip.press('Space');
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
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0b0d11');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0b0d11');
    await expect(page.getByRole('radio', { name: 'Donker' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  test('Journey E: Daily history navigator steps backward, returns to today, and clamps future URLs', async ({
    page,
  }) => {
    await page.goto('/');

    const heading = page.locator('main h1');
    const nav = page.getByRole('navigation', { name: 'Dagnavigatie' });
    const prevBtn = nav.getByRole('button', { name: 'Vorige dag' });
    const nextBtn = nav.getByRole('button', { name: 'Volgende dag' });
    const cardPhrase = page.locator('.flip-face-front p').first();

    await expect(heading).toHaveText('Vandaag');
    await expect(prevBtn).toBeEnabled();
    await expect(nextBtn).toBeDisabled();

    const todayPhraseText = (await cardPhrase.textContent()) ?? '';
    expect(todayPhraseText.length).toBeGreaterThan(0);

    // Step back 1 day -> yesterday
    await prevBtn.click();
    await expect(heading).toHaveText('Gisteren');
    await expect(page).toHaveURL(/\?dag=\d{4}-\d{2}-\d{2}$/);
    await expect(nextBtn).toBeEnabled();
    await expect(nav.getByRole('button', { name: 'Terug naar vandaag' })).toBeVisible();
    const yesterdayPhraseText = (await cardPhrase.textContent()) ?? '';
    expect(yesterdayPhraseText).not.toBe(todayPhraseText);

    // Step back 2 more days
    await prevBtn.click();
    await expect(page.getByText('2 dagen geleden')).toBeVisible();
    const twoDaysAgoText = (await cardPhrase.textContent()) ?? '';
    expect(twoDaysAgoText).not.toBe(yesterdayPhraseText);

    await prevBtn.click();
    await expect(page.getByText('3 dagen geleden')).toBeVisible();

    // Step forward one day at a time back to today
    await nextBtn.click();
    await expect(page.getByText('2 dagen geleden')).toBeVisible();

    await nextBtn.click();
    await expect(heading).toHaveText('Gisteren');

    await nextBtn.click();
    await expect(heading).toHaveText('Vandaag');
    await expect(nextBtn).toBeDisabled();
    await expect(page).toHaveURL(/\/$/);
    await expect(cardPhrase).toHaveText(todayPhraseText);

    // Verify ArrowRight cannot advance into the future
    await page.keyboard.press('ArrowRight');
    await expect(heading).toHaveText('Vandaag');
    await expect(nextBtn).toBeDisabled();

    // Step back 3 days and return directly via "Terug naar vandaag"
    await prevBtn.click();
    await prevBtn.click();
    await prevBtn.click();
    await expect(page.getByText('3 dagen geleden')).toBeVisible();

    await nav.getByRole('button', { name: 'Terug naar vandaag' }).click();
    await expect(heading).toHaveText('Vandaag');
    await expect(nextBtn).toBeDisabled();
    await expect(page).toHaveURL(/\/$/);

    // Direct navigation to a future date clamps immediately to today
    await page.goto('/?dag=2099-01-01');
    await expect(heading).toHaveText('Vandaag');
    await expect(nextBtn).toBeDisabled();
    await expect(page).toHaveURL(/\/$/);
  });

  test('Daily history navigator has zero horizontal scroll at 320px and passes Axe in light & dark modes', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });

    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.goto('/');

      const nav = page.getByRole('navigation', { name: 'Dagnavigatie' });
      await expect(nav).toBeVisible();

      const todayOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
      expect(todayOverflow, `Horizontal overflow on today at 320px (${colorScheme})`).toBe(true);

      const todayResults = await new AxeBuilder({ page }).analyze();
      expect(todayResults.violations).toEqual([]);

      await nav.getByRole('button', { name: 'Vorige dag' }).click();
      await expect(nav.getByRole('button', { name: 'Terug naar vandaag' })).toBeVisible();

      const historyOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
      expect(historyOverflow, `Horizontal overflow on history at 320px (${colorScheme})`).toBe(
        true,
      );

      const historyResults = await new AxeBuilder({ page }).analyze();
      expect(historyResults.violations).toEqual([]);
    }
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`Axe WCAG scan passes on every route in ${colorScheme} mode with reduced motion`, async ({
      page,
    }) => {
      const routes = [
        '/',
        '/alle',
        '/alle/de-kat-uit-de-boom-kijken',
        '/oefenen',
        '/instellingen',
      ] as const;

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
    });
  }
});
