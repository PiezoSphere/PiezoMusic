// Search (SPEC §5): a static index fetched only after the reader touches the
// field, ranking over title/tags/mood, and the rails back on Escape.
//
// The load-time fetch assertion is the important one: an index fetched on load
// is bytes every reader pays for and nobody asked for, and it is invisible to
// every check that only reads the built HTML.
import { expect, test } from '@playwright/test';
import { localizePath } from '../../shared/i18n/locales.ts';
import { t } from '../../shared/i18n/format.ts';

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
    // The panel caps the list, so the count line is either the total or
    // "first N of M": both are honest, a bare N is not.
    await expect(page.locator(STATUS)).toHaveText(
      new RegExp(`^(first ${count} of \\d+ songs|${count} songs?)$`),
    );
    for (let i = 0; i < count; i += 1) {
      const text = ((await results.nth(i).textContent()) ?? '').toLowerCase();
      expect(text, `result ${i} ("${text}") does not contain the query`).toContain('rain');
    }
    // The rails are replaced, not duplicated below the results.
    await expect(page.locator(RAILS)).toBeHidden();
  });

  test('arrow keys move the highlight, Enter opens the highlighted row, and it wraps', async ({ page }) => {
    // Untested until now: the highlight was a CSS attribute, so a regression in
    // the arrow-key path (or in which row Enter opens) shipped green.
    await page.goto('/');
    await page.locator(INPUT).fill('chill');
    const results = page.locator(RESULTS);
    await expect(results.first()).toBeVisible();
    const count = await results.count();
    expect(count, 'the arrow-key test needs at least two rows').toBeGreaterThan(1);

    const input = page.locator(INPUT);
    const activeIndex = async () => results.evaluateAll((rows) => rows.findIndex((row) => row.dataset.active === 'true'));

    await input.press('ArrowDown');
    expect(await activeIndex()).toBe(0);
    // The highlight is a CSS attribute, so the status live region is what a
    // screen reader hears: it must name the row and the position.
    await expect(page.locator(STATUS)).toHaveText(/^1 of \d+: .+/);

    await input.press('ArrowDown');
    expect(await activeIndex()).toBe(1);
    await input.press('ArrowUp');
    expect(await activeIndex()).toBe(0);
    // ArrowUp from the top wraps to the last row.
    await input.press('ArrowUp');
    expect(await activeIndex()).toBe(count - 1);
  });

  test('Enter opens the highlighted row, not the first one', async ({ page }) => {
    await page.goto('/');
    await page.locator(INPUT).fill('chill');
    const results = page.locator(RESULTS);
    await expect(results.first()).toBeVisible();
    expect(await results.count()).toBeGreaterThan(1);

    // Down twice: whatever the first row is, the second is what Enter must open.
    const second = await results.nth(1).getAttribute('href');
    const first = await results.nth(0).getAttribute('href');
    expect(second).not.toBe(first);
    await page.locator(INPUT).press('ArrowDown');
    await page.locator(INPUT).press('ArrowDown');
    await page.locator(INPUT).press('Enter');
    await expect(page).toHaveURL(new RegExp(`${(second ?? '/track/').replace(/\//g, '\\/')}$`));
  });

  test('a garbage query shows the no-match copy and a way out', async ({ page }) => {
    await page.goto('/');
    await page.locator(INPUT).fill('zzzqqqx');

    await expect(page.locator(EMPTY)).toBeVisible();
    await expect(page.locator(EMPTY)).toContainText('No songs match that.');
    await expect(page.locator(RESULTS)).toHaveCount(0);
    await expect(page.locator(STATUS)).toHaveText('No songs match that.');
    // The empty panel is not a dead end: it offers one link to Browse (the
    // horizontal mood chips were removed from home).
    const escape = page.locator(`${EMPTY} a`);
    await expect(escape).toHaveCount(1);
    await expect(escape).toHaveAttribute('href', '/browse/');
    await expect(page.locator(`${EMPTY} nav.chips`)).toHaveCount(0);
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

  test('?q= deep links always show results on hard load even with delayed eager assets', async ({ page }) => {
    await page.route('**/fonts/*.woff2', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 350));
      await route.continue();
    });
    await page.route('**/covers/*.webp', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 450));
      await route.continue();
    });

    await page.goto('/?q=rain', { waitUntil: 'load' });
    await expect(page.locator(RESULTS).first()).toBeVisible();
    await expect(page.locator(RESULTS).first()).toHaveAttribute('href', '/track/rain-on-the-coromandel/');
    await expect(page.locator(INPUT)).toHaveValue('rain');
    await expect(page.locator(RAILS)).toBeHidden();
    await page.waitForTimeout(300);
    await expect(page.locator(RESULTS).first()).toBeVisible();
    await expect(page.locator(STATUS)).not.toHaveText(t('en', 'search.failed'));

    await page.goto(localizePath('es', '/') + '?q=rain', { waitUntil: 'load' });
    await expect(page.locator(RESULTS).first()).toBeVisible();
    await expect(page.locator(RESULTS).first()).toHaveAttribute('href', '/es/track/rain-on-the-coromandel/');
    await page.waitForTimeout(300);
    await expect(page.locator(RESULTS).first()).toBeVisible();
  });

  test('a failed /search.json recovers on refocus and re-runs the existing query', async ({ page }) => {
    let fail = true;
    await page.route('**/search.json', (route) => (fail ? route.abort() : route.continue()));
    await page.goto('/?q=rain');
    await expect(page.locator(STATUS)).toHaveText(t('en', 'search.failed'));
    await expect(page.locator(RESULTS)).toHaveCount(0);

    fail = false;
    await page.locator(INPUT).click();
    await expect(page.locator(RESULTS).first()).toBeVisible();
    await expect(page.locator(RESULTS).first()).toHaveAttribute('href', '/track/rain-on-the-coromandel/');
    await expect(page.locator(INPUT)).toHaveValue('rain');
    await expect(page.locator(STATUS)).not.toHaveText(t('en', 'search.failed'));
  });

  test('a failed /search.json recovers on typing and replaces the stale error', async ({ page }) => {
    let fail = true;
    await page.route('**/search.json', (route) => (fail ? route.abort() : route.continue()));
    await page.goto('/');
    await page.locator(INPUT).fill('rain');
    await expect(page.locator(STATUS)).toHaveText(t('en', 'search.failed'));

    fail = false;
    await page.locator(INPUT).fill('chill');
    await expect(page.locator(RESULTS).first()).toBeVisible();
    const firstText = ((await page.locator(RESULTS).first().textContent()) ?? '').toLowerCase();
    expect(firstText).toContain('chill');
    await expect(page.locator(STATUS)).not.toHaveText(t('en', 'search.failed'));
  });

  test('/ focuses the field from the page body', async ({ page }) => {
    await page.goto('/');
    await page.locator('body').click({ position: { x: 5, y: 400 } });
    await page.keyboard.press('/');
    await expect(page.locator(INPUT)).toBeFocused();
  });
});
