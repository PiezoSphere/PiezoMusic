// Mood pages (SPEC §6): a page for every one of the eight moods, tracks listed
// when the mood has any, an empty state with a way out when it does not, and
// navigation that never links a mood page that was not built.
//
// `/mood/sad/` was a 404 with a live link from the home page; that is the bug the
// second and third tests exist for.
import { expect, test } from '@playwright/test';
import { catalog, populatedMoods } from './support.ts';

test.describe('mood pages', () => {
  test('a populated mood lists exactly its tracks', async ({ page }) => {
    const populated = [...populatedMoods()].sort();
    const mood = populated[0];
    expect(mood, 'the catalog has no populated mood').toBeTruthy();
    const expected = catalog().filter((track) => track.mood === mood);

    await page.goto(`/mood/${mood}/`);

    const cards = page.locator('ul.grid li.sleeve-card');
    await expect(cards).toHaveCount(expected.length);
    for (const track of expected) {
      await expect(page.locator(`a[href="/track/${track.slug}/"]`).first()).toBeVisible();
    }
    await expect(page.locator('[data-empty-state]')).toHaveCount(0);
  });

  test('/mood/sad/ shows the empty state and two ways out', async ({ page }) => {
    // `sad` is in the mood set but has no tracks in the catalog; the test would
    // stop being about the empty state the day one is added, so it says so.
    test.skip(
      populatedMoods().has('sad'),
      'the catalog now has a sad track: pick another unpopulated mood for this test',
    );

    await page.goto('/mood/sad/');
    const empty = page.locator('[data-empty-state]');
    await expect(empty).toBeVisible();
    await expect(empty).toContainText('No songs in this mood yet.');
    await expect(page.locator('ul.grid li.sleeve-card')).toHaveCount(0);

    const ways = empty.locator('a[href]');
    expect(await ways.count()).toBeGreaterThanOrEqual(2);
  });

  test('every mood link on every page resolves to a built page', async ({ page }) => {
    const populated = populatedMoods();
    const pages = ['/', ...[...populated].sort().map((mood) => `/mood/${mood}/`)];
    const seen = new Set<string>();

    for (const path of pages) {
      const response = await page.goto(path);
      expect(response?.status(), `${path} did not load`).toBe(200);
      const hrefs = await page
        .locator('a[href^="/mood/"]')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
      for (const href of hrefs) seen.add(href);
    }

    expect(seen.size).toBeGreaterThan(0);
    for (const href of seen) {
      const mood = /^\/mood\/([a-z]+)\/$/.exec(href)?.[1] ?? '';
      expect(populated.has(mood), `${href} is linked but ${mood} has no tracks`).toBe(true);
      const status = (await page.request.get(href)).status();
      expect(status, `${href} is linked but did not answer 200`).toBe(200);
    }
  });
});
