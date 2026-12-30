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
  test('every sleeve art actually decodes, illustrated or generated', async ({ page }) => {
    // A cover that 404s still renders an <img> with the right size, so nothing in
    // the HTML says it is broken: the only witness is the decoded bitmap. This is
    // what fails if covers/<slug>.webp is named wrong or a raster export is corrupt.
    await page.goto('/');
    const arts = page.locator('img.sleeve-art');
    const total = await arts.count();
    expect(total).toBeGreaterThan(0);

    // Scroll the page so lazy images actually load, then read every bitmap.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 400) {
        window.scrollTo(0, y);
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      window.scrollTo(0, 0);
    });
    const drawn = await arts.evaluateAll((nodes) =>
      nodes.map((node) => ({
        src: (node as HTMLImageElement).currentSrc.slice(0, 24),
        loaded: (node as HTMLImageElement).complete && (node as HTMLImageElement).naturalWidth > 0,
        ratio: (node as HTMLImageElement).naturalWidth / ((node as HTMLImageElement).naturalHeight || 1),
      })),
    );
    const broken = drawn.filter((art) => !art.loaded || Math.abs(art.ratio - 1) > 0.01);
    expect(broken, JSON.stringify(broken.slice(0, 3))).toEqual([]);
  });

  test('renders one rail per populated mood, with mood navigation in the sidebar instead of a home chip row', async ({ page }) => {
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

    // The horizontal mood-chip row was removed from home; mood navigation now
    // lives in the desktop sidebar (present in the DOM on every viewport).
    await expect(page.locator('[data-search-rails] nav.chips')).toHaveCount(0);
    await expect(page.locator('main nav.chips')).toHaveCount(0);
    const sidebarMoods = page.locator('nav.mood-sidebar a.sidebar-mood');
    await expect(sidebarMoods).toHaveCount(populated.size);
    const classes = await sidebarMoods.first().getAttribute('class');
    expect(classes).toMatch(/\btint-[a-z]+\b/);
  });

  test('mood links on home point only to moods that have tracks', async ({ page }) => {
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

  test('the theme survives a soft navigation, not only a reload', async ({ page }) => {
    // The reported bug: ClientRouter replaces <html>'s attributes with the
    // incoming document's, and that document was rendered without data-theme
    // (theme-boot.ts only runs on a hard load). A dark reader's page went light
    // on every link tap while localStorage still said dark - and a reload put it
    // back, which is why the reload test above never caught it.
    await page.goto('/');
    const html = page.locator('html');
    const before = await html.getAttribute('data-theme');
    await page.locator('[data-theme-toggle]').click();
    const chosen = await html.getAttribute('data-theme');
    expect(chosen).not.toBe(before);

    // A real in-app link: the mood chip / rail-all is a ClientRouter navigation.
    await page.locator('a.rail-all').first().click();
    await expect(page).toHaveURL(/\/mood\/[a-z]+\/$/);
    // The attribute is stamped on the incoming document before the swap, so the
    // page is not painted light first and then corrected.
    expect(await html.getAttribute('data-theme')).toBe(chosen);
    await expect(page.locator('[data-theme-toggle]')).toHaveAttribute(
      'aria-label',
      chosen === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
    );

    // The body actually renders in that theme, not just the attribute.
    const dark = chosen === 'dark';
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg, bg).toBe(dark ? 'rgb(23, 19, 15)' : 'rgb(255, 244, 230)');

    // And one more hop, to a track page, keeps it too.
    await page.locator('.grid a.sleeve-link').first().click();
    await expect(page).toHaveURL(/\/track\/[a-z0-9-]+\/$/);
    expect(await html.getAttribute('data-theme')).toBe(chosen);
  });

  test('stamps the theme onto the incoming document before the swap, not after page-load', async ({ page }) => {
    // REVIEW B27: the test above only proves the theme is *eventually* right, and
    // the astro:page-load listener re-applies it - so deleting the
    // astro:before-swap stamp still left that test green (18/18). This records
    // the state at astro:after-swap, which fires after the swap and *before*
    // page-load: if the stamp is gone, <html> has no data-theme at that moment
    // (the incoming document is rendered without one) and both assertions fail.
    interface ThemeMark {
      phase: string;
      live: string | null;
      incoming: string | null;
    }
    await page.addInitScript(() => {
      type Mark = { phase: string; live: string | null; incoming: string | null };
      const trace: Mark[] = [];
      (window as unknown as { __themeTrace: Mark[] }).__themeTrace = trace;
      let incoming: Document | null = null;
      document.addEventListener('astro:before-swap', (event) => {
        incoming = (event as Event & { newDocument?: Document }).newDocument ?? null;
        trace.push({ phase: 'before-swap', live: document.documentElement.getAttribute('data-theme'), incoming: null });
      });
      document.addEventListener('astro:after-swap', () => {
        trace.push({
          phase: 'after-swap',
          live: document.documentElement.getAttribute('data-theme'),
          incoming: incoming?.documentElement.getAttribute('data-theme') ?? null,
        });
      });
      document.addEventListener('astro:page-load', () => {
        trace.push({ phase: 'page-load', live: document.documentElement.getAttribute('data-theme'), incoming: null });
      });
    });

    await page.goto('/');
    const html = page.locator('html');
    const before = await html.getAttribute('data-theme');
    await page.locator('[data-theme-toggle]').click();
    const chosen = await html.getAttribute('data-theme');
    expect(chosen).not.toBe(before);

    // Drop the hard-load marks: only the soft navigation's events are under test.
    await page.evaluate(() => {
      (window as unknown as { __themeTrace: ThemeMark[] }).__themeTrace.length = 0;
    });

    await page.locator('a.rail-all').first().click();
    await expect(page).toHaveURL(/\/mood\/[a-z]+\/$/);

    const trace = await page.evaluate(
      () => (window as unknown as { __themeTrace: ThemeMark[] }).__themeTrace,
    );
    const afterSwap = trace.filter((mark) => mark.phase === 'after-swap');
    expect(afterSwap.length).toBeGreaterThan(0);
    for (const mark of afterSwap) {
      // The live <html> already carries the reader's choice ...
      expect(mark.live, JSON.stringify(trace)).toBe(chosen);
      // ... because the incoming document was stamped before event.swap() ran.
      expect(mark.incoming, JSON.stringify(trace)).toBe(chosen);
    }
    for (const mark of trace.filter((entry) => entry.phase === 'page-load')) expect(mark.live).toBe(chosen);
  });

  test('the theme follows the OS preference when the reader has not chosen', async ({ browser }) => {
    // No stored record: theme-boot.ts resolves prefers-color-scheme, and the
    // same rule has to hold after a soft navigation.
    const context = await browser.newContext({ colorScheme: 'dark' });
    const page = await context.newPage();
    await page.goto('/');
    expect(await page.locator('html').getAttribute('data-theme')).toBe('dark');
    await page.locator('a.rail-all').first().click();
    await expect(page).toHaveURL(/\/mood\/[a-z]+\/$/);
    expect(await page.locator('html').getAttribute('data-theme')).toBe('dark');
    await context.close();
  });

  test('a reserved ad slot sits below the content on every page that carries one', async ({ page }) => {
    // SPEC §10: one banner slot per page, height reserved, never above the fold.
    // It was invisible everywhere because AdSlot only rendered with
    // PUBLIC_AD_SLOT=on; the reserved space now shows by default (no third-party
    // request - it is markup, not an ad).
    const requests: string[] = [];
    page.on('request', (request) => {
      if (!request.url().startsWith(BASE_URL)) requests.push(request.url());
    });

    await page.goto('/');
    const slots = page.locator('[data-ad-slot]');
    await expect(slots).toHaveCount(1);
    const slot = slots.first();
    await expect(slot.locator('a')).toHaveAttribute('href', 'https://www.buymeacoffee.com/piezosphere');
    await expect(slot.locator('img')).toHaveAttribute('src', '/buy-me-a-coffee.png');
    await expect(slot.locator('img')).toHaveAttribute('alt', 'Buy me a coffee');
    await expect(slot).not.toContainText('Reserved space for advertising');
    // Below the rails, not above the fold: its top edge is past the first rail.
    const metrics = await page.evaluate(() => {
      const ad = document.querySelector('[data-ad-slot]')?.getBoundingClientRect();
      const firstRail = document.querySelector('.rail-grid .rail')?.getBoundingClientRect();
      return { adTop: ad?.top ?? 0, railBottom: firstRail?.bottom ?? 0, height: ad?.height ?? 0 };
    });
    expect(metrics.adTop).toBeGreaterThan(metrics.railBottom);
    // Reserved height, so a fill cannot shift the layout.
    expect(metrics.height).toBeGreaterThanOrEqual(100);

    for (const path of ['/mood/happy/', `/track/${catalog()[0]?.slug ?? 'rain-on-the-coromandel'}/`]) {
      await page.goto(path);
      await expect(page.locator('[data-ad-slot]')).toHaveCount(1);
    }

    // Nothing third-party was requested while rendering a placeholder.
    expect(requests).toEqual([]);
  });

  test('the sleeve count equals the catalog', async ({ page }) => {
    await page.goto('/');
    // One card per track: the rails are derived from the collection, so a track
    // that is in content/tracks but missing from the home page is a data bug
    // that no type checks.
    await expect(page.locator('li.sleeve-card')).toHaveCount(catalog().length);
  });

  test('the hero Play song zone starts the featured track on / and pauses on a second tap', async ({ page }) => {
    const audioRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().endsWith('.mp3') || request.url().endsWith('/queue.json')) audioRequests.push(request.url());
    });
    await page.goto('/', { waitUntil: 'load' });

    const hero = page.locator('[data-hero-play]');
    const play = hero.locator('button[data-play]');
    await expect(hero).toBeVisible();
    await expect(play).toContainText('Play this track');
    const expected = catalog().find((track) => track.kind === 'walzer');
    expect(expected).toBeTruthy();
    await expect(play).toHaveAttribute('data-slug', expected?.slug ?? '');
    await expect(hero).toContainText(expected?.title ?? '');
    await expect(hero).toContainText(expected?.mood.toUpperCase() ?? '');

    // Nothing is requested or loaded before the tap.
    const audio = page.locator('[data-player-audio]');
    expect(await audio.getAttribute('src')).toBeNull();
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'false');
    expect(audioRequests).toEqual([]);

    await play.click();
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');
    await expect.poll(async () => audio.evaluate((el) => (el as HTMLAudioElement).src)).not.toBe('');
    await expect.poll(async () => audio.evaluate((el) => (el as HTMLAudioElement).paused)).toBe(false);
    await expect(play).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-mini]')).toBeVisible();
    await expect(page).toHaveURL(BASE_URL + '/');

    await play.click();
    await expect(page.locator('html')).toHaveAttribute('data-playing', 'false');
    await expect.poll(async () => audio.evaluate((el) => (el as HTMLAudioElement).paused)).toBe(true);
    await expect(play).toHaveAttribute('aria-pressed', 'false');
    await expect(page).toHaveURL(BASE_URL + '/');
  });
});
