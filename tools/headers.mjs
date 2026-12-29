#!/usr/bin/env node
// Writes portal/dist/_headers — the one place the shipped CSP and the other
// transport headers are actually stated.
//
// Until this file existed the site was "CSP-safe by construction": the markup was
// honest, nothing enforced it at the edge. A static host serves whatever bytes it
// is given, so the policy has to be a header, generated from the same build the
// gate ran on. `npm run postbuild` (and therefore every CI build) writes it.
//
// Two rules shaped the output:
//  - security headers apply to every path (`/*`), and cache policy is written per
//    path family, so no response is claimed by two rules that disagree about
//    Cache-Control. Cloudflare Pages merges matching rules; not overlapping is
//    cheaper to reason about than trusting an order.
//  - nothing about analytics reaches the policy unless PUBLIC_GA_ID is a real GA4
//    id (tools/config.mjs). Unset means `script-src 'self'` and no google host in
//    any directive, which is what the built pages request.
//
// Audio is served from R2 on its own origin, so `media-src` names that origin
// (PUBLIC_AUDIO_ORIGIN) or the loopback default when the variable is unset.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyticsCspOrigins, cfAnalyticsTokenFromEnv, cloudflareCspOrigins, gaIdFromEnv } from './config.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** Matches tools/budgets.mjs and portal/astro.config.mjs. */
export const DIST = 'portal/dist';
export const HEADERS_FILE = 'portal/dist/_headers';
export const TRACKS_DIR = 'content/tracks';

/** Loopback audio origin, matching DEFAULT_AUDIO_ORIGIN in shared/tracks.ts.
 *  A build without PUBLIC_AUDIO_ORIGIN points its <audio src> here, so the policy
 *  has to name it or a local build would play nothing. */
export const DEFAULT_AUDIO_ORIGIN = 'http://localhost:4321';

/** Cache policy per response family. The HTML numbers are deliberately the same
 *  string for every page: `max-age=300` keeps a browser from pinning a page,
 *  `s-maxage` lets the CDN edge keep it for a year, and the revalidate window
 *  means a stale edge copy is served while it refreshes. */
export const CACHE = Object.freeze({
  html: 'public, max-age=300, s-maxage=31536000, stale-while-revalidate=86400',
  asset: 'public, max-age=31536000, immutable',
  // Fonts are not content-hashed and /fonts/* also carries OFL licence texts
  // and a README: a year of immutable would pin a corrected font or licence
  // across deploys. A day in the browser, a year at the edge.
  font: 'public, max-age=86400, s-maxage=31536000',
  image: 'public, max-age=86400, s-maxage=31536000',
  // Audio and cover paths are not content-hashed: a re-import replaces the file
  // behind the same URL, so a browser keeps it for a day and the edge for a year.
  media: 'public, max-age=86400, s-maxage=31536000',
  // /scripts/theme-boot.js is render-blocking and un-hashed. A year of
  // `immutable` would pin stale theme logic across a deploy that changes it.
  script: 'public, max-age=0, must-revalidate',
  // The service worker and web app manifest are un-hashed entry points: the
  // browser must revalidate them so a deploy can update the shell and install
  // metadata. `immutable` would pin an old worker indefinitely.
  worker: 'public, max-age=0, must-revalidate',
  manifest: 'public, max-age=0, must-revalidate',
  // The search index is a build artifact that must match this deploy: an edge
  // copy up to a year old (the HTML policy) would offer links the catalog no
  // longer has, so it revalidates instead of going stale.
  index: 'public, max-age=0, must-revalidate',
  text: 'public, max-age=3600',
  none: 'no-store',
});

/** `PUBLIC_AUDIO_ORIGIN` (`https://audio.example.com/audio`) -> its origin. The
 *  path prefix is not a CSP concept, and keeping it would produce an invalid
 *  source expression. Malformed or unset falls back to the loopback default. */
export function audioOriginFromEnv(raw) {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) return DEFAULT_AUDIO_ORIGIN;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return DEFAULT_AUDIO_ORIGIN;
    return url.origin;
  } catch {
    return DEFAULT_AUDIO_ORIGIN;
  }
}

/**
 * Origins of embed players the catalog actually uses. The ledger
 * (content/providers.json) records terms, not embed hosts, so the honest source
 * is each track's own `embed.url` — an iframe can only ever load the host the
 * page points it at. No embed tracks means an empty list and `frame-src 'none'`.
 */
