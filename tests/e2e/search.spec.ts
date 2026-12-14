// Search (SPEC §5): a static index fetched only after the reader touches the
// field, ranking over title/tags/mood, and the rails back on Escape.
//
// The load-time fetch assertion is the important one: an index fetched on load
// is bytes every reader pays for and nobody asked for, and it is invisible to
// every check that only reads the built HTML.
import { expect, test } from '@playwright/test';

const INPUT = '[data-search-input]';
const PANEL = '[data-search-panel]';
const RAILS = '[data-search-rails]';
const RESULTS = '[data-search-results] a.search-result';
const EMPTY = '[data-search-empty]';
const STATUS = '[data-search-status]';

test.describe('search', () => {
  test('requests /search.json only after the field is touched, and exactly once', async ({ page }) => {
    const indexRequests: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/search.json') indexRequests.push(request.url());
    });

    await page.goto('/', { waitUntil: 'load' });
    // Nothing may be requested before the first focus or keystroke.
    expect(indexRequests, '/search.json was requested before the field was touched').toHaveLength(0);

    await page.locator(INPUT).click();
    await expect.poll(() => indexRequests.length).toBe(1);

    // Typing re-uses the loaded index: a fetch per keystroke is the same bug
    // with a smaller blast radius.
    await page.locator(INPUT).fill('rain');
    await expect(page.locator(RESULTS).first()).toBeVisible();
    expect(indexRequests).toHaveLength(1);
  });

  test('"rain" ranks the track it names first and never shows a mismatch', async ({ page }) => {
    await page.goto('/');
    await page.locator(INPUT).fill('rain');

    // The catalog is 35 tracks, so a query word can legitimately match several
    // (a tag, a title). What must hold: the title-prefix match ranks first, and
    // every row that appears actually matches the query.
    const results = page.locator(RESULTS);
    await expect(results.first()).toHaveAttribute('href', '/track/rain-on-the-coromandel/');
    const count = await results.count();
    expect(count).toBeGreaterThan(0);
    await expect(page.locator(STATUS)).toHaveText(`${count} ${count === 1 ? 'song' : 'songs'}`);
    for (let i = 0; i < count; i += 1) {
      const text = ((await results.nth(i).textContent()) ?? '').toLowerCase();
      expect(text, `result ${i} ("${text}") does not contain the query`).toContain('rain');
    }
    // The rails are replaced, not duplicated below the results.
    await expect(page.locator(RAILS)).toBeHidden();
  });

  test('a garbage query shows the no-match copy and a way out', async ({ page }) => {
    await page.goto('/');
    await page.locator(INPUT).fill('zzzqqqx');

    await expect(page.locator(EMPTY)).toBeVisible();
    await expect(page.locator(EMPTY)).toContainText('No songs match that.');
    await expect(page.locator(RESULTS)).toHaveCount(0);
    await expect(page.locator(STATUS)).toHaveText('No songs match that.');
    // The empty panel is not a dead end: it carries the mood chips.
    expect(await page.locator(`${EMPTY} a[href^="/mood/"]`).count()).toBeGreaterThan(0);
  });

  test('Escape restores the rails and clears the field', async ({ page }) => {
    await page.goto('/');
    await page.locator(INPUT).fill('rain');
    await expect(page.locator(RESULTS).first()).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(page.locator(RAILS)).toBeVisible();
    await expect(page.locator(PANEL)).toBeHidden();
    await expect(page.locator(INPUT)).toHaveValue('');
    await expect(page.locator(STATUS)).toHaveText('');
  });

  test('Enter opens the top result', async ({ page }) => {
    await page.goto('/');
    await page.locator(INPUT).fill('rain');
    await expect(page.locator(RESULTS).first()).toBeVisible();

    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(/\/track\/rain-on-the-coromandel\/$/);
    await expect(page.locator('h1.track-title')).toHaveText('Rain on the Coromandel');
  });

  test('/ focuses the field from the page body', async ({ page }) => {
    await page.goto('/');
    await page.locator('body').click({ position: { x: 5, y: 400 } });
    await page.keyboard.press('/');
    await expect(page.locator(INPUT)).toBeFocused();
  });
});
