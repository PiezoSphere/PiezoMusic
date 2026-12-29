// Minimal, dependency-free service worker for piezosphere (root scope).
// Strategy:
//  - install: precache the app shell (all ten home shells, browse, settings,
//    manifest, icons) and the hashed CSS/JS/font assets those shells reference
//  - activate: drop old `piezosphere-shell-*` caches, take over open pages
//  - navigations and same-origin HTML fetches (ClientRouter): network-first,
//    falling back to the visited page, then the request's locale home shell,
//    then the English `/` shell
//  - same-origin static assets: stale-while-revalidate, caching only ok/basic 200s
//  - cache writes are best-effort: quota/cache failures never replace a fresh
//    network response with a stale shell or Response.error()
//  - explicit bypasses: non-GET, cross-origin, /audio/* (Range/streaming must pass
//    straight through), /queue.json and /search.json (manifests/index stay fresh),
//    and /sw.js itself so a new worker is never shadowed by an old one.
const CACHE_PREFIX = 'piezosphere-shell-';
// Stamped by tools/sw.mjs in postbuild; the source file stays valid JavaScript.
const CACHE_VERSION = '__PM_BUILD_VERSION__';
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;

const LOCALE_PREFIXES = ['zh', 'hi', 'es', 'fr', 'ar', 'bn', 'pt', 'ru', 'ur'];

const PRECACHE_URLS = [
  '/',
  ...LOCALE_PREFIXES.map((prefix) => `/${prefix}/`),
  '/browse/',
  '/settings/',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/favicon.svg',
  '/buy-me-a-coffee.png',
];

const STATIC_PREFIXES = ['/_astro/', '/fonts/', '/covers/', '/icons/', '/scripts/', '/buy-me-a-coffee.png'];
const SHELL_ASSET_RE = /(?:href|src)=["'](\/(?:_astro|scripts|fonts)\/[^"'?#\s]+)/g;
const REQUIRED_SHELL_ASSETS = ['/scripts/theme-boot.js'];

// Only cache complete, same-origin 200 responses. No opaque (type !== 'basic')
// and no partial 206 responses: a cached partial would corrupt later reads.
function isCacheable(response) {
  return Boolean(response) && response.ok && response.status === 200 && response.type === 'basic';
}

/** Queue a cache write without letting it reject or replace the live response. */
function storeBestEffort(event, cache, request, response) {
  try {
    const copy = response.clone();
    const write = cache.put(request, copy).catch(() => undefined);
    if (event) {
      try {
        event.waitUntil(write);
      } catch {
        // The event may already have ended; the write still runs best-effort.
      }
    }
  } catch {
    // clone/put failure is ignored on purpose: the network response is what matters.
  }
}

/** Locale home shell for a request pathname, or `/` for English/unknown. */
function fallbackShellFor(pathname) {
  const match = /^\/([a-z]{2,3})(?:\/|$)/.exec(pathname);
  const prefix = match && match[1];
  return prefix && LOCALE_PREFIXES.includes(prefix) ? `/${prefix}/` : '/';
}

async function precacheShellAssets(cache) {
  const assets = new Set(REQUIRED_SHELL_ASSETS);
  for (const page of PRECACHE_URLS) {
    if (!page.endsWith('/')) continue;
    try {
      const response = await cache.match(page);
      if (!response) continue;
      const html = await response.clone().text();
      for (const match of html.matchAll(SHELL_ASSET_RE)) {
        if (match[1]) assets.add(match[1]);
      }
    } catch {
      // A missing/unreadable shell is already covered by addAll; keep going.
    }
  }
  await Promise.all(
    [...assets].map(async (asset) => {
      try {
        const response = await fetch(asset);
        if (isCacheable(response)) await cache.put(asset, response.clone()).catch(() => undefined);
      } catch {
        // Best-effort precache: a failed asset fetch must not fail install.
      }
    }),
  );
}

async function cachedFallback(request) {
  try {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    const pathname = new URL(request.url).pathname;
    const localeHome = fallbackShellFor(pathname);
    if (localeHome !== '/') {
      const localized = await cache.match(localeHome);
      if (localized) return localized;
    }
    const shell = await cache.match('/');
    if (shell) return shell;
  } catch {
    // A cache failure on the fallback path leaves nothing to serve.
  }
  return Response.error();
}

async function networkFirstNavigation(event, request) {
  let response;
  try {
    response = await fetch(request);
  } catch {
    return cachedFallback(request);
  }
  if (isCacheable(response)) {
    try {
      const copy = response.clone();
      const write = caches
        .open(CACHE_NAME)
        .then((cache) => cache.put(request, copy))
        .catch(() => undefined);
      try {
        event.waitUntil(write);
      } catch {
        // Event already settling; the write remains best-effort.
      }
    } catch {
      // Cache write must never turn a fresh 200 into a stale fallback.
    }
  }
  return response;
}

async function staleWhileRevalidate(event, request) {
  let cache = null;
  let cached = null;
  try {
    cache = await caches.open(CACHE_NAME);
    cached = await cache.match(request);
  } catch {
    // Cache read failed: still serve the network response.
  }
  const network = fetch(request).then((response) => {
    if (cache && isCacheable(response)) storeBestEffort(event, cache, request, response);
    return response;
  });
  if (cached) {
    event.waitUntil(
      network.then(
        () => undefined,
        () => undefined,
      ),
    );
    return cached;
  }
  try {
    return await network;
  } catch {
    return Response.error();
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        await cache.addAll(PRECACHE_URLS);
        await precacheShellAssets(cache);
      })
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const path = url.pathname;

  // Audio is deliberately never intercepted or cached. The player relies on
  // byte-Range requests and browser streaming, and the mp3s live on R2 in
  // production. A cache entry would break seeking and pin stale audio.
  if (path.startsWith('/audio/')) return;

  // Session/search manifests are tiny build artifacts and must match the deploy.
  if (path === '/queue.json' || path === '/search.json') return;

  // Let the browser fetch worker updates directly from the network.
  if (path === '/sw.js') return;

  // ClientRouter's soft navigation fetch is not mode "navigate" but asks for HTML.
  const accept = request.headers.get('accept') ?? '';
  const isHtml = request.mode === 'navigate' || accept.includes('text/html');

  if (isHtml) {
    event.respondWith(networkFirstNavigation(event, request));
    return;
  }

  if (STATIC_PREFIXES.some((prefix) => path.startsWith(prefix))) {
    event.respondWith(staleWhileRevalidate(event, request));
  }
});
