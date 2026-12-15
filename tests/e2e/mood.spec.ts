// Mood pages (SPEC §6): a page for every one of the eight moods, tracks listed
// when the mood has any, an empty state with a way out when it does not, and
// navigation that never links a mood page that was not built.
//
// `/mood/sad/` was a 404 with a live link from the home page; that is the bug the
// second and third tests exist for.
//
// No test here may skip. The empty state used to be guarded by
// `test.skip(populatedMoods().has('sad'), …)`, which was true from the day the
// catalog gained a sad track: the browser suite then claimed coverage it had
// never run (Docs/REVIEW B24). The deterministic empty-page coverage lives in
// `tests/pages.test.ts`, which builds a fixture with a mood emptied; this suite
// asserts the browser half of the same contract in both directions — a page with
// no cards must show the empty state, and one with cards must not.
import { expect, test } from '@playwright/test';
import { MOODS } from '../../shared/tracks.ts';
import { catalog, populatedMoods } from './support.ts';

test.describe('mood pages', () => {
  test('a populated mood lists exactly its tracks', async ({ page }) => {
    const populated = [...populatedMoods()].sort();
    expect(populated.length, 'the catalog has no populated mood').toBeGreaterThan(0);
    const mood = populated[0] as string;
    const expected = catalog().filter((track) => track.mood === mood);

    await page.goto(`/mood/${mood}/`);

    const cards = page.locator('ul.grid li.sleeve-card');
    await expect(cards).toHaveCount(expected.length);
    for (const track of expected) {
      await expect(page.locator(`a[href="/track/${track.slug}/"]`).first()).toBeVisible();
    }
    await expect(page.locator('[data-empty-state]')).toHaveCount(0);
  });

  test('every mood page has either cards or an empty state with two ways out', async ({ page }) => {
    // `MOODS` is the whole set the build emits a page for, not the moods with
    // tracks: the assertion has to hold for a page nobody linked to.
    const empty: string[] = [];
    for (const mood of MOODS) {
      const response = await page.goto(`/mood/${mood}/`);
      expect(response?.status(), `/mood/${mood}/ did not load`).toBe(200);

      const cards = await page.locator('ul.grid li.sleeve-card').count();
      const emptyState = page.locator('[data-empty-state]');
      const emptyStates = await emptyState.count();
      expect(
        (cards > 0) !== (emptyStates === 1),
        `/mood/${mood}/ must have cards or an empty state, not both/neither`,
      ).toBe(true);

      if (emptyStates === 0) {
        expect(cards, `/mood/${mood}/ shows neither cards nor an explanation`).toBeGreaterThan(0);
        continue;
      }

      empty.push(mood);
      await expect(emptyState).toBeVisible();
      await expect(emptyState).toContainText('No songs in this mood yet.');
      // Two ways out: home, and a mood that has songs.
      const ways = emptyState.locator('a[href]');
      expect(await ways.count()).toBeGreaterThanOrEqual(2);
      const hrefs = await ways.evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
      expect(hrefs).toContain('/');
      expect(hrefs.some((href) => href.startsWith('/mood/') && href !== `/mood/${mood}/`)).toBe(true);
      // And the page carries the ad slot every page carries (SPEC §10).
      await expect(page.locator('[data-ad-slot]')).toHaveCount(1);
    }

    // The catalog populates all eight moods today, so `empty` is usually empty.
    // That is not a skip: the loop above proved the alternative branch for every
    // mood page, and `tests/pages.test.ts` proves the empty branch against a
    // fixture build that empties one mood on purpose.
    if (empty.length === 0) expect(populatedMoods().size).toBe(MOODS.length);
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
