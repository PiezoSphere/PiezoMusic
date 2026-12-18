import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { walk } from '../tools/budgets.mjs';
import { CACHE, cacheControlFor, csp, headersFile, parseHeaderBlocks } from '../tools/headers.mjs';
import { CACHE_VERSION_PLACEHOLDER, buildVersion } from '../tools/sw.mjs';
import { requireBuiltTree } from './global-setup';

const DIST = 'portal/dist';
const PUBLIC = 'portal/public';
const MANIFEST = 'manifest.webmanifest';
const ICONS = [
  { src: '/icons/icon-192.png', file: 'icon-192.png', size: 192, purpose: 'any' },
  { src: '/icons/icon-512.png', file: 'icon-512.png', size: 512, purpose: 'any' },
  { src: '/icons/icon-maskable-512.png', file: 'icon-maskable-512.png', size: 512, purpose: 'maskable' },
];

interface Manifest {
  id: string;
  name: string;
  short_name: string;
  description: string;
  lang: string;
  start_url: string;
  scope: string;
  display: string;
  background_color: string;
  theme_color: string;
  icons: { src: string; sizes: string; type: string; purpose: string }[];
}

const readManifest = (root: string): Manifest =>
  JSON.parse(readFileSync(join(root, MANIFEST), 'utf8')) as Manifest;

/** Real PNG header check: signature, IHDR width/height, and color type. */
function pngInfo(file: string): { width: number; height: number; colorType: number; bytes: number } {
  const bytes = readFileSync(file);
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  expect(bytes.subarray(0, 8).equals(signature), `${file} is not a PNG`).toBe(true);
  expect(bytes.subarray(12, 16).toString('ascii'), `${file} has no IHDR`).toBe('IHDR');
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
    // 2 = truecolour RGB (opaque), 6 = truecolour + alpha.
    colorType: bytes.readUInt8(25),
    bytes: bytes.length,
  };
}

describe('web app manifest', () => {
  it('is valid JSON with the installability fields and root scope', () => {
    const manifest = readManifest(PUBLIC);
    expect(manifest).toMatchObject({
      id: '/',
      name: 'PiezoSphere Music',
      short_name: 'PiezoSphere Music',
      lang: 'en',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: '#FFF4E6',
      theme_color: '#FFC84A',
    });
    expect(manifest.description.trim().length).toBeGreaterThan(10);
  });

  it('declares 192, 512 and maskable icons with valid MIME types and purposes', () => {
    const manifest = readManifest(PUBLIC);
    for (const icon of ICONS) {
      expect(manifest.icons).toContainEqual({
        src: icon.src,
        sizes: `${icon.size}x${icon.size}`,
        type: 'image/png',
        purpose: icon.purpose,
      });
    }
    expect(manifest.icons.some((icon) => icon.purpose === 'any' && icon.sizes === '192x192')).toBe(true);
    expect(manifest.icons.some((icon) => icon.purpose === 'any' && icon.sizes === '512x512')).toBe(true);
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable' && icon.sizes === '512x512')).toBe(true);
  });
});

describe('app icons', () => {
  it('are real PNGs at their declared dimensions in portal/public/icons', () => {
    for (const icon of ICONS) {
      const file = join(PUBLIC, 'icons', icon.file);
      expect(existsSync(file), file).toBe(true);
      const info = pngInfo(file);
      expect(info.width, file).toBe(icon.size);
      expect(info.height, file).toBe(icon.size);
      expect(info.bytes, file).toBeGreaterThan(500);
      expect(info.bytes, file).toBeLessThan(80_000);
    }
  });

  it('ships an opaque 180x180 apple-touch icon and full-bleed opaque maskable icon', () => {
    const apple = join(PUBLIC, 'icons', 'apple-touch-icon.png');
    expect(existsSync(apple)).toBe(true);
    const appleInfo = pngInfo(apple);
    expect(appleInfo.width).toBe(180);
    expect(appleInfo.height).toBe(180);
    // RGB (no alpha channel): an opaque icon, as iOS Add to Home Screen expects.
    expect(appleInfo.colorType).toBe(2);

    const maskable = pngInfo(join(PUBLIC, 'icons', 'icon-maskable-512.png'));
    expect(maskable.colorType).toBe(2);
  });
});

