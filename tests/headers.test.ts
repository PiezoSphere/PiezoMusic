import { beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CACHE,
  HEADERS_FILE,
  audioOriginFromEnv,
  cacheControlFor,
  csp,
  cspDirectives,
  embedFrameOrigins,
  headersFile,
  htmlPatterns,
  htmlPaths,
  parseHeaderBlocks,
  patternMatches,
  readTracks,
} from '../tools/headers.mjs';
import { canonicalHrefs, inlineViolations, ogTitles, referencedScripts, walk } from '../tools/budgets.mjs';
import { cfAnalyticsTokenFromEnv, gaIdFromEnv } from '../tools/config.mjs';
import { requireBuiltTree } from './global-setup';

const DIST = 'portal/dist';
const built = existsSync(join(DIST, 'index.html'));
const readHeaders = (): string => (existsSync(HEADERS_FILE) ? readFileSync(HEADERS_FILE, 'utf8') : '');
const pages = built ? walk(DIST, ['.html']).map((page) => page.slice(DIST.length + 1)) : [];
const firstPage = built ? readFileSync(join(DIST, 'index.html'), 'utf8') : '';
/** The measurement id the build on disk shipped, read from the document it wrote.
 *  Taking it from `process.env` instead would test the shell, not the build. */
const builtGaId = built
  ? (/<html[^>]*data-analytics="([^"]+)"/.exec(firstPage)?.[1] ?? gaIdFromEnv(process.env.PUBLIC_GA_ID))
  : null;
const builtCfToken = built
  ? (/<html[^>]*data-cf-analytics="([^"]+)"/.exec(firstPage)?.[1] ?? cfAnalyticsTokenFromEnv(process.env.PUBLIC_CF_ANALYTICS_TOKEN))
  : null;
/** The audio origin the build shipped: the origin of the first mp3 a card points
 *  at, which is exactly the origin `media-src` has to allow. */
const builtAudioOrigin = (() => {
  const audio = /data-audio="(https?:\/\/[^"]+)"/.exec(firstPage)?.[1];
  if (!audio) return audioOriginFromEnv(process.env.PUBLIC_AUDIO_ORIGIN);
  try {
    return new URL(audio).origin;
  } catch {
    return audioOriginFromEnv(process.env.PUBLIC_AUDIO_ORIGIN);
  }
})();

/** Every directive of a policy, as `name -> sources`. */
function directives(policy: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of policy.split(';')) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name) out[name] = sources.join(' ');
  }
  return out;
}

describe('the CSP with analytics off (the default build)', () => {
  const policy = directives(csp({ gaId: null }));

  it('states every directive exactly once, in one header value', () => {
    const names = cspDirectives({ gaId: null }).map((directive) => directive.split(' ')[0]);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain('default-src');
    expect(names).toContain('frame-ancestors');
  });

  it('allows this origin only for script, style and connections', () => {
    expect(policy['default-src']).toBe("'self'");
    expect(policy['script-src']).toBe("'self'");
    expect(policy['style-src']).toBe("'self'");
    expect(policy['connect-src']).toBe("'self'");
  });

  it('names no Google or Cloudflare analytics host anywhere in the policy', () => {
    // Unset analytics flags must not widen the policy by one origin: the built
    // pages request nothing third-party, so the policy says nothing third-party.
    expect(csp({ gaId: null, cfToken: null })).not.toMatch(/google|cloudflareinsights/i);
  });

  it('allows data: images (the sleeves are data URLs) and no objects, bases or forms', () => {
    expect(policy['img-src']).toBe("'self' data:");
    expect(policy['object-src']).toBe("'none'");
    expect(policy['base-uri']).toBe("'none'");
    expect(policy['form-action']).toBe("'none'");
    expect(policy['frame-ancestors']).toBe("'none'");
  });

  it('blocks every iframe while no embed provider is used', () => {
    expect(policy['frame-src']).toBe("'none'");
  });
});

