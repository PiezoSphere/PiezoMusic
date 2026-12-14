// Home page: the rails, the mood chips, and the theme toggle.
//
// Each assertion here corresponds to a defect this home page has shipped:
// chips that linked every mood in the set (including the empty ones), and a
// theme that flipped on tap but was lost on the next page load because the
// preference was never written to storage.
import { expect, test } from '@playwright/test';
import { BASE_URL, catalog, populatedMoods } from './support.ts';

const MOOD_PATH = /^\/mood\/([a-z]+)\/$/;

test.describe('home', () => {
  test('the suite is looking at the built tree for this origin', async ({ page }) => {
    const response = await page.goto('/');
    // tools/serve.mjs answers with this header; `astro dev` does not. Combined
    // with the canonical origin, this fails loudly if the suite ever attaches to
    // a dev server or to a tree built for another origin instead of portal/dist.
    expect(response?.headers()['x-content-type-options']).toBe('nosniff');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${BASE_URL}/`);
  });
  test('renders one rail per populated mood, with the mood chips above them', async ({ page }) => {
    await page.goto('/');

    const populated = populatedMoods();
    const rails = page.locator('[data-search-rails] section.rail');
    await expect(rails).toHaveCount(populated.size);

    for (const rail of await rails.all()) {
      const heading = rail.locator('h2.section-title');
      await expect(heading).toHaveCount(1);
      await expect(heading).not.toBeEmpty();
      // A rail with a heading and no cards is the shape the empty-mood page
      // used to take; a rail must hold at least one sleeve.
      expect(await rail.locator('li.sleeve-card').count()).toBeGreaterThan(0);
    }

    // The chips are the navigation, so they are only rendered when there is
    // somewhere to go.
    const chips = page.locator('nav.chips[aria-label="Moods"] a.chip');
    await expect(chips).toHaveCount(populated.size);
  });

  test('mood chips link only to moods that have tracks', async ({ page }) => {
    await page.goto('/');

    const populated = populatedMoods();
    const hrefs = await page.locator('a[href^="/mood/"]').evaluateAll((links) =>
      links.map((link) => link.getAttribute('href') ?? ''),
    );
    expect(hrefs.length).toBeGreaterThan(0);

    for (const href of hrefs) {
      const mood = MOOD_PATH.exec(href)?.[1];
      expect(mood, `${href} is not a mood page link`).toBeTruthy();
      expect(populated.has(mood ?? ''), `home links to /mood/${mood}/ which has no tracks`).toBe(true);
    }
  });

  test('the theme toggle flips the theme and survives a reload', async ({ page }) => {
    await page.goto('/');
    const html = page.locator('html');
    const toggle = page.locator('[data-theme-toggle]');

    const before = await html.getAttribute('data-theme');
    expect(before === 'light' || before === 'dark').toBe(true);
    await expect(toggle).toHaveAttribute('aria-pressed', before === 'dark' ? 'true' : 'false');

    await toggle.click();

    const after = await html.getAttribute('data-theme');
    expect(after).not.toBe(before);
    await expect(toggle).toHaveAttribute('aria-pressed', after === 'dark' ? 'true' : 'false');
    // The accessible name has to say what the next tap does, not what the
    // current theme is.
    await expect(toggle).toHaveAttribute('aria-label', after === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');

    // The record the boot script reads before paint (store.ts, `pm`).
    const stored = await page.evaluate(() => localStorage.getItem('pm'));
    expect(JSON.parse(stored ?? '{}')).toMatchObject({ v: 1, theme: after });

    await page.reload();
    expect(await html.getAttribute('data-theme')).toBe(after);
  });

  test('the sleeve count equals the catalog', async ({ page }) => {
    await page.goto('/');
    // One card per track: the rails are derived from the collection, so a track
    // that is in content/tracks but missing from the home page is a data bug
    // that no type checks.
    await expect(page.locator('li.sleeve-card')).toHaveCount(catalog().length);
  });
});
