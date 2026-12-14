// Accessibility (SPEC §4 hard constraint, DESIGN): axe over the four shapes of
// page this site has — home, a track page, a mood page, and the search panel with
// results in it (a state that only exists after typing, so no static check sees it).
//
// Only serious and critical violations fail: axe's "minor"/"moderate" band is
// advice, and a gate that fails on advice gets disabled. Zero serious/critical is
// the line this project holds.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { PLAYER_TRACK } from './support.ts';

const FAILING_IMPACTS = ['serious', 'critical'];

async function expectNoSeriousViolations(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page }).analyze();
  const bad = results.violations.filter((violation) => FAILING_IMPACTS.includes(violation.impact ?? ''));
  const summary = bad
    .map((violation) => `${violation.id} (${violation.impact}): ${violation.help} → ${violation.nodes[0]?.target.join(' ')}`)
    .join('\n');
  expect(bad, `${label} has ${bad.length} serious/critical axe violation(s):\n${summary}`).toHaveLength(0);
}

test.describe('accessibility', () => {
  test('home has no serious or critical violations', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('li.sleeve-card').first()).toBeVisible();
    await expectNoSeriousViolations(page, '/');
  });

  test('a track page has no serious or critical violations', async ({ page }) => {
    await page.goto(`/track/${PLAYER_TRACK}/`);
    await expect(page.locator('h1.track-title')).toBeVisible();
    await expectNoSeriousViolations(page, `/track/${PLAYER_TRACK}/`);
  });

  test('a mood page has no serious or critical violations', async ({ page }) => {
    await page.goto('/mood/chill/');
    await expect(page.locator('h1.display')).toBeVisible();
    await expectNoSeriousViolations(page, '/mood/chill/');
  });

  test('expanded search results have no serious or critical violations', async ({ page }) => {
    await page.goto('/');
    // "a" matches every track, so the panel is full: this is the state with the
    // most links, the most repeated text and the live region announcing a count.
    await page.locator('[data-search-input]').fill('a');
    await expect(page.locator('[data-search-results] a.search-result').first()).toBeVisible();
    await expectNoSeriousViolations(page, 'search results on /');
  });
});