describe('the CSP with analytics on', () => {
  const policy = directives(csp({ gaId: 'G-ABC123XYZ' }));

  it('adds gtag.js to script-src and the collection hosts to connect-src', () => {
    expect(policy['script-src']).toBe("'self' https://www.googletagmanager.com");
    expect(policy['connect-src']).toBe(
      "'self' https://www.googletagmanager.com https://www.google-analytics.com " +
        'https://region1.google-analytics.com https://*.analytics.google.com',
    );
  });

  it('allows the collection hosts as images, where gtag falls back to a beacon', () => {
    // gtag4 sends a 1x1 image when sendBeacon/fetch is unavailable, and its
    // conversion pings are images: a policy that widened script-src but not
    // img-src drops those hits and logs a violation instead.
    expect(policy['img-src']).toBe(
      "'self' data: https://www.google-analytics.com https://region1.google-analytics.com " +
        'https://*.analytics.google.com https://www.googletagmanager.com',
    );
  });

  it('keeps style-src, frame-src and the rest untouched', () => {
    expect(policy['style-src']).toBe("'self'");
    expect(policy['frame-src']).toBe("'none'");
    expect(policy['object-src']).toBe("'none'");
  });

  it('stays self-only when the id is not a GA4 id', () => {
    for (const value of ['', 'UA-1234-1', 'GTM-ABC123', 'G-', 'tracking', 'G-ABC 123']) {
      expect(csp({ gaId: value }), value).not.toMatch(/google/i);
    }
  });
});

describe('the CSP with Cloudflare Web Analytics on', () => {
  const TOKEN = '62b47792ffe3403aa71ea054d6624e3f';
  const policy = directives(csp({ cfToken: TOKEN }));

  it('adds the beacon to script-src and the RUM endpoint to connect-src', () => {
    expect(policy['script-src']).toBe("'self' https://static.cloudflareinsights.com");
    expect(policy['connect-src']).toBe("'self' https://cloudflareinsights.com");
    expect(policy['img-src']).toBe("'self' data:");
    expect(policy['style-src']).toBe("'self'");
  });

  it('stays self-only when the token is not a 32-hex site token', () => {
    for (const value of ['', 'not-a-token', '62b47792ffe3403aa71ea054d6624e3', '62b47792ffe3403aa71ea054d6624e3ff']) {
      expect(csp({ cfToken: value }), value).not.toMatch(/cloudflareinsights/i);
    }
  });

  it('combines both providers once each', () => {
    const both = directives(csp({ gaId: 'G-ABC123XYZ', cfToken: TOKEN }));
    expect(both['script-src']).toBe("'self' https://www.googletagmanager.com https://static.cloudflareinsights.com");
    expect(both['connect-src']).toBe(
      "'self' https://www.googletagmanager.com https://www.google-analytics.com " +
        'https://region1.google-analytics.com https://*.analytics.google.com https://cloudflareinsights.com',
    );
  });
});

describe('media-src and the audio origin', () => {
  it('names the origin of PUBLIC_AUDIO_ORIGIN, without the path prefix', () => {
    const origin = audioOriginFromEnv('https://audio.piezosphere.com/audio');
    expect(origin).toBe('https://audio.piezosphere.com');
    expect(directives(csp({ audioOrigin: origin }))['media-src']).toBe("'self' https://audio.piezosphere.com");
  });

  it('falls back to the loopback origin a build without the variable uses', () => {
    expect(audioOriginFromEnv(undefined)).toBe('http://localhost:4321');
    expect(audioOriginFromEnv('')).toBe('http://localhost:4321');
    expect(audioOriginFromEnv('not a url')).toBe('http://localhost:4321');
    expect(audioOriginFromEnv('ftp://audio.example.com')).toBe('http://localhost:4321');
  });

  it('keeps a port, because R2 dev hosts and local servers have one', () => {
    expect(audioOriginFromEnv('http://127.0.0.1:8787/audio')).toBe('http://127.0.0.1:8787');
  });
});

describe('frame-src and the embed ledger', () => {
  it('lists the origin of every embed URL the catalog actually uses', () => {
    const origins = embedFrameOrigins([
      { embed: { url: 'https://bandcamp.com/EmbeddedPlayer/track=1' } },
      { embed: { url: 'https://bandcamp.com/EmbeddedPlayer/track=2' } },
      { embed: { url: 'not a url' } },
      { kind: 'walzer' },
    ]);
    expect(origins).toEqual(['https://bandcamp.com']);
    expect(directives(csp({ frameOrigins: origins }))['frame-src']).toBe('https://bandcamp.com');
  });

  it('is the catalog, not the ledger: no embed tracks means no iframe at all', () => {
    expect(embedFrameOrigins([])).toEqual([]);
    expect(directives(csp({ frameOrigins: [] }))['frame-src']).toBe("'none'");
  });
});

