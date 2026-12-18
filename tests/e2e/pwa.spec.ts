// Minimal installable PWA: manifest + icons + root service worker. These are
// runtime properties (worker activation, offline shell, audio Range bypass) that
// static checks in tests/pwa.test.ts cannot observe.
import { expect, test } from '@playwright/test';
import { BASE_URL, PLAYER_TRACK } from './support.ts';

const ICONS = [
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
];

async function waitForActiveWorker(
  page: import('@playwright/test').Page,
): Promise<{ scope: string; state: string }> {
  return page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return { scope: registration.scope, state: registration.active?.state ?? '' };
  });
}

test.describe('pwa', () => {
  test('links the manifest and serves valid install metadata and icons', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest');
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
      'href',
      '/icons/apple-touch-icon.png',
    );
    await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute('content', '#FFF4E6');
    await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute('content', 'yes');

    const response = await page.request.get('/manifest.webmanifest');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toMatch(/^application\/manifest\+json/);
    const manifest = (await response.json()) as {
      name: string;
      short_name: string;
      start_url: string;
      scope: string;
      display: string;
      icons: { src: string; sizes: string; type: string; purpose: string }[];
    };
    expect(manifest).toMatchObject({
      name: 'PiezoSphere Music',
      short_name: 'PiezoSphere Music',
      start_url: '/',
      scope: '/',
      display: 'standalone',
    });
    expect(manifest.icons.some((icon) => icon.sizes === '192x192' && icon.purpose === 'any')).toBe(true);
    expect(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'any')).toBe(true);
    expect(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'maskable')).toBe(true);

    for (const src of ICONS) {
      const icon = await page.request.get(src);
      expect(icon.status(), src).toBe(200);
      expect(icon.headers()['content-type'], src).toMatch(/^image\/png/);
      const body = await icon.body();
      expect(body.subarray(0, 8).toString('hex'), src).toBe('89504e470d0a1a0a');
      expect(body.length, src).toBeGreaterThan(500);
    }
  });

  test('registers, activates and controls the page without console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });

    await page.goto(BASE_URL + '/', { waitUntil: 'load' });
    const registration = await waitForActiveWorker(page);
    expect(registration.scope).toBe(`${BASE_URL}/`);
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const reg = await navigator.serviceWorker.ready;
          return reg.active?.state ?? '';
        }),
      )
      .toBe('activated');

    // The worker claims open clients; a reload proves the page is controlled.
    await page.reload({ waitUntil: 'load' });
    await expect
      .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? ''))
      .toBe(`${BASE_URL}/sw.js`);

    // Online navigations stay network-first: the real page still renders.
    await page.goto('/settings/');
    await expect(page.locator('header a.brand')).toContainText('PiezoSphere Music');
    expect(errors).toEqual([]);
  });

  test('serves a precached shell offline', async ({ page, context }) => {
    await page.goto(BASE_URL + '/', { waitUntil: 'load' });
    await waitForActiveWorker(page);
    await page.reload({ waitUntil: 'load' });
    await expect
      .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? ''))
      .toBe(`${BASE_URL}/sw.js`);

    try {
      await context.setOffline(true);
      const response = await page.goto('/settings/', { waitUntil: 'domcontentloaded' });
      expect(response?.status()).toBe(200);
      await expect(page.locator('header a.brand')).toContainText('PiezoSphere Music');
    } finally {
      await context.setOffline(false);
    }
  });

  test('serves cached shell CSS/JS and localized offline fallback without console errors', async ({ page, context }) => {
    const errors: string[] = [];
    const failed: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('requestfailed', (request) => failed.push(request.url()));

    await page.goto(BASE_URL + '/', { waitUntil: 'load' });
    await waitForActiveWorker(page);
    await page.reload({ waitUntil: 'load' });
    await expect
      .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? ''))
      .toBe(`${BASE_URL}/sw.js`);

    try {
      await context.setOffline(true);
      const assets = await page.evaluate(async () => {
        const hrefs = [
          ...document.querySelectorAll('link[rel="stylesheet"]'),
          ...document.querySelectorAll('script[src]'),
          ...document.querySelectorAll('link[rel="preload"][as="font"]'),
        ]
          .map((element) => element.getAttribute('href') ?? element.getAttribute('src') ?? '')
          .filter(Boolean);
        const cssLoaded = [...document.styleSheets].some((sheet) => {
          try {
            return sheet.cssRules.length > 0;
          } catch {
            return false;
          }
        });
        const statuses = await Promise.all(
          [...new Set(hrefs)].map(async (href) => ({ href, status: (await fetch(href)).status })),
        );
        return { cssLoaded, statuses };
      });
      expect(assets.cssLoaded).toBe(true);
      expect(assets.statuses.length).toBeGreaterThan(0);
      for (const entry of assets.statuses) expect(entry.status, entry.href).toBe(200);

      // The module script still toggles the theme while offline (interactive shell).
      const html = page.locator('html');
      const before = await html.getAttribute('data-theme');
      await page.locator('header [data-theme-toggle]').click();
      expect(await html.getAttribute('data-theme')).not.toBe(before);

      // A localized page that was never visited falls back to its cached locale
      // home shell instead of the English root.
      const response = await page.goto('/hi/track/not-a-visited-track/', { waitUntil: 'domcontentloaded' });
      expect(response?.status()).toBe(200);
      await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
      await expect(page.locator('#home-title')).toBeVisible();
    } finally {
      await context.setOffline(false);
    }

    expect(failed).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('bypasses /audio/* (Range 206) and does not cache JSON manifests', async ({ page }) => {
    await page.goto(BASE_URL + '/', { waitUntil: 'load' });
    await waitForActiveWorker(page);
    await page.reload({ waitUntil: 'load' });
    await expect
      .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? ''))
      .toBe(`${BASE_URL}/sw.js`);

    const result = await page.evaluate(async (slug) => {
      const audio = await fetch(`/audio/${slug}.mp3`, { headers: { Range: 'bytes=0-99' } });
      const bytes = await audio.arrayBuffer();
      const queue = await fetch('/queue.json');
      const search = await fetch('/search.json');
      const cached: string[] = [];
      for (const name of await caches.keys()) {
        const cache = await caches.open(name);
        for (const request of await cache.keys()) cached.push(new URL(request.url).pathname);
      }
      return {
        status: audio.status,
        contentRange: audio.headers.get('content-range'),
        bytes: bytes.byteLength,
        queueStatus: queue.status,
        searchStatus: search.status,
        cached,
      };
    }, PLAYER_TRACK);

    expect(result.status).toBe(206);
    expect(result.contentRange).toMatch(/^bytes 0-99\/\d+$/);
    expect(result.bytes).toBe(100);
    expect(result.queueStatus).toBe(200);
    expect(result.searchStatus).toBe(200);
    expect(result.cached.filter((path) => path.startsWith('/audio/'))).toEqual([]);
    expect(result.cached).not.toContain('/queue.json');
    expect(result.cached).not.toContain('/search.json');
  });
});
