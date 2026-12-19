// Analytics (SPEC §9): third-party measurement scripts load only after the
// reader has pressed Play. Both providers are covered: Google Analytics 4
// (PUBLIC_GA_ID) and Cloudflare Web Analytics (PUBLIC_CF_ANALYTICS_TOKEN).
//
// These assertions are the ones that cannot be made by reading the built HTML:
// "no request before the tap" is a runtime property, and the failure mode it
// guards (a preconnect, a cookie, a preloaded analytics chunk) is invisible to
// every static check. The suite skips a provider when the tree on disk has no
// flag for it; CI runs this file a second time against a build with both test
// flags set, so the on branches are exercised rather than assumed.
import { expect, test } from '@playwright/test';
import { BASE_URL, PLAYER_TRACK } from './support.ts';

const ANALYTICS_HOSTS = /(googletagmanager|google-analytics|analytics\.google|cloudflareinsights)/;
const PLAY = '[data-now-playing] button[data-play]';

type ProviderFlags = { ga: boolean; cf: boolean };

async function providerFlags(page: import('@playwright/test').Page): Promise<ProviderFlags> {
  return page.evaluate(() => ({
    ga: Boolean(document.documentElement.dataset.analytics),
    cf: Boolean(document.documentElement.dataset.cfAnalytics),
  }));
}

/** Fulfil every analytics request locally: assertions are about what this site
 *  requests, and a real request would make CI depend on providers being up. */
async function stubAnalytics(page: import('@playwright/test').Page): Promise<void> {
  await page.route(/googletagmanager|google-analytics|cloudflareinsights/, (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* analytics stub */' }),
  );
}

test.describe('analytics', () => {
  test('is off in this build: nothing loads, nothing is measured', async ({ page }) => {
    // Attached before the first navigation: a preconnect or a preloaded chunk in
    // the document would otherwise happen before this test is watching.
    const requests: string[] = [];
    page.on('request', (request) => {
      if (ANALYTICS_HOSTS.test(request.url())) requests.push(request.url());
    });

    await page.goto(BASE_URL + '/', { waitUntil: 'load' });
    const flags = await providerFlags(page);
    test.skip(flags.ga || flags.cf, 'this build has analytics flags; the enabled specs below cover it');

    await page.locator(`[href="/track/${PLAYER_TRACK}/"]`).first().click();
    await page.locator(PLAY).first().click().catch(() => {});
    await page.waitForTimeout(1200);
    expect(requests, 'a build without analytics flags must never contact a measurement host').toEqual([]);
  });

  test.describe('with analytics enabled', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(BASE_URL + '/', { waitUntil: 'load' });
      const flags = await providerFlags(page);
      test.skip(!flags.ga && !flags.cf, 'this build has no analytics flags (set PUBLIC_GA_ID/PUBLIC_CF_ANALYTICS_TOKEN and rebuild)');
    });

    test('Google Analytics: sends nothing before the first Play, and exactly one gtag.js after it', async ({ page }) => {
      const flags = await providerFlags(page);
      test.skip(!flags.ga, 'this build has no PUBLIC_GA_ID');
      const script: string[] = [];
      page.on('request', (request) => {
        if (/\/gtag\/js/.test(request.url())) script.push(request.url());
      });
      await stubAnalytics(page);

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

    test('Google Analytics: counts one page view per soft navigation, and never re-injects the tag', async ({ page }) => {
      const flags = await providerFlags(page);
      test.skip(!flags.ga, 'this build has no PUBLIC_GA_ID');
      const script: string[] = [];
      page.on('request', (request) => {
        if (/\/gtag\/js/.test(request.url())) script.push(request.url());
      });
      await stubAnalytics(page);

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

    test('Cloudflare Web Analytics: loads the beacon once only after the first Play', async ({ page }) => {
      const flags = await providerFlags(page);
      test.skip(!flags.cf, 'this build has no PUBLIC_CF_ANALYTICS_TOKEN');
      const beacons: string[] = [];
      page.on('request', (request) => {
        if (/static\.cloudflareinsights\.com\/beacon\.min\.js/.test(request.url())) beacons.push(request.url());
      });
      await stubAnalytics(page);

      await page.reload({ waitUntil: 'load' });
      await page.waitForTimeout(800);
      expect(beacons, 'the Cloudflare beacon was requested before a Play tap').toHaveLength(0);
      expect(await page.locator('script[src*="cloudflareinsights"]').count()).toBe(0);

      await page.locator(`[href="/track/${PLAYER_TRACK}/"]`).first().click();
      await page.locator(PLAY).first().click();
      await expect.poll(() => beacons.length).toBe(1);

      const injected = await page.evaluate(() => {
        const script = document.querySelector<HTMLScriptElement>('script[src*="static.cloudflareinsights.com/beacon.min.js"]');
        return script
          ? { type: script.type, src: script.src, beacon: script.dataset.cfBeacon ?? '' }
          : null;
      });
      const token = await page.evaluate(() => document.documentElement.dataset.cfAnalytics);
      expect(injected, 'the beacon script tag must be in the document').not.toBeNull();
      expect(injected?.type).toBe('module');
      expect(injected?.src).toBe('https://static.cloudflareinsights.com/beacon.min.js');
      expect(JSON.parse(injected?.beacon ?? '{}')).toEqual({ token });
      // The token is a public 32-hex site token, never an HTML script src.
      expect(token).toMatch(/^[a-f0-9]{32}$/i);

      // A soft navigation must not inject a second beacon; the beacon handles SPA
      // route changes itself.
      await page.locator('main a[href="/"]').first().click();
      await page.waitForTimeout(400);
      expect(beacons, 'a soft navigation must not load the beacon again').toHaveLength(1);
    });

    test('a reader who asked not to be tracked is not', async ({ page }) => {
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'doNotTrack', { value: '1', configurable: true });
      });
      const requests: string[] = [];
      page.on('request', (request) => {
        if (ANALYTICS_HOSTS.test(request.url())) requests.push(request.url());
      });

      await page.reload({ waitUntil: 'load' });
      await page.locator(`[href="/track/${PLAYER_TRACK}/"]`).first().click();
      await page.locator(PLAY).first().click();
      await page.waitForTimeout(1200);
      expect(requests, 'Do Not Track must be honoured before a byte is fetched').toEqual([]);
    });
  });
});