describe('cache policy patterns', () => {
  it('turns a directory index into its URL and leaves a file page alone', () => {
    expect(htmlPaths(['index.html', 'credits/index.html', 'track/a/index.html', '404.html'])).toEqual([
      '/',
      '/404.html',
      '/credits/',
      '/track/a/',
    ]);
  });

  it('collapses a route family of three or more pages into one wildcard', () => {
    const patterns = htmlPatterns(['index.html', 'credits/index.html', 'track/a/index.html', 'track/b/index.html', 'track/c/index.html']);
    expect(patterns).toEqual(['/', '/credits/', '/track/*']);
    expect(patterns).not.toContain('/track/a/');
  });

  it('matches one and two page families literally, so a stray route cannot hide', () => {
    expect(htmlPatterns(['index.html', 'a/index.html', 'b/index.html'])).toEqual(['/', '/a/', '/b/']);
  });

  it('collapses a locale family including its home URL into one wildcard with no overlap', () => {
    const patterns = htmlPatterns([
      'index.html',
      'credits/index.html',
      'zh/index.html',
      'zh/browse/index.html',
      'zh/settings/index.html',
      'zh/mood/chill/index.html',
      'zh/track/a/index.html',
    ]);
    expect(patterns).toEqual(['/', '/credits/', '/zh/*']);
    expect(patterns).not.toContain('/zh/');
    // The wildcard must cover the locale home URL too (`/zh/`).
    expect(patternMatches('/zh/*', '/zh/')).toBe(true);
    expect(patternMatches('/zh/*', '/zh/browse/')).toBe(true);
    expect(patternMatches('/zh/*', '/zhx/')).toBe(false);
  });

  it('matches paths the way Cloudflare Pages matches them', () => {
    expect(patternMatches('/track/*', '/track/a/')).toBe(true);
    // `*` is zero or more characters, so a wildcard also matches its own prefix.
    expect(patternMatches('/track/*', '/track/')).toBe(true);
    expect(patternMatches('/', '/')).toBe(true);
    expect(patternMatches('/credits/', '/credits')).toBe(false);
    expect(patternMatches('/a.b', '/axb')).toBe(false);
  });
});