export function embedFrameOrigins(tracks) {
  const origins = new Set();
  for (const track of tracks ?? []) {
    const url = track && typeof track === 'object' ? track.embed?.url : null;
    if (typeof url !== 'string' || !url) continue;
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:') origins.add(parsed.origin);
    } catch {
      /* a malformed embed URL fails validation long before this point */
    }
  }
  return [...origins].sort();
}

/** Every track JSON in the catalog, as parsed objects (unreadable files skipped:
 *  the schema gate owns that failure, not this tool). */
export function readTracks(root = ROOT) {
  const dir = join(root, TRACKS_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => {
      try {
        return JSON.parse(readFileSync(join(dir, name), 'utf8'));
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

/**
 * The policy, as directive strings. Order is the order people read a CSP in:
 * defaults first, then the things that were widened on purpose.
 */
export function cspDirectives({ gaId = null, cfToken = null, audioOrigin = DEFAULT_AUDIO_ORIGIN, frameOrigins = [] } = {}) {
  const analytics = analyticsCspOrigins(gaId ?? '');
  const cloudflare = cloudflareCspOrigins(cfToken ?? '');
  const unique = (...lists) => [...new Set(lists.flat())];
  const directive = (name, sources) => `${name} ${sources.join(' ')}`;
  return [
    // Everything not named below comes from this origin: fonts, the CSS/JS the
    // build emits, /search.json, /sitemap.xml.
    directive('default-src', ["'self'"]),
    // The analytics loader is local; gtag.js/Cloudflare's beacon are the only
    // scripts allowed to be third-party, and only when their build flag is set.
    directive('script-src', ["'self'", ...unique(analytics.script, cloudflare.script)]),
    directive('style-src', ["'self'"]),
    // Covers are generated SVGs carried as data: URLs (no image files exist).
    // Analytics hosts appear here too: gtag4 falls back to an image beacon when
    // sendBeacon/fetch is unavailable, and its conversion pings are images. A
    // policy that widens script-src but not img-src loses those hits and logs a
    // violation on the very page it was meant to measure.
    directive('img-src', ["'self'", 'data:', ...unique(analytics.img, cloudflare.img)]),
    // mp3s come from R2; nothing plays from a third party.
    directive('media-src', ["'self'", audioOrigin]),
    directive('connect-src', ["'self'", ...unique(analytics.connect, cloudflare.connect)]),
    // Click-to-load embed facades (ADR-011). No providers in the catalog means
    // no iframe may be created at all.
    directive('frame-src', frameOrigins.length > 0 ? frameOrigins : ["'none'"]),
    directive('object-src', ["'none'"]),
    directive('base-uri', ["'none'"]),
    directive('form-action', ["'none'"]),
    directive('frame-ancestors', ["'none'"]),
  ];
}

/** The policy as the single header value a browser receives. */
export function csp(options = {}) {
  return cspDirectives(options).join('; ');
}

/** The non-CSP security headers. `fullscreen=(self)` is explicit because the
 *  player's Fullscreen API call is a permission, and `()` denies the three the
 *  site never needs. */
export const SECURITY_HEADERS = Object.freeze([
  ['Strict-Transport-Security', 'max-age=31536000; includeSubDomains'],
  ['X-Frame-Options', 'DENY'],
  ['X-Content-Type-Options', 'nosniff'],
  ['Referrer-Policy', 'strict-origin-when-cross-origin'],
  ['Permissions-Policy', 'camera=(), microphone=(), geolocation=(), fullscreen=(self)'],
]);

/**
 * Request paths of the built HTML files. `index.html` is `/`, `a/index.html` is
 * `/a/` (Astro writes every route as a directory index), `404.html` stays a file.
 */
export function htmlPaths(files) {
  return files
    .filter((file) => file.endsWith('.html'))
    .map((file) => {
      const clean = file.split('\\').join('/').replace(/^\.?\//, '');
      if (clean === 'index.html') return '/';
      if (clean.endsWith('/index.html')) return `/${clean.slice(0, -'index.html'.length)}`;
      return `/${clean}`;
    })
    .sort();
}

/**
 * Collapses page paths into the smallest set of `_headers` patterns that covers
 * all of them: a family of three or more pages under one segment (`/track/`,
 * `/mood/`) becomes a wildcard, because a 200-track catalog must not paste 200
 * rules. Everything else is listed literally.
 */
export function htmlPatterns(files) {
  const paths = htmlPaths(files);
  const bySegment = new Map();
  const literal = [];
  for (const path of paths) {
    // A locale prefix family includes its home (`/zh/`) and every page under
    // it (`/zh/browse/`, `/zh/mood/...`). Grouping by the first segment lets the
    // `/<prefix>/*` wildcard cover the home URL too instead of emitting an
    // overlapping literal `/zh/` beside it.
    const match = /^\/([^/]+)(?:\/.*)?$/.exec(path);
    if (!match) {
      literal.push(path);
      continue;
    }
    const segment = match[1];
    if (!bySegment.has(segment)) bySegment.set(segment, []);
    bySegment.get(segment).push(path);
  }
  const patterns = [...literal];
  for (const [segment, members] of bySegment) {
    if (members.length >= 3) patterns.push(`/${segment}/*`);
    else patterns.push(...members);
  }
  return patterns.sort();
}

/** Does a `_headers` path pattern (`*` = any run of characters) cover a path? */
export function patternMatches(pattern, path) {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`).test(path);
}

/**
 * Reads a `_headers` file back into blocks: `[{ pattern, headers }]`. Prices the
 * gate the ability to check the shipped file instead of the function that wrote
 * it — a generated file nobody parses is a generated file nobody can trust.
 */
export function parseHeaderBlocks(text) {
  const blocks = [];
  let current = null;
  for (const raw of String(text).split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (!raw.startsWith(' ') && !raw.startsWith('\t')) {
      current = { pattern: line, headers: {} };
      blocks.push(current);
      continue;
    }
    if (!current) continue;
    const index = line.indexOf(':');
    if (index <= 0) continue;
    current.headers[line.slice(0, index).trim().toLowerCase()] = line.slice(index + 1).trim();
  }
  return blocks;
}

/** The `Cache-Control` a request path would receive from a parsed `_headers`
 *  file, or null when no block matches it. */
export function cacheControlFor(path, blocks) {
  let value = null;
  for (const block of blocks) {
    if (!patternMatches(block.pattern, path)) continue;
    if (block.headers['cache-control']) value = block.headers['cache-control'];
  }
  return value;
}

/**
 * The whole file. `pages` are dist-relative HTML file names (walk the tree);
 * everything is derived from them, so a new route family cannot quietly miss a
 * cache rule — tests/headers.test.ts fails the build if one does.
 */
export function headersFile({ pages = [], gaId = null, cfToken = null, audioOrigin = DEFAULT_AUDIO_ORIGIN, frameOrigins = [] } = {}) {
  const lines = [
    '# Generated by tools/headers.mjs from the build — do not edit by hand.',
    '#',
    '# Cloudflare Pages `_headers`: security headers apply to every response, and',
    '# cache policy is written per path family so two rules never disagree about',
    '# Cache-Control. Analytics hosts appear only when PUBLIC_GA_ID is a real GA4',
    '# id; with it unset the policy is self-only.',
    '',
    '/*',
    `  Content-Security-Policy: ${csp({ gaId, cfToken, audioOrigin, frameOrigins })}`,
    ...SECURITY_HEADERS.map(([name, value]) => `  ${name}: ${value}`),
    '',
  ];
  for (const pattern of htmlPatterns(pages)) {
    lines.push(pattern, `  Cache-Control: ${CACHE.html}`, '');
  }
  lines.push(
    '/_astro/*',
    `  Cache-Control: ${CACHE.asset}`,
    '',
    '/fonts/*',
    `  Cache-Control: ${CACHE.font}`,
    '',
    '/og/*',
    `  Cache-Control: ${CACHE.image}`,
    '',
    // 35 WebPs on the home grid (ADR-021). Named by slug, not by hash, so the
    // browser revalidates daily while the edge keeps the bytes for a year.
    '/covers/*',
    `  Cache-Control: ${CACHE.media}`,
    '',
    // The preview/e2e tree carries its audio stand-ins under dist/audio; the
    // deployed mp3s live on R2, but a built tree still has to answer for these.
    '/audio/*',
    `  Cache-Control: ${CACHE.media}`,
    '',
    // Render-blocking theme boot. Un-hashed, so it revalidates.
    '/scripts/*',
    `  Cache-Control: ${CACHE.script}`,
    '',
    '/sw.js',
    `  Cache-Control: ${CACHE.worker}`,
    '',
    '/manifest.webmanifest',
    `  Cache-Control: ${CACHE.manifest}`,
    '',
    '/icons/*',
    `  Cache-Control: ${CACHE.image}`,
    '',
    '/notices/*',
    `  Cache-Control: ${CACHE.text}`,
    '',
    '/search.json',
    `  Cache-Control: ${CACHE.index}`,
    '',
    '/queue.json',
    `  Cache-Control: ${CACHE.index}`,
    '',
    '/robots.txt',
    `  Cache-Control: ${CACHE.text}`,
    '',
    '/sitemap.xml',
    `  Cache-Control: ${CACHE.text}`,
    '',
    '/favicon.svg',
    `  Cache-Control: ${CACHE.image}`,
    '',
    '/buy-me-a-coffee.png',
    `  Cache-Control: ${CACHE.image}`,
    '',
    '/_headers',
    `  Cache-Control: ${CACHE.none}`,
    '',
    '/_redirects',
    `  Cache-Control: ${CACHE.none}`,
    '',
  );
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd()}\n`;
}

/**
 * Deletes the analytics loader's chunk when analytics is off.
 *
 * `<Analytics />` is rendered conditionally, but Astro still hoists the script of
 * any component the page imports, so a GA-off build shipped an orphan
 * `_astro/Analytics.*.js` - unreferenced, cached immutable, and containing the
 * googletagmanager host and the whole loader. `/privacy` promises "no measurement
 * script in it at all - not delayed, not disabled, just absent", so the deployed
 * tree has to match that sentence. Returns the files removed.
 */
export function stripOrphanAnalytics(distRoot = join(ROOT, DIST)) {
  const astro = join(distRoot, '_astro');
  if (!existsSync(astro)) return [];
  const removed = [];
  for (const name of readdirSync(astro)) {
    if (!/^Analytics\.astro.*\.js$/.test(name)) continue;
    const path = join(astro, name);
    rmSync(path, { force: true });
    removed.push(relative(distRoot, path).split('\\').join('/'));
  }
  return removed;
}

/** Builds and writes the file. Throws with the missing path when the build has
 *  not run: a headers file generated from an absent tree would be a lie. */
export function writeHeaders({ root = ROOT, dist = DIST, env = process.env } = {}) {
  const base = join(root, dist);
  if (!existsSync(base)) throw new Error(`${dist} is missing — run \`npm run build\` first`);

  const pages = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith('.html')) pages.push(relative(base, path));
    }
  };
  walk(base);

  const gaId = gaIdFromEnv(env.PUBLIC_GA_ID);
  const cfToken = cfAnalyticsTokenFromEnv(env.PUBLIC_CF_ANALYTICS_TOKEN);
  const audioOrigin = audioOriginFromEnv(env.PUBLIC_AUDIO_ORIGIN);
  const frameOrigins = embedFrameOrigins(readTracks(root));
  // An analytics-off build must not carry the loader at all (see
  // stripOrphanAnalytics): delete it before the tree is priced or uploaded.
  const removed = gaId || cfToken ? [] : stripOrphanAnalytics(base);
  const text = headersFile({ pages, gaId, cfToken, audioOrigin, frameOrigins });

  const output = join(root, HEADERS_FILE);
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, text);
  return {
    path: HEADERS_FILE,
    bytes: statSync(output).size,
    pages: pages.length,
    gaId,
    cfToken,
    audioOrigin,
    frameOrigins,
    removed,
    csp: csp({ gaId, cfToken, audioOrigin, frameOrigins }),
  };
}

function main() {
  try {
    const result = writeHeaders();
    console.log(`headers ok: ${result.path} (${result.bytes} B, ${result.pages} page(s))`);
    console.log(`headers: ${result.csp}`);
    const providers = [
      result.gaId ? `GA4 ${result.gaId}` : null,
      result.cfToken ? 'Cloudflare Web Analytics' : null,
    ].filter(Boolean);
    console.log(
      `headers: audio origin ${result.audioOrigin}; analytics ${providers.length ? providers.join(', ') : 'off'}; frame-src ${
        result.frameOrigins.length > 0 ? result.frameOrigins.join(' ') : "'none'"
      }`,
    );
    if (result.removed.length > 0)
      console.log(`headers: removed analytics-off orphan chunk(s): ${result.removed.join(', ')}`);
  } catch (error) {
    console.log(`headers FAILED: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

// Imported by tests/headers.test.ts; only a direct invocation writes the file.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
