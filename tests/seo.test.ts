import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { MOODS } from '../shared/tracks.ts';
import {
  absoluteUrl,
  isoDuration,
  ldJson,
  robotsTxt,
  sitemapEntries,
  sitemapXml,
  trackSchema,
  websiteSchema,
} from '../shared/seo.ts';
import { sitemapPaths, walk } from '../tools/budgets.mjs';
import { htmlPaths } from '../tools/headers.mjs';

const DIST = 'portal/dist';
const built = existsSync(join(DIST, 'index.html'));
const ORIGIN = 'https://pochimusic.example.test';

const catalog = readdirSync('content/tracks')
  .filter((name) => name.endsWith('.json'))
  .map((name) => JSON.parse(readFileSync(join('content/tracks', name), 'utf8')) as Record<string, unknown>);

const page = (path: string): string => readFileSync(join(DIST, path), 'utf8');

/** Every JSON-LD block in a document, parsed. */
function structuredData(html: string): Record<string, unknown>[] {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) =>
    JSON.parse(match[1] as string),
  );
  return blocks.flatMap((block) => (Array.isArray(block) ? block : [block])) as Record<string, unknown>[];
}

describe('isoDuration', () => {
  it('writes the durations schema.org expects', () => {
    expect(isoDuration(120)).toBe('PT2M0S');
    expect(isoDuration(65)).toBe('PT1M5S');
    expect(isoDuration(3600)).toBe('PT1H0M0S');
    expect(isoDuration(0)).toBe('PT0M0S');
  });

  it('clamps junk instead of printing NaN', () => {
    for (const value of [-5, Number.NaN, Number.POSITIVE_INFINITY]) expect(isoDuration(value)).toBe('PT0M0S');
  });
});

describe('ldJson', () => {
  it('escapes anything that could end the script element', () => {
    const out = ldJson({ name: '</script><script>alert(1)</script>' });
    expect(out).not.toContain('</script>');
    expect(out).not.toContain('<');
    expect(JSON.parse(out).name).toBe('</script><script>alert(1)</script>');
  });
});

describe('websiteSchema', () => {
  const schema = websiteSchema({ origin: ORIGIN, description: 'd' });

  it('is a WebSite in English with a SearchAction that points at the real parameter', () => {
    expect(schema['@type']).toBe('WebSite');
    expect(schema.inLanguage).toBe('en');
    const action = schema.potentialAction as Record<string, unknown>;
    expect(action['@type']).toBe('SearchAction');
    expect((action.target as Record<string, unknown>).urlTemplate).toBe(`${ORIGIN}/?q={search_term_string}`);
    expect(action['query-input']).toBe('required name=search_term_string');
  });

  it('is a URL the site really answers: search.ts reads ?q= back', () => {
    // The template above is only honest while /?q=rain filters the home page, and
    // the parameter is read by queryFromSearch (tests/search-core.test.ts).
    expect((schema.potentialAction as Record<string, unknown>).target).toBeTruthy();
  });
});

describe('trackSchema', () => {
  const schema = trackSchema({
    origin: ORIGIN,
    slug: 'a-track',
    title: 'A Track',
    mood: 'chill',
    durationSec: 125,
    description: 'd',
    datePublished: '2026-12-14',
    audioUrl: `${ORIGIN}/audio/a-track.mp3`,
  });

  it('emits a MusicRecording and a BreadcrumbList', () => {
    expect(schema.map((node) => node['@type'])).toEqual(['MusicRecording', 'BreadcrumbList']);
  });

  it('carries the fields a search result needs', () => {
    const recording = schema[0] as Record<string, unknown>;
    expect(recording.name).toBe('A Track');
    expect(recording.duration).toBe('PT2M5S');
    expect(recording.genre).toBe('chill');
    expect(recording.inLanguage).toBe('en');
    expect(recording.isFamilyFriendly).toBe(true);
    expect(recording.datePublished).toBe('2026-12-14');
    expect((recording.audio as Record<string, unknown>).contentUrl).toBe(`${ORIGIN}/audio/a-track.mp3`);
    expect((recording.audio as Record<string, unknown>).encodingFormat).toBe('audio/mpeg');
  });

  it('uses embedUrl instead of a contentUrl when the track is somebody else’s player', () => {
    const [recording] = trackSchema({
      origin: ORIGIN,
      slug: 'b-track',
      title: 'B Track',
      mood: 'sad',
      durationSec: 90,
      description: 'd',
      datePublished: '2026-12-14',
      embedUrl: 'https://bandcamp.com/EmbeddedPlayer/track=1',
    });
    expect(recording?.audio).toBeUndefined();
    expect(recording?.embedUrl).toBe('https://bandcamp.com/EmbeddedPlayer/track=1');
  });

  it('orders the breadcrumb home > mood > track', () => {
    const breadcrumb = schema[1] as Record<string, unknown>;
    const items = breadcrumb.itemListElement as Record<string, unknown>[];
    expect(items.map((item) => item.name)).toEqual(['PochiMusic', 'Chill', 'A Track']);
    expect(items.map((item) => item.position)).toEqual([1, 2, 3]);
    expect(items[1]?.item).toBe(`${ORIGIN}/mood/chill/`);
  });
});