describe('the generated file', () => {
  const text = headersFile({
    pages: ['index.html', 'credits/index.html', 'track/a/index.html', 'track/b/index.html', 'track/c/index.html'],
    gaId: null,
    audioOrigin: 'https://audio.example.com',
  });
  const blocks = parseHeaderBlocks(text);

  it('carries the security headers on every path', () => {
    const global = blocks.find((block) => block.pattern === '/*');
    expect(global?.headers['strict-transport-security']).toBe('max-age=31536000; includeSubDomains');
    expect(global?.headers['x-content-type-options']).toBe('nosniff');
    expect(global?.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(global?.headers['permissions-policy']).toContain('camera=()');
    expect(global?.headers['permissions-policy']).toContain('microphone=()');
    expect(global?.headers['permissions-policy']).toContain('geolocation=()');
    expect(global?.headers['content-security-policy']).toBe(csp({ audioOrigin: 'https://audio.example.com' }));
  });

  it('gives hashed assets a year and the HTML a short browser TTL with a long edge TTL', () => {
    expect(cacheControlFor('/_astro/x.js', blocks)).toBe(CACHE.asset);
    expect(CACHE.asset).toContain('immutable');
    expect(cacheControlFor('/credits/', blocks)).toBe(CACHE.html);
    // No must-revalidate: it cancels stale-while-revalidate, and serving the
    // stale copy while it refreshes is the policy meant here.
    expect(CACHE.html).toBe('public, max-age=300, s-maxage=31536000, stale-while-revalidate=86400');
    // The search index is not a page: an edge copy a year old would advertise
    // tracks this deploy does not have, so it revalidates on every request.
    expect(CACHE.index).toBe('public, max-age=0, must-revalidate');
  });

  it('gives un-hashed fonts a day at the browser, notices an hour and the headers file no caching', () => {
    expect(cacheControlFor('/fonts/inter-var-subset.woff2', blocks)).toBe(CACHE.font);
    expect(CACHE.font).toContain('max-age=86400');
    expect(CACHE.font).not.toContain('immutable');
    // /fonts/* also carries OFL texts and a README, none content-hashed.
    expect(cacheControlFor('/fonts/OFL-Inter.txt', blocks)).toBe(CACHE.font);
    expect(cacheControlFor('/notices/third-party-license.txt', blocks)).toBe(CACHE.text);
    expect(cacheControlFor('/_headers', blocks)).toBe(CACHE.none);
  });

  it('covers the cover, audio and boot-script families the review found unruled (B4)', () => {
    // 35 WebPs and the render-blocking theme boot shipped with no rule at all.
    expect(cacheControlFor('/covers/copper-kettle-hour.webp', blocks)).toBe(CACHE.media);
    expect(cacheControlFor('/audio/copper-kettle-hour.mp3', blocks)).toBe(CACHE.media);
    expect(cacheControlFor('/scripts/theme-boot.js', blocks)).toBe(CACHE.script);
    // The boot script is not content-hashed: `immutable` would pin stale theme
    // logic across a deploy, so it must revalidate.
    expect(CACHE.script).toBe('public, max-age=0, must-revalidate');
    expect(CACHE.script).not.toContain('immutable');
  });

  it('covers every page it was given, and nothing it was not', () => {
    for (const path of ['/', '/credits/', '/track/a/', '/track/b/', '/track/c/']) {
      expect(cacheControlFor(path, blocks), path).toBe(CACHE.html);
    }
    expect(cacheControlFor('/no-such-page/', blocks)).toBeNull();
  });

  it('parses back into blocks that a host could apply', () => {
    expect(blocks.length).toBeGreaterThan(5);
    expect(blocks.every((block) => block.pattern.startsWith('/'))).toBe(true);
    for (const block of blocks) expect(Object.keys(block.headers).length, block.pattern).toBeGreaterThan(0);
  });
});

describe('the shipped tree', () => {
  // No `it.skipIf(!built)`: a built-tree gate that skips itself never runs (round
  // 1's finding). A full run fails in tests/global-setup.ts; a targeted run fails
  // here, naming the missing build, instead of printing green.
  beforeAll(() => requireBuiltTree('tests/headers.test.ts'));

  it('has a _headers file with a policy for the build that produced it', () => {
    const text = readHeaders();
    expect(text).not.toBe('');
    // The same inputs the build had: a policy that ignores the build's own
    // PUBLIC_GA_ID would be exactly the drift this file exists to prevent.
    const expected = csp({
      gaId: builtGaId,
      cfToken: builtCfToken,
      audioOrigin: builtAudioOrigin,
      frameOrigins: embedFrameOrigins(readTracks()),
    });
    expect(text).toContain(`Content-Security-Policy: ${expected}`);
  });

  it('gives every built page a Cache-Control rule', () => {
    const blocks = parseHeaderBlocks(readHeaders());
    for (const path of htmlPaths(pages)) expect(cacheControlFor(path, blocks), path).toBe(CACHE.html);
  });

  it('gives every built page exactly one matching Cache-Control rule (no overlaps)', () => {
    const blocks = parseHeaderBlocks(readHeaders()).filter((block) => block.headers['cache-control']);
    for (const path of htmlPaths(pages)) {
      const matches = blocks.filter((block) => patternMatches(block.pattern, path));
      expect(matches.map((block) => block.pattern), path).toHaveLength(1);
    }
  });

  it('gives every non-HTML file in the tree a Cache-Control rule, not just pages', () => {
    // The gate now walks the whole dist tree; a new asset family with no rule is
    // a failure on the next build rather than a year of wrong caching.
    const blocks = parseHeaderBlocks(readHeaders());
    const assets = walk(DIST).filter((file) => !file.endsWith('.html'));
    expect(assets.length).toBeGreaterThan(10);
    for (const file of assets) {
      const path = file.slice(DIST.length + 1).split('\\').join('/');
      expect(cacheControlFor(`/${path}`, blocks), path).not.toBeNull();
    }
  });

  it('keeps every built page free of inline sinks the CSP would block', () => {
    for (const page of walk(DIST, ['.html'])) {
      expect(inlineViolations(readFileSync(page, 'utf8')), page).toEqual([]);
    }
  });

  it('has one canonical and one og:title on every page (the 404 is noindex, no canonical)', () => {
    for (const page of walk(DIST, ['.html'])) {
      const html = readFileSync(page, 'utf8');
      if (page.endsWith('404.html')) {
        expect(canonicalHrefs(html), page).toHaveLength(0);
        expect(html, page).toMatch(/<meta\b[^>]*\bname=["']robots["'][^>]*\bcontent=["'][^"']*\bnoindex\b/i);
      } else {
        expect(canonicalHrefs(html), page).toHaveLength(1);
      }
      expect(ogTitles(html), page).toHaveLength(1);
    }
  });

  it('is exactly what the generator produces for this tree', () => {
    // The file on disk has to be the generator's output, not an edit: if someone
    // hand-tunes a header the next build would silently drop it, and if the
    // generator changes without a rebuild the shipped policy is stale.
    const expected = headersFile({
      pages,
      gaId: builtGaId,
      cfToken: builtCfToken,
      audioOrigin: builtAudioOrigin,
      frameOrigins: embedFrameOrigins(readTracks()),
    });
    expect(readHeaders()).toBe(expected);
  });
});

describe('analytics in the built HTML', () => {
  const html = built ? readFileSync(join(DIST, 'index.html'), 'utf8') : '';
  const gaEnabled = /data-analytics=/.test(html);
  const cfEnabled = /data-cf-analytics=/.test(html);
  const analyticsEnabled = gaEnabled || cfEnabled;
  /** Module scripts whose file name is the analytics loader. */
  const loaderTags = (source: string): string[] => referencedScripts(source).filter((src) => /Analytics\.astro/.test(src));
  const ANALYTICS_HOSTS = /googletagmanager|google-analytics|cloudflareinsights/;

  it.skipIf(!built || analyticsEnabled)('with both analytics flags unset: no third-party host, no loader, no CSP allowance', () => {
    for (const page of walk(DIST, ['.html'])) {
      const source = readFileSync(page, 'utf8');
      expect(source, page).not.toMatch(ANALYTICS_HOSTS);
      expect(loaderTags(source), page).toEqual([]);
      expect(source, page).not.toMatch(/data-(analytics|cf-analytics)=/);
    }
    // Every emitted file, not just HTML: Astro hoists the script of any imported
    // component even when it never renders, so an analytics-off build used to
    // publish an unreferenced _astro/Analytics.*.js carrying the gtag host. The
    // privacy page promises the loader is absent, so the whole tree is scanned
    // and the orphan chunk is deleted at postbuild.
    for (const file of walk(DIST, ['.html', '.js', '.json', '.css', '.txt', '.xml', '.svg']))
      expect(readFileSync(file, 'utf8'), file).not.toMatch(ANALYTICS_HOSTS);
    expect(readdirSync(join(DIST, '_astro')).filter((name) => /^Analytics\.astro/.test(name))).toEqual([]);
    expect(readHeaders()).not.toMatch(ANALYTICS_HOSTS);
  });

  it.skipIf(!built || !gaEnabled)('with PUBLIC_GA_ID set: one local loader per page and the GA hosts in the policy', () => {
    for (const page of walk(DIST, ['.html'])) {
      const source = readFileSync(page, 'utf8');
      expect(loaderTags(source), page).toHaveLength(1);
      // The loader is local: the only third-party origin in the document is the
      // data attribute's value, never a script src.
      expect(source).toMatch(/<html[^>]*data-analytics="G-[A-Z0-9]+"/);
      for (const src of referencedScripts(source)) expect(src.startsWith('/'), src).toBe(true);
    }
    expect(readHeaders()).toContain('https://www.googletagmanager.com');
  });

  it.skipIf(!built || !cfEnabled)('with PUBLIC_CF_ANALYTICS_TOKEN set: one local loader per page and the Cloudflare hosts in the policy', () => {
    for (const page of walk(DIST, ['.html'])) {
      const source = readFileSync(page, 'utf8');
      expect(loaderTags(source), page).toHaveLength(1);
      // The token travels in a data attribute, never a script src or inline tag.
      expect(source).toMatch(/<html[^>]*data-cf-analytics="[a-f0-9]{32}"/i);
      for (const src of referencedScripts(source)) expect(src.startsWith('/'), src).toBe(true);
    }
    expect(readHeaders()).toContain('https://static.cloudflareinsights.com');
    expect(readHeaders()).toContain('https://cloudflareinsights.com');
  });
});
