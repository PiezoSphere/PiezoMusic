// Analytics (SPEC §9): the only third-party script this site can load, and only
// after the reader has pressed Play.
//
// These assertions are the ones that cannot be made by reading the built HTML:
// "no request before the tap" is a runtime property, and the failure mode it
// guards (a preconnect, a cookie, a preloaded gtag chunk) is invisible to every
// static check. The suite skips itself when the tree on disk has no measurement
// id; CI runs this file a second time against a build with PUBLIC_GA_ID set, so
// both branches are exercised rather than one being assumed.
import { expect, test } from '@playwright/test';
import { BASE_URL, PLAYER_TRACK } from './support.ts';

const GA_HOSTS = /(googletagmanager|google-analytics|analytics\.google)/;
const PLAY = '[data-now-playing] button[data-play]';

test.describe('analytics', () => {
  test('is off in this build: nothing loads, nothing is measured', async ({ page }) => {
    // Attached before the first navigation: a preconnect or a preloaded chunk in
    // the document would otherwise happen before this test is watching.
    const requests: string[] = [];
    page.on('request', (request) => {
      if (GA_HOSTS.test(request.url())) requests.push(request.url());
    });

    await page.goto(BASE_URL + '/', { waitUntil: 'load' });
    const enabled = await page.evaluate(() => Boolean(document.documentElement.dataset.analytics));
    test.skip(enabled, 'this build has a measurement id; the analytics-on specs below cover it');

    await page.locator(`[href="/track/${PLAYER_TRACK}/"]`).first().click();
    await page.locator(PLAY).first().click().catch(() => {});
    await page.waitForTimeout(1200);
    expect(requests, 'a build without PUBLIC_GA_ID must never contact a measurement host').toEqual([]);
  });

  test.describe('with a measurement id', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(BASE_URL + '/', { waitUntil: 'load' });
      const enabled = await page.evaluate(() => Boolean(document.documentElement.dataset.analytics));
      test.skip(!enabled, 'this build has no measurement id (set PUBLIC_GA_ID and rebuild)');
    });

    test('sends nothing before the first Play, and exactly one gtag.js after it', async ({ page }) => {
      const script: string[] = [];
      page.on('request', (request) => {
        if (/\/gtag\/js/.test(request.url())) script.push(request.url());
      });
      // Fulfil the tag locally: the assertion is about what this site requests,
      // and a real request would make CI depend on Google being reachable.
      await page.route(/googletagmanager\.com/, (route) =>
        route.fulfill({ status: 200, contentType: 'text/javascript', body: '/* gtag stub */' }),
      );

      await page.reload({ waitUntil: 'load' });
      await page.waitForTimeout(800);
      expect(script, 'gtag.js was requested before a Play tap').toHaveLength(0);
      expect(await page.evaluate(() => (window as { dataLayer?: unknown[] }).dataLayer?.length ?? 0)).toBe(0);

      await page.locator(`[href="/track/${PLAYER_TRACK}/"]`).first().click();
      await page.locator(PLAY).first().click();
      await expect.poll(() => script.length).toBe(1);

      const layer = await page.evaluate(() =>
        ((window as { dataLayer?: unknown[][] }).dataLayer ?? []).map((entry) =>
          Array.from(entry).slice(0, 2).map(String),
        ),
      );
      expect(layer[0]).toEqual(['js', expect.any(String)]);
      expect(layer[1]?.[0]).toBe('config');
      expect(layer.some(([kind, name]) => kind === 'event' && name === 'page_view')).toBe(true);
    });

    test('counts one page view per soft navigation, and never re-injects the tag', async ({ page }) => {
      const script: string[] = [];
      page.on('request', (request) => {
        if (/\/gtag\/js/.test(request.url())) script.push(request.url());
      });
      await page.route(/googletagmanager\.com/, (route) =>
        route.fulfill({ status: 200, contentType: 'text/javascript', body: '/* gtag stub */' }),
      );

      await page.locator(`[href="/track/${PLAYER_TRACK}/"]`).first().click();
      await page.locator(PLAY).first().tap().catch(() => page.locator(PLAY).first().click());
      await expect.poll(() => script.length).toBe(1);

      const views = () =>
        page.evaluate(
          () =>
            ((window as { dataLayer?: unknown[][] }).dataLayer ?? []).filter(
              (entry) => entry[0] === 'event' && entry[1] === 'page_view',
            ).length,
        );
      await expect.poll(views).toBe(1);

      // A soft navigation fires astro:page-load, which the loader hooks once.
      // "All music" is the track page's own way back to the home page.
      await page.locator('main a[href="/"]').first().click();
      await expect.poll(views).toBe(2);
      expect(script, 'a soft navigation must not load gtag.js again').toHaveLength(1);

      // The URL is what is sent, and it carries no query string (see /privacy).
      const last = await page.evaluate(() => {
        const events = ((window as { dataLayer?: unknown[][] }).dataLayer ?? []).filter(
          (entry) => entry[0] === 'event' && entry[1] === 'page_view',
        );
        return events.at(-1)?.[2] as { page_location?: string } | undefined;
      });
      expect(last?.page_location).toBe(new URL(page.url()).origin + new URL(page.url()).pathname);
    });

    test('a reader who asked not to be tracked is not', async ({ page }) => {
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'doNotTrack', { value: '1', configurable: true });
      });
      const requests: string[] = [];
      page.on('request', (request) => {
        if (GA_HOSTS.test(request.url())) requests.push(request.url());
      });

      await page.reload({ waitUntil: 'load' });
      await page.locator(`[href="/track/${PLAYER_TRACK}/"]`).first().click();
      await page.locator(PLAY).first().click();
      await page.waitForTimeout(1200);
      expect(requests, 'Do Not Track must be honoured before a byte is fetched').toEqual([]);
    });
  });
});
