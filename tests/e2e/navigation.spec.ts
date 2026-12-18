// Persistent navigation, breadcrumbs, Browse/Settings and the mobile bottom stack.
import { expect, test } from '@playwright/test';
import { catalog, populatedMoods } from './support.ts';

const TABS = 'nav.mobile-tabs[aria-label="Primary"]';
const SIDEBAR = 'nav.mood-sidebar[aria-label="Browse moods"]';

test.describe('navigation and pages', () => {
  test('mood and track pages show the visible breadcrumb trail, last item current', async ({ page }) => {
    await page.goto('/mood/chill/');
    const moodCrumb = page.locator('nav.breadcrumbs[aria-label="Breadcrumb"]');
    await expect(moodCrumb).toBeVisible();
    await expect(moodCrumb.locator('ol > li')).toHaveCount(2);
    await expect(moodCrumb.locator('a[href="/"]')).toHaveText('Home');
    await expect(moodCrumb.locator('[aria-current="page"]')).toHaveText('Chill');
    await expect(moodCrumb.locator('[aria-current="page"]')).toHaveCount(1);

    const track = catalog()[0];
    expect(track).toBeTruthy();
    await page.goto(`/track/${track?.slug}/`);
    const trackCrumb = page.locator('nav.breadcrumbs[aria-label="Breadcrumb"]');
    await expect(trackCrumb.locator('a[href="/"]')).toHaveText('Home');
    await expect(trackCrumb.locator(`a[href="/mood/${track?.mood}/"]`)).toBeVisible();
    await expect(trackCrumb.locator('[aria-current="page"]')).toHaveText(track?.title ?? '');
    await expect(trackCrumb.locator('a[aria-current="page"]')).toHaveCount(0);
    await expect(trackCrumb.locator('.crumb-sep[aria-hidden="true"]')).toHaveCount(2);
  });

  test('mobile tab bar has four links and marks the active route', async ({ page }) => {
    await page.goto('/');
    const tabs = page.locator(TABS);
    await expect(tabs).toBeVisible();
    await expect(tabs.locator('a')).toHaveCount(4);
    const hrefs = await tabs.locator('a').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    expect(hrefs).toEqual(['/', '/browse/', '/?focus=search', '/settings/']);
    await expect(tabs.locator('a[href="/"]')).toHaveAttribute('aria-current', 'page');

    await tabs.locator('a[href="/browse/"]').click();
    await expect(page).toHaveURL(/\/browse\/$/);
    await expect(page.locator(`${TABS} a[href="/browse/"]`)).toHaveAttribute('aria-current', 'page');

    await page.locator('.mood-directory a[href="/mood/chill/"]').click();
    await expect(page).toHaveURL(/\/mood\/chill\/$/);
    await expect(page.locator(`${TABS} a[href="/browse/"]`)).toHaveAttribute('aria-current', 'page');

    await page.locator(`${TABS} a[href="/settings/"]`).click();
    await expect(page).toHaveURL(/\/settings\/$/);
    await expect(page.locator(`${TABS} a[href="/settings/"]`)).toHaveAttribute('aria-current', 'page');
  });

  test('Search tab lands on home, focuses the field, and does not fetch the index early', async ({ page }) => {
    const indexRequests: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/search.json') indexRequests.push(request.url());
    });

    await page.goto('/browse/');
    await page.locator(`${TABS} a[href="/?focus=search"]`).click();
    await expect(page).toHaveURL(/\/\?focus=search$/);
    const input = page.locator('[data-search-input]');
    await expect(input).toBeFocused();
    // Focusing the field from the tab must not fetch until the reader types or
    // deliberately activates it.
    expect(indexRequests).toHaveLength(0);

    await input.fill('rain');
    await expect(page.locator('[data-search-results] a.search-result').first()).toBeVisible();
    expect(indexRequests).toHaveLength(1);
  });

  test('Search tab is current on focus/q URLs and Home is restored on plain /', async ({ page }) => {
    const searchTab = page.locator(`${TABS} a[href="/?focus=search"]`);
    const homeTab = page.locator(`${TABS} a[href="/"]`);

    const sidebarAll = page.locator('nav.mood-sidebar .sidebar-all');
    await page.goto('/?focus=search');
    await expect(searchTab).toHaveAttribute('aria-current', 'page');
    await expect(homeTab).not.toHaveAttribute('aria-current', 'page');
    await expect(sidebarAll).not.toHaveAttribute('aria-current', 'page');

    await page.goto('/?q=rain');
    await expect(searchTab).toHaveAttribute('aria-current', 'page');
    await expect(homeTab).not.toHaveAttribute('aria-current', 'page');
    await expect(sidebarAll).not.toHaveAttribute('aria-current', 'page');

    await page.goto('/');
    await expect(homeTab).toHaveAttribute('aria-current', 'page');
    await expect(searchTab).not.toHaveAttribute('aria-current', 'page');
    await expect(sidebarAll).toHaveAttribute('aria-current', 'page');
  });

  test('/browse/ lists all eight moods with counts and links', async ({ page }) => {
    await page.goto('/browse/');
    const items = page.locator('.mood-directory a.mood-directory-item');
    await expect(items).toHaveCount(8);
    for (const mood of ['chill', 'focus', 'happy', 'romantic', 'sad', 'workout', 'festive', 'sleep']) {
      await expect(page.locator(`.mood-directory a[href="/mood/${mood}/"]`)).toBeVisible();
    }
    const expected = catalog().filter((track) => track.mood === 'chill').length;
    await expect(page.locator('.mood-directory a[href="/mood/chill/"]')).toContainText(`${expected}`);
    await expect(page.locator('[data-ad-slot]')).toHaveCount(1);
  });

  test('/settings/ theme control works and stays in sync with the header toggle', async ({ page }) => {
    await page.goto('/settings/');
    await expect(page.locator('.prose')).toContainText('stored locally on this device only');
    for (const href of ['/privacy/', '/credits/', '/takedown/']) {
      await expect(page.locator(`.prose a[href="${href}"]`)).toBeVisible();
    }
    await expect(page.locator('[data-ad-slot]')).toHaveCount(1);

    const toggles = page.locator('[data-theme-toggle]');
    await expect(toggles).toHaveCount(2);
    const html = page.locator('html');
    const before = await html.getAttribute('data-theme');
    await toggles.nth(1).click();
    const after = await html.getAttribute('data-theme');
    expect(after).not.toBe(before);
    await expect(toggles.nth(0)).toHaveAttribute('aria-pressed', after === 'dark' ? 'true' : 'false');
    await expect(toggles.nth(0)).toHaveAttribute(
      'aria-label',
      after === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
    );
    // Settings button's accessible name includes its visible label; aria-pressed
    // carries the state, while the header icon keeps the dynamic action name.
    await expect(toggles.nth(1)).toHaveAttribute('aria-pressed', after === 'dark' ? 'true' : 'false');
    await expect(toggles.nth(1)).toHaveAttribute('aria-label', 'Switch theme');
    await expect(toggles.nth(1)).toContainText('Switch theme');
  });

  test('desktop shows the sidebar, hides the tab bar, and marks the current mood', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const populated = populatedMoods();

    await page.goto('/');
    await expect(page.locator(SIDEBAR)).toBeVisible();
    await expect(page.locator(TABS)).toBeHidden();
    await expect(page.locator('main nav.chips')).toHaveCount(0);
    await expect(page.locator(`${SIDEBAR} .sidebar-all`)).toContainText(String(catalog().length));
    await expect(page.locator(`${SIDEBAR} .sidebar-mood`)).toHaveCount(populated.size);
    for (const entry of await page.locator(`${SIDEBAR} .sidebar-mood`).all()) {
      expect(await entry.getAttribute('class')).toMatch(/\btint-[a-z]+\b/);
      const box = await entry.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }

    const mood = [...populated].sort()[0] as string;
    const moodLink = page.locator(`${SIDEBAR} a[href="/mood/${mood}/"]`);
    await expect(moodLink).toHaveClass(new RegExp(`\\btint-${mood}\\b`));
    await moodLink.click();
    await expect(page).toHaveURL(new RegExp(`/mood/${mood}/$`));
    await expect(page.locator(`${SIDEBAR} a[href="/mood/${mood}/"]`)).toHaveAttribute('aria-current', 'page');

    const track = catalog().find((entry) => entry.mood === mood);
    expect(track).toBeTruthy();
    await page.goto(`/track/${track?.slug}/`);
    await expect(page.locator(`${SIDEBAR} a[href="/mood/${mood}/"]`)).toHaveAttribute('aria-current', 'page');

    // Desktop can reach the new pages from the sidebar.
    await page.locator('nav.sidebar-links a[href="/browse/"]').click();
    await expect(page).toHaveURL(/\/browse\/$/);
    await expect(page.locator('nav.sidebar-links a[href="/browse/"]')).toHaveAttribute('aria-current', 'page');
    await page.locator('nav.sidebar-links a[href="/settings/"]').click();
    await expect(page).toHaveURL(/\/settings\/$/);
    await expect(page.locator('nav.sidebar-links a[href="/settings/"]')).toHaveAttribute('aria-current', 'page');
    await context.close();
  });

  test('desktop home rails stay readable at 1024/1200/1280 with intentional scroll only at 1024', async ({ browser }) => {
    for (const width of [1024, 1200, 1280]) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage();
      await page.goto('/');

      const metrics = await page.evaluate(() => {
        const cards = [...document.querySelectorAll<HTMLElement>('.rail-grid .sleeve-card')];
        const widths = cards.map((card) => card.getBoundingClientRect().width);
        const metas = [...document.querySelectorAll<HTMLElement>('.rail-grid .sleeve-meta')].map((meta) => {
          const card = meta.closest('.sleeve-card')?.getBoundingClientRect();
          const box = meta.getBoundingClientRect();
          return { left: box.left, right: box.right, cardLeft: card?.left ?? 0, cardRight: card?.right ?? 0 };
        });
        const tracks = [...document.querySelectorAll<HTMLElement>('.rail-grid .rail-track')];
        return {
          innerWidth: window.innerWidth,
          docScrollWidth: document.documentElement.scrollWidth,
          bodyScrollWidth: document.body.scrollWidth,
          minCardWidth: Math.min(...widths),
          meta: metas,
          railOverflow: tracks.map((track) => track.scrollWidth > track.clientWidth + 4),
          railOverflowingVisible: tracks.every(
            (track) => track.scrollWidth <= track.clientWidth + 4 || getComputedStyle(track).overflowX === 'auto',
          ),
        };
      });

      expect(metrics.docScrollWidth, `document overflow at ${width}`).toBeLessThanOrEqual(metrics.innerWidth + 1);
      expect(metrics.bodyScrollWidth, `body overflow at ${width}`).toBeLessThanOrEqual(metrics.innerWidth + 1);
      expect(metrics.railOverflowingVisible, `overflowing rails must scroll at ${width}`).toBe(true);
      if (width >= 1200) {
        expect(metrics.railOverflow.some(Boolean), `1200+ rails fit without scroll at ${width}`).toBe(false);
      } else {
        expect(metrics.railOverflow.some(Boolean), '1024 keeps a readable card floor via horizontal scroll').toBe(true);
      }
      // 1024 has ~708px of main column; cards must stay a readable floor.
      expect(metrics.minCardWidth, `card width at ${width}`).toBeGreaterThanOrEqual(width >= 1200 ? 160 : 150);
      for (const meta of metrics.meta) {
        expect(meta.left, `meta left at ${width}`).toBeGreaterThanOrEqual(meta.cardLeft - 1);
        expect(meta.right, `meta right at ${width}`).toBeLessThanOrEqual(meta.cardRight + 1);
      }
      await context.close();
    }
  });

  test('desktop home rail Play/Pause pills are never ellipsized at 1024 or 1280, paused or playing', async ({ browser }) => {
    for (const width of [1024, 1280]) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage();
      await page.goto('/');

      const labelsFit = async (): Promise<string[]> =>
        page.evaluate(() => {
          const problems: string[] = [];
          for (const pill of document.querySelectorAll<HTMLElement>('.rail-grid .sleeve-play-pill')) {
            for (const span of pill.querySelectorAll<HTMLElement>('span')) {
              if (span.closest('.eq')) continue;
              const style = getComputedStyle(span);
              if (style.display === 'none' || span.getClientRects().length === 0) continue;
              if (span.scrollWidth > span.clientWidth + 1) {
                problems.push(`${span.textContent ?? ''}: ${span.scrollWidth}>${span.clientWidth}`);
              }
            }
          }
          return problems;
        });

      expect(await labelsFit(), `paused pill label ellipsized at ${width}`).toEqual([]);
      await page.locator('.rail-grid li.sleeve-card button[data-play]').first().click();
      await expect(page.locator('html')).toHaveAttribute('data-playing', 'true');
      await expect(page.locator('.rail-grid li.sleeve-card button[data-play]').first()).toHaveAttribute('aria-pressed', 'true');
      expect(await labelsFit(), `playing/Pause pill label ellipsized at ${width}`).toEqual([]);
      await context.close();
    }
  });

  test('mobile bottom stack does not overlap content or controls', async ({ page }) => {
    await page.goto('/mood/chill/');
    const tabs = page.locator(TABS);
    await expect(tabs).toBeVisible();

    for (const label of ['Home', 'Browse', 'Search', 'Settings']) {
      const item = tabs.locator(`a:has-text("${label}")`);
      const box = await item.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
      const size = await item.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      expect(size).toBeGreaterThanOrEqual(12);
    }

    // Tap Play so the mini-player appears, then check it sits above the tab bar.
    await page.locator('.grid button[data-play]').first().click();
    const mini = page.locator('[data-mini]');
    await expect(mini).toBeVisible();

    const measure = () =>
      page.evaluate(() => {
        const tab = document.querySelector('nav.mobile-tabs')?.getBoundingClientRect();
        const player = document.querySelector('[data-mini]')?.getBoundingClientRect();
        const main = document.querySelector('main#main');
        return {
          tabTop: tab?.top ?? 0,
          tabBottom: tab?.bottom ?? 0,
          playerBottom: player?.bottom ?? 0,
          viewport: window.innerHeight,
          mainPadBottom: main ? parseFloat(getComputedStyle(main).paddingBottom) : 0,
          tabHeight: tab?.height ?? 0,
        };
      });
    // The mini-player slides in over 160ms; wait for the stacked geometry to settle.
    await expect.poll(async () => {
      const m = await measure();
      return m.playerBottom <= m.tabTop + 1;
    }).toBe(true);
    const geometry = await measure();
    expect(geometry.tabBottom).toBeLessThanOrEqual(geometry.viewport + 1);
    expect(geometry.playerBottom).toBeLessThanOrEqual(geometry.tabTop + 1);
    expect(geometry.mainPadBottom).toBeGreaterThanOrEqual(geometry.tabHeight);

    // Scroll to the end: the ad slot must be able to clear the fixed stack.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const ad = page.locator('[data-ad-slot]');
    await expect(ad).toBeVisible();
    const adBottom = await ad.evaluate((el) => el.getBoundingClientRect().bottom);
    const tabTop = await tabs.evaluate((el) => el.getBoundingClientRect().top);
    expect(adBottom).toBeLessThanOrEqual(tabTop + 1);
  });
});