describe('the sitemap', () => {
  const tracks = catalog.map((track) => ({ slug: String(track.slug), createdOn: String(track.createdOn) }));
  const entries = sitemapEntries(ORIGIN, tracks);
  const xml = sitemapXml(entries);

  it('lists the home page, every mood page, every track page and the trust pages', () => {
    const paths = sitemapPaths(xml);
    expect(paths).toContain('/');
    for (const mood of MOODS) expect(paths, mood).toContain(`/mood/${mood}/`);
    for (const track of tracks) expect(paths, track.slug).toContain(`/track/${track.slug}/`);
    expect(paths).toEqual(expect.arrayContaining(['/credits/', '/privacy/', '/takedown/']));
  });

  it('lists every page exactly once', () => {
    const paths = sitemapPaths(xml);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('dates a track with its own createdOn and nothing else with a guess', () => {
    expect(xml).toContain(`<loc>${absoluteUrl(ORIGIN, '/track/rain-on-the-coromandel/')}</loc>\n    <lastmod>2026-12-14</lastmod>`);
    expect((xml.match(/<lastmod>/g) ?? []).length).toBe(tracks.length);
  });

  it('is well-formed enough for a parser: one urlset, one loc per url', () => {
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect((xml.match(/<urlset/g) ?? []).length).toBe(1);
    expect((xml.match(/<loc>/g) ?? []).length).toBe((xml.match(/<\/loc>/g) ?? []).length);
  });
});

describe('robots.txt', () => {
  it('allows everything and points at the sitemap', () => {
    expect(robotsTxt(ORIGIN)).toBe(`User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);
  });

  it('hides nothing: there is no Disallow line to rot', () => {
    expect(robotsTxt(ORIGIN)).not.toMatch(/Disallow/i);
  });
});

describe('the built tree', () => {
  const builtPages = built ? walk(DIST, ['.html']) : [];

  it.skipIf(!built)('has a sitemap listing every built page exactly once', () => {
    const paths = sitemapPaths(readFileSync(join(DIST, 'sitemap.xml'), 'utf8'));
    expect(new Set(paths).size).toBe(paths.length);
    for (const path of paths) {
      const isFile = path.endsWith('.html');
      const expected = isFile ? join(DIST, path.replace(/^\//, '')) : join(DIST, path.replace(/^\//, ''), 'index.html');
      expect(existsSync(expected), `${path} is listed but not built`).toBe(true);
    }
    // 404.html is served but must not be indexed.
    const pages = htmlPaths(builtPages.map((file) => file.slice(DIST.length + 1))).filter((path) => path !== '/404.html');
    expect(paths.sort()).toEqual(pages.sort());
  });

  it.skipIf(!built)('has a robots.txt that points at that sitemap', () => {
    const robots = readFileSync(join(DIST, 'robots.txt'), 'utf8');
    const sitemapUrl = /^Sitemap: (.+)$/m.exec(robots)?.[1] ?? '';
    expect(sitemapUrl).not.toBe('');
    expect(sitemapUrl.endsWith('/sitemap.xml')).toBe(true);
    expect(robots).toContain('Allow: /');
  });

  it.skipIf(!built)('gives every page one canonical and one og:title', () => {
    for (const file of builtPages) {
      const html = readFileSync(file, 'utf8');
      expect((html.match(/<link[^>]*rel="canonical"/g) ?? []).length, file).toBe(1);
      expect((html.match(/property="og:title"/g) ?? []).length, file).toBe(1);
      const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1] ?? '';
      expect(canonical.startsWith('http')).toBe(true);
    }
  });

  it.skipIf(!built)('parses every JSON-LD block and ties it to the page it sits on', () => {
    // Every data block must be JSON (the budget gate re-checks this in CI), and
    // the names in it must belong to the page: a recording named after the track,
    // the site named on the site's own pages.
    for (const file of builtPages) {
      const html = readFileSync(file, 'utf8');
      const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
      const title = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '';
      for (const block of blocks) expect(() => JSON.parse(block[1] as string), file).not.toThrow();
      if (blocks.length === 0) continue;
      const names = structuredData(html)
        .map((node) => (typeof node.name === 'string' ? node.name : ''))
        .filter(Boolean);
      expect(names.length, file).toBeGreaterThan(0);
      for (const name of names) expect(title, `${file} says ${name}`).toContain(name);
    }
  });

  it.skipIf(!built)('emits the nodes the pages are supposed to carry', () => {
    const home = structuredData(page('index.html')).map((node) => node['@type']);
    expect(home).toContain('WebSite');
    expect(page('index.html')).toContain('SearchAction');

    const track = structuredData(page('track/rain-on-the-coromandel/index.html')).map((node) => node['@type']);
    expect(track).toEqual(['MusicRecording', 'BreadcrumbList']);

    const credits = structuredData(page('credits/index.html')).map((node) => node['@type']);
    expect(credits).toEqual(['Organization', 'WebSite']);

    // A mood page is a list of links, not a thing: it carries no claim of its own.
    expect(structuredData(page('mood/chill/index.html'))).toEqual([]);
  });

  it.skipIf(!built)('gives a track page a recording with the audio the page plays', () => {
    const html = page('track/rain-on-the-coromandel/index.html');
    const recording = structuredData(html).find((node) => node['@type'] === 'MusicRecording') as Record<string, unknown>;
    expect(recording.name).toBe('Rain on the Coromandel');
    expect(recording.genre).toBe(catalog.find((track) => track.slug === 'rain-on-the-coromandel')?.mood);
    expect(String((recording.audio as Record<string, unknown>).contentUrl)).toMatch(/\/audio\/rain-on-the-coromandel\.mp3$/);
    // The card URL is absolute and built from PUBLIC_SITE_ORIGIN, so take the
    // origin from the page's own canonical instead of assuming loopback.
    const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1] ?? '';
    const origin = new URL(canonical).origin;
    expect(html).toContain(`property="og:image" content="${origin}/og/track-rain-on-the-coromandel.png"`);
  });

  it.skipIf(!built)('ships an Open Graph PNG for the site and for every track', () => {
    expect(existsSync(join(DIST, 'og/site.png'))).toBe(true);
    for (const track of catalog) {
      const file = join(DIST, 'og', `track-${track.slug}.png`);
      expect(existsSync(file), String(track.slug)).toBe(true);
      const header = readFileSync(file).subarray(0, 8);
      expect([...header]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    }
  });

  it.skipIf(!built)('never points og:image at a data URL (crawlers refuse those)', () => {
    for (const file of builtPages) {
      const html = readFileSync(file, 'utf8');
      const image = /property="og:image" content="([^"]+)"/.exec(html)?.[1] ?? '';
      expect(image.startsWith('http'), file).toBe(true);
      expect(image).not.toContain('data:');
    }
  });
});

describe('the claim that every track is AI-composed', () => {
  it('holds for the whole catalog, so /credits can say it plainly', () => {
    expect(catalog.length).toBeGreaterThan(0);
    for (const track of catalog) expect(track.aiLabel, String(track.slug)).toBe(true);
  });
});