describe('service worker source', () => {
  const source = readFileSync(join(PUBLIC, 'sw.js'), 'utf8');

  it('is plain, dependency-free JavaScript that parses', () => {
    expect(source).not.toMatch(/\bimportScripts\b/);
    expect(source).not.toMatch(/^\s*(import|export)\s/m);
    expect(() => execFileSync(process.execPath, ['--check', join(PUBLIC, 'sw.js')], { stdio: 'pipe' })).not.toThrow();
  });

  it('keeps a valid-JS build placeholder for the cache version and precaches every locale home shell', () => {
    expect(source).toContain(`const CACHE_VERSION = '${CACHE_VERSION_PLACEHOLDER}';`);
    expect(source).toContain('piezosphere-shell-');
    expect(source).toContain("['zh', 'hi', 'es', 'fr', 'ar', 'bn', 'pt', 'ru', 'ur']");
    expect(source).toContain('LOCALE_PREFIXES.map((prefix) => `/${prefix}/`)');
    for (const url of [
      "'/'",
      "'/browse/'",
      "'/settings/'",
      "'/manifest.webmanifest'",
      "'/icons/icon-192.png'",
      "'/icons/icon-512.png'",
      "'/icons/icon-maskable-512.png'",
    ]) {
      expect(source, url).toContain(url);
    }
    expect(source).toContain('self.skipWaiting()');
    expect(source).toContain('self.clients.claim()');
    expect(source).toContain('caches.delete');
  });

  it('bypasses non-GET, cross-origin, audio, manifest JSON and the worker itself', () => {
    expect(source).toContain("request.method !== 'GET'");
    expect(source).toContain('url.origin !== self.location.origin');
    expect(source).toContain("path.startsWith('/audio/')");
    expect(source).toContain("path === '/queue.json'");
    expect(source).toContain("path === '/search.json'");
    expect(source).toContain("path === '/sw.js'");
    expect(source).toMatch(/Audio is deliberately never intercepted or cached/);
  });

  it('uses network-first HTML navigation (including ClientRouter fetches) with locale-aware fallback', () => {
    expect(source).toContain("request.mode === 'navigate'");
    expect(source).toContain("accept.includes('text/html')");
    expect(source).toContain('networkFirstNavigation');
    expect(source).toContain('staleWhileRevalidate');
    expect(source).toContain('fallbackShellFor');
    expect(source).toContain("cache.match('/')");
    expect(source).toContain('cache.match(localeHome)');
    expect(source).toContain('response.status === 200');
    expect(source).toContain("response.type === 'basic'");
  });

  it('precaches the hashed CSS/JS/font assets referenced by the shell pages', () => {
    expect(source).toContain('precacheShellAssets');
    expect(source).toContain('SHELL_ASSET_RE');
    expect(source).toContain('/scripts/theme-boot.js');
    expect(source).toContain("/(?:_astro|scripts|fonts)");
    expect(source).toContain('html.matchAll(SHELL_ASSET_RE)');
  });

  it('treats cache writes as best-effort so a quota error never hides a fresh response', () => {
    expect(source).toContain('storeBestEffort');
    expect(source).toMatch(/cache\.put\(request, copy\)\.catch\(\(\) => undefined\)/);
    // Neither network-first nor SWR awaits cache.put inside its network try.
    expect(source).not.toMatch(/await cache\.put\(request/);
  });

  it('behaves correctly under a rejecting cache and falls back to the locale home shell', async () => {
    const source = readFileSync(join(PUBLIC, 'sw.js'), 'utf8');
    interface FakeResponse {
      ok: boolean;
      status: number;
      type: string;
      body: string;
      clone(): FakeResponse;
      text(): Promise<string>;
    }
    const fakeResponse = (status = 200, body = ''): FakeResponse => ({
      ok: status >= 200 && status < 300,
      status,
      type: 'basic',
      body,
      clone() {
        return fakeResponse(status, body);
      },
      async text() {
        return body;
      },
    });
    const requestFor = (url: string, { mode = 'navigate', accept = '' }: { mode?: string; accept?: string } = {}) => ({
      url,
      method: 'GET',
      mode,
      headers: { get: (name: string) => (name.toLowerCase() === 'accept' ? accept : '') },
    });

    function loadWorker({
      putFails = false,
      fetchImpl,
      initial = {},
    }: {
      putFails?: boolean;
      fetchImpl?: () => Promise<FakeResponse>;
      initial?: Record<string, FakeResponse>;
    } = {}) {
      const handlers: Record<string, (event: unknown) => void> = {};
      const store = new Map<string, FakeResponse>(Object.entries(initial));
      const cache = {
        match: async (request: string | { url: string }, options: { ignoreSearch?: boolean } = {}) => {
          const pathname = new URL(typeof request === 'string' ? request : request.url, 'https://pochmusic.test').pathname;
          return store.get(options.ignoreSearch ? pathname : pathname) ?? undefined;
        },
        put: async (request: string | { url: string }, response: FakeResponse) => {
          if (putFails) throw new Error('QuotaExceededError');
          const pathname = new URL(typeof request === 'string' ? request : request.url, 'https://pochmusic.test').pathname;
          store.set(pathname, response);
        },
        addAll: async () => undefined,
      };
      const context = {
        self: {
          location: { origin: 'https://pochmusic.test' },
          addEventListener: (type: string, fn: (event: unknown) => void) => {
            handlers[type] = fn;
          },
          skipWaiting: () => Promise.resolve(),
          clients: { claim: () => Promise.resolve() },
        },
        caches: { open: async () => cache, keys: async () => [], delete: async () => true },
        fetch: fetchImpl ?? (async () => fakeResponse(200, 'fresh')),
        URL,
        Response: { error: () => fakeResponse(0, 'error') },
        console,
      };
      vm.runInNewContext(source, context);
      return { handlers, store };
    }

    function dispatch(handlers: Record<string, (event: unknown) => void>, request: unknown) {
      let responsePromise: Promise<FakeResponse> | undefined;
      const wait: Promise<unknown>[] = [];
      handlers.fetch?.({
        request,
        respondWith: (promise: Promise<FakeResponse>) => {
          responsePromise = promise;
        },
        waitUntil: (promise: Promise<unknown>) => {
          wait.push(promise);
        },
      });
      return { responsePromise, wait };
    }

    // Navigation with a rejecting cache.put still returns the fresh 200 (not stale/error).
    const navWorker = loadWorker({ putFails: true, fetchImpl: async () => fakeResponse(200, 'fresh-nav') });
    const nav = dispatch(navWorker.handlers, requestFor('https://pochmusic.test/zh/settings/'));
    const navResponse = await nav.responsePromise;
    expect(navResponse?.status).toBe(200);
    expect(await navResponse?.text()).toBe('fresh-nav');

    // Static asset SWR with a rejecting cache.put still returns the fresh asset.
    const assetWorker = loadWorker({ putFails: true, fetchImpl: async () => fakeResponse(200, 'fresh-css') });
    const asset = dispatch(
      assetWorker.handlers,
      requestFor('https://pochmusic.test/_astro/site.css', { mode: 'cors', accept: 'text/css' }),
    );
    const assetResponse = await asset.responsePromise;
    expect(assetResponse?.status).toBe(200);
    expect(await assetResponse?.text()).toBe('fresh-css');

    // Offline localized navigation falls back to the precached locale home shell.
    const offlineWorker = loadWorker({
      fetchImpl: async () => {
        throw new Error('offline');
      },
      initial: {
        '/hi/': fakeResponse(200, 'hi-shell'),
        '/': fakeResponse(200, 'en-shell'),
      },
    });
    const offline = dispatch(offlineWorker.handlers, requestFor('https://pochmusic.test/hi/track/x/'));
    const offlineResponse = await offline.responsePromise;
    expect(offlineResponse?.status).toBe(200);
    expect(await offlineResponse?.text()).toBe('hi-shell');

    // Unknown locale (or English) falls back to the English root shell.
    const english = dispatch(offlineWorker.handlers, requestFor('https://pochmusic.test/settings/'));
    expect(await (await english.responsePromise)?.text()).toBe('en-shell');
  });
});

describe('registration script', () => {
  const pwa = readFileSync('portal/src/scripts/pwa.ts', 'utf8');
  const base = readFileSync('portal/src/layouts/Base.astro', 'utf8');

  it('guards on serviceWorker support, registers root /sw.js and stays silent on failure', () => {
    expect(pwa).toContain("'serviceWorker' in navigator");
    expect(pwa).toContain("navigator.serviceWorker.register('/sw.js'");
    expect(pwa).toContain('scope:');
    expect(pwa).toContain('.catch(() => {})');
  });

  it('is imported as an external module script from Base, not inline', () => {
    expect(base).toContain("import '../scripts/pwa.ts'");
    expect(base).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(base).toContain('<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />');
    expect(base).toContain('name="apple-mobile-web-app-capable"');
    expect(base).toContain('name="apple-mobile-web-app-title"');
    expect(base).toContain('name="mobile-web-app-capable"');
    expect(base).toContain('name="application-name"');
  });
});

describe('headers cache policy for PWA entry points', () => {
  const text = headersFile({ pages: ['index.html'] });
  const blocks = parseHeaderBlocks(text);

  it('revalidates /sw.js and /manifest.webmanifest instead of pinning them immutable', () => {
    for (const path of ['/sw.js', '/manifest.webmanifest']) {
      const value = cacheControlFor(path, blocks);
      expect(value, path).not.toBeNull();
      expect(value, path).toContain('must-revalidate');
      expect(value, path).not.toContain('immutable');
    }
    expect(CACHE.worker).toBe('public, max-age=0, must-revalidate');
    expect(CACHE.manifest).toBe('public, max-age=0, must-revalidate');
  });

  it('gives every icon a cache rule and keeps CSP same-origin', () => {
    for (const path of ['/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png', '/icons/apple-touch-icon.png']) {
      expect(cacheControlFor(path, blocks), path).toBe(CACHE.image);
    }
    const policy = csp({ gaId: null });
    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("script-src 'self'");
    expect(policy).not.toContain('unsafe-inline');
    expect(policy).not.toMatch(/;\s*;/);
  });
});

describe('built PWA tree', () => {
  it('copies manifest, service worker and icons and wires Base head/scripts', () => {
    requireBuiltTree('tests/pwa.test.ts');
    const manifest = readManifest(DIST);
    expect(manifest).toEqual(readManifest(PUBLIC));
    expect(existsSync(join(DIST, 'sw.js'))).toBe(true);
    const publicSw = readFileSync(join(PUBLIC, 'sw.js'), 'utf8');
    const builtSw = readFileSync(join(DIST, 'sw.js'), 'utf8');
    // postbuild stamps a build-specific version; the shipped worker must not be
    // the raw placeholder copy that would share one cache across deploys.
    expect(builtSw).not.toBe(publicSw);
    expect(builtSw).not.toContain(CACHE_VERSION_PLACEHOLDER);
    expect(builtSw).toContain(`const CACHE_VERSION = '${buildVersion(DIST)}';`);
    expect(() => execFileSync(process.execPath, ['--check', join(DIST, 'sw.js')], { stdio: 'pipe' })).not.toThrow();

    for (const icon of ICONS) {
      const info = pngInfo(join(DIST, 'icons', icon.file));
      expect(info.width).toBe(icon.size);
      expect(info.height).toBe(icon.size);
    }
    const apple = pngInfo(join(DIST, 'icons', 'apple-touch-icon.png'));
    expect(apple.width).toBe(180);
    expect(apple.height).toBe(180);

    for (const page of walk(DIST, ['.html'])) {
      const html = readFileSync(page, 'utf8');
      expect(html, page).toContain('<link rel="manifest" href="/manifest.webmanifest"');
      expect(html, page).toContain('<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png"');
      expect(html, page).toContain('name="apple-mobile-web-app-capable" content="yes"');
      expect(html, page).toMatch(/<meta name="application-name" content="PiezoSphere Music"/);
    }

    // The registration lives in an emitted same-origin module chunk, never inline.
    const js = walk(join(DIST, '_astro'), ['.js'])
      .map((file) => readFileSync(file, 'utf8'))
      .join('\n');
    expect(js).toContain('/sw.js');
    expect(js).toContain('serviceWorker');
    expect(js).toMatch(/register\(["']\/sw\.js["']/);
  });

  it('ships cache rules for the built sw.js, manifest and icons', () => {
    requireBuiltTree('tests/pwa.test.ts');
    const blocks = parseHeaderBlocks(readFileSync(join(DIST, '_headers'), 'utf8'));
    expect(cacheControlFor('/sw.js', blocks)).toBe(CACHE.worker);
    expect(cacheControlFor('/manifest.webmanifest', blocks)).toBe(CACHE.manifest);
    for (const file of walk(join(DIST, 'icons'))) {
      const path = `/${file.slice(DIST.length + 1).split('\\').join('/')}`;
      expect(cacheControlFor(path, blocks), path).toBe(CACHE.image);
    }
  });
});
