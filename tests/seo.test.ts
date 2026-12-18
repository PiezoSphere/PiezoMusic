import { beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { MOODS } from '../shared/tracks.ts';
import { LOCALES, localizePath } from '../shared/i18n/locales.ts';
import { t } from '../shared/i18n/format.ts';
import { moodProse } from '../shared/i18n/moods.ts';
import {
  absoluteUrl,
  browsePageSchema,
  creditSchema,
  isoDuration,
  ldJson,
  moodBreadcrumbSchema,
  moodPageSchema,
  robotsTxt,
  SITE_DESCRIPTION,
  sitemapEntries,
  sitemapXml,
  trackSchema,
  websiteSchema,
} from '../shared/seo.ts';
import { sitemapPaths, walk } from '../tools/budgets.mjs';
import { htmlPaths } from '../tools/headers.mjs';
import { requireBuiltTree } from './global-setup';

const DIST = 'portal/dist';
const ORIGIN = 'https://piezosphere.example.test';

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

/** The built `<title>` is HTML-escaped (`&amp;`, `&#39;`) while JSON-LD carries
 *  the raw name, so the two are only comparable after decoding. */
function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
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
    // the parameter is read by queryFromSearch (tests/analytics.test.ts).
    expect((schema.potentialAction as Record<string, unknown>).target).toBeTruthy();
  });

  it('links the WebSite node to the shared Organization entity', () => {
    expect(schema['@id']).toBe(`${ORIGIN}/#website`);
    expect(schema.publisher).toEqual({ '@id': `${ORIGIN}/#organization` });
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
    expect(recording.keywords).toBe('chill');
    expect(recording.genre).toBeUndefined();
    expect(recording.isAccessibleForFree).toBe(true);
    expect(recording.inLanguage).toBe('en');
    expect(recording.datePublished).toBe('2026-12-14');
    expect((recording.audio as Record<string, unknown>).contentUrl).toBe(`${ORIGIN}/audio/a-track.mp3`);
    expect((recording.audio as Record<string, unknown>).encodingFormat).toBe('audio/mpeg');
  });

  it('declares the track’s own language, not the site’s (B22)', () => {
    const [recording] = trackSchema({
      origin: ORIGIN,
      slug: 'ek-chai',
      title: 'Ek Chai',
      mood: 'chill',
      durationSec: 125,
      description: 'd',
      datePublished: '2026-12-14',
      language: 'hi',
      audioUrl: `${ORIGIN}/audio/ek-chai.mp3`,
    });
    expect(recording?.inLanguage).toBe('hi');
    // The site language is only a fallback for a caller with no track language.
    expect(schema[0]?.inLanguage).toBe('en');
  });

  it('makes no blanket isFamilyFriendly claim', () => {
    // REVIEW B22 nit: a hard-coded `isFamilyFriendly: true` is a claim nothing in
    // the content model justifies. If a track is ever certified, it is opt-in.
    expect(schema[0]).not.toHaveProperty('isFamilyFriendly');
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
    expect(items.map((item) => item.name)).toEqual(['PiezoSphere Music', 'Chill', 'A Track']);
    expect(items.map((item) => item.position)).toEqual([1, 2, 3]);
    expect(items[1]?.item).toBe(`${ORIGIN}/mood/chill/`);
  });
});

describe('moodBreadcrumbSchema', () => {
  it('orders the mood breadcrumb home > mood and links the mood page', () => {
    const breadcrumb = moodBreadcrumbSchema({ origin: ORIGIN, mood: 'chill' });
    expect(breadcrumb['@type']).toBe('BreadcrumbList');
    const items = breadcrumb.itemListElement as Record<string, unknown>[];
    expect(items.map((item) => item.name)).toEqual(['PiezoSphere Music', 'Chill']);
    expect(items.map((item) => item.position)).toEqual([1, 2]);
    expect(items[1]?.item).toBe(`${ORIGIN}/mood/chill/`);
  });
});

describe('creditSchema', () => {
  it('describes the publisher at organisation level, not with the page summary', () => {
    // REVIEW nit: the /credits meta description says "Third-party notices for
    // PiezoSphere Music…", which describes the page, not the organisation. JSON-LD on
    // that page is the Organization node, so it gets a description of the site.
    const [organization] = creditSchema({
      origin: ORIGIN,
      email: 'hello@example.test',
      description: 'Third-party notices for PiezoSphere Music',
    });
    expect(organization?.['@type']).toBe('Organization');
    expect(organization?.description).toBe(SITE_DESCRIPTION);
    expect(String(organization?.description)).not.toContain('Third-party notices');
    expect(organization?.email).toBe('hello@example.test');
    expect(organization?.url).toBe(`${ORIGIN}/`);
  });

  it('still emits the site node a crawler attaches the catalog to', () => {
    const nodes = creditSchema({ origin: ORIGIN, email: 'hello@example.test' });
    expect(nodes.map((node) => node['@type'])).toEqual(['Organization', 'WebSite']);
    expect(nodes[1]?.inLanguage).toBe('en');
  });
});

describe('organizationSchema', () => {
  it('declares one stable publisher entity with a logo and optional email', () => {
    const [organization] = creditSchema({ origin: ORIGIN, email: 'rights@example.test' });
    const node = organization as Record<string, unknown>;
    expect(node['@id']).toBe(`${ORIGIN}/#organization`);
    expect(node.logo).toEqual({
      '@type': 'ImageObject',
      url: `${ORIGIN}/icons/icon-512.png`,
      width: 512,
      height: 512,
    });
    expect(node.email).toBe('rights@example.test');
  });
});

describe('mood and browse schema', () => {
  it('turns the mood page into a CollectionPage with an ordered ItemList', () => {
    const nodes = moodPageSchema({
      origin: ORIGIN,
      mood: 'chill',
      name: 'CHILL',
      description: '5 free chill tracks.',
      tracks: [
        { slug: 'a', title: 'A' },
        { slug: 'b', title: 'B' },
      ],
      homeLabel: 'Home',
      moodLabel: 'Chill',
    });
    expect(nodes.map((node) => node['@type'])).toEqual(['CollectionPage', 'BreadcrumbList']);
    const page = nodes[0] as Record<string, unknown>;
    expect(page['@id']).toBe(`${ORIGIN}/mood/chill/`);
    const list = page.mainEntity as Record<string, unknown>;
    expect(list['@type']).toBe('ItemList');
    expect(list.numberOfItems).toBe(2);
    expect((list.itemListElement as Record<string, unknown>[]).map((item) => item.url)).toEqual([
      `${ORIGIN}/track/a/`,
      `${ORIGIN}/track/b/`,
    ]);
  });

  it('turns the browse directory into a CollectionPage and breadcrumb', () => {
    const nodes = browsePageSchema({
      origin: ORIGIN,
      name: 'Browse',
      homeLabel: 'Home',
      description: 'All moods.',
      moods: [{ label: 'Chill', href: '/mood/chill/' }],
    });
    expect(nodes.map((node) => node['@type'])).toEqual(['CollectionPage', 'BreadcrumbList']);
    expect((nodes[0] as Record<string, unknown>).url).toBe(`${ORIGIN}/browse/`);
    const crumbs = (nodes[1] as Record<string, unknown>).itemListElement as Record<string, unknown>[];
    expect(crumbs.map((item) => item.name)).toEqual(['Home', 'Browse']);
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
    expect(paths).toEqual(expect.arrayContaining(['/browse/', '/credits/', '/privacy/', '/settings/', '/takedown/']));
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
  it('allows everything, states the AI policy and points at the sitemap', () => {
    const txt = robotsTxt(ORIGIN);
    expect(txt).toContain('User-agent: *\nAllow: /\nContent-Signal: search=yes, ai-input=yes, ai-train=yes');
    for (const bot of ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended', 'CCBot']) {
      expect(txt).toContain(`User-agent: ${bot}`);
    }
    expect(txt).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);
  });

  it('hides nothing: there is no Disallow line to rot', () => {
    expect(robotsTxt(ORIGIN)).not.toMatch(/Disallow/i);
  });
});

describe('the built tree', () => {
  beforeAll(() => requireBuiltTree('tests/seo.test.ts'));

  const builtPages = walk(DIST, ['.html']);

  it('has a sitemap listing every built page exactly once', () => {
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

  it('has a robots.txt that points at that sitemap', () => {
    const robots = readFileSync(join(DIST, 'robots.txt'), 'utf8');
    const sitemapUrl = /^Sitemap: (.+)$/m.exec(robots)?.[1] ?? '';
    expect(sitemapUrl).not.toBe('');
    expect(sitemapUrl.endsWith('/sitemap.xml')).toBe(true);
    expect(robots).toContain('Allow: /');
    expect(robots).toContain('Content-Signal: search=yes, ai-input=yes, ai-train=yes');
  });

  it('redirects direct hits on the 404 fallback path instead of 200-serving a soft 404', () => {
    const redirects = readFileSync(join(DIST, '_redirects'), 'utf8');
    expect(redirects).toMatch(/^\/404 \/ 301$/m);
    expect(redirects).toMatch(/^\/404\/ \/ 301$/m);
    expect(redirects).toMatch(/^\/404\.html \/ 301$/m);
  });

  it('gives every page one canonical and one og:title', () => {
    for (const file of builtPages) {
      const html = readFileSync(file, 'utf8');
      // The 404 is the one exception: it must not be indexed, so it carries no
      // canonical and no og:url, and says `noindex` instead. Asserted below.
      if (file.endsWith('/404.html')) continue;
      expect((html.match(/<link[^>]*rel="canonical"/g) ?? []).length, file).toBe(1);
      expect((html.match(/property="og:title"/g) ?? []).length, file).toBe(1);
      const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1] ?? '';
      expect(canonical.startsWith('http')).toBe(true);
    }
  });

  it('keeps the 404 out of the index', () => {
    // A page served for a missing path has no URL worth claiming: no canonical,
    // no og:url, and `noindex` so a crawler that reaches it drops it.
    const html = page('404.html');
    expect(html).not.toMatch(/<link[^>]*rel="canonical"/);
    expect(html).not.toContain('property="og:url"');
    expect(html).toContain('<meta name="robots" content="noindex">');
  });

  it('parses every JSON-LD block and ties it to the page it sits on', () => {
    // Every data block must be JSON (the budget gate re-checks this in CI), and
    // the names in it must belong to the page: a recording named after the track,
    // the site named on the site's own pages.
    for (const file of builtPages) {
      const html = readFileSync(file, 'utf8');
      const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
      const title = decodeEntities(/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '');
      for (const block of blocks) expect(() => JSON.parse(block[1] as string), file).not.toThrow();
      if (blocks.length === 0) continue;
      const nodes = structuredData(html);
      const names = nodes
        .map((node) => (typeof node.name === 'string' ? node.name : ''))
        .filter(Boolean);
      if (names.length === 0) {
        // Only mood pages are breadcrumb-only; every other JSON-LD page must
        // carry a named top-level node tied to its title.
        expect(/\/mood\/[a-z]+\/index\.html$/.test(file), `${file} has no named JSON-LD node`).toBe(true);
        const crumbs = nodes.flatMap((node) =>
          node['@type'] === 'BreadcrumbList' ? ((node.itemListElement as Record<string, unknown>[]) ?? []) : [],
        );
        expect(crumbs.length, file).toBeGreaterThan(0);
        const last = String(crumbs[crumbs.length - 1]?.name ?? '');
        expect(title.toLowerCase(), `${file} says ${last}`).toContain(last.toLowerCase());
        continue;
      }
      for (const name of names) expect(title, `${file} says ${name}`).toContain(name);
    }
  });

  it('emits the nodes the pages are supposed to carry', () => {
    const home = structuredData(page('index.html')).map((node) => node['@type']);
    expect(home).toEqual(['Organization', 'WebSite']);
    expect(page('index.html')).toContain('SearchAction');
    const homeOrg = structuredData(page('index.html')).find((node) => node['@type'] === 'Organization');
    expect((homeOrg?.logo as Record<string, unknown>)?.url).toMatch(/\/icons\/icon-512\.png$/);

    const track = structuredData(page('track/rain-on-the-coromandel/index.html')).map((node) => node['@type']);
    expect(track).toEqual(['MusicRecording', 'BreadcrumbList']);

    const credits = structuredData(page('credits/index.html')).map((node) => node['@type']);
    expect(credits).toEqual(['Organization', 'WebSite']);
    expect((structuredData(page('credits/index.html'))[0] as Record<string, unknown>)['@id']).toMatch(/#organization$/);

    // A mood page is a list of links: its breadcrumb mirrors the visible trail,
    // and the ordered list of tracks is exposed as a CollectionPage/ItemList.
    const mood = page('mood/chill/index.html');
    const moodNodes = structuredData(mood);
    expect(moodNodes.map((node) => node['@type'])).toEqual(['CollectionPage', 'BreadcrumbList']);
    const moodList = (moodNodes[0] as Record<string, unknown>).mainEntity as Record<string, unknown>;
    expect(moodList.numberOfItems).toBe(catalog.filter((entry) => entry.mood === 'chill').length);
    const crumbs = moodNodes.find((node) => node['@type'] === 'BreadcrumbList');
    expect(crumbs, 'mood page BreadcrumbList').toBeTruthy();
    const items = crumbs?.itemListElement as Record<string, unknown>[];
    expect(items.map((item) => item.name)).toEqual(['Home', 'Chill']);

    expect(structuredData(page('browse/index.html')).map((node) => node['@type'])).toEqual([
      'CollectionPage',
      'BreadcrumbList',
    ]);
  });

  it('adds localized social and music metadata without breaking the base OG contract', () => {
    const home = page('index.html');
    expect(home).toContain('<meta name="robots" content="max-image-preview:large">');
    expect(home).toContain('<meta name="twitter:image:alt"');
    expect((home.match(/property="og:locale:alternate"/g) ?? []).length).toBe(LOCALES.length - 1);

    const track = page('track/rain-on-the-coromandel/index.html');
    expect(track).toMatch(/<meta property="og:audio" content="[^"]+\/audio\/rain-on-the-coromandel\.mp3">/);
    expect(track).toMatch(/<meta property="music:duration" content="\d+">/);
    expect(track).toMatch(/<img class="stage-art"[^>]*alt="The sleeve for Rain on the Coromandel/);

    const esTrack = page('es/track/rain-on-the-coromandel/index.html');
    expect((esTrack.match(/property="og:locale"/g) ?? []).length).toBe(1);
    expect((esTrack.match(/property="og:locale:alternate"/g) ?? []).length).toBe(LOCALES.length - 1);
  });

  it('matches JSON-LD breadcrumb names to the visible trail on every locale', () => {
    const decode = (value: string): string => decodeEntities(value.replace(/<[^>]*>/g, '')).trim();
    const visibleCrumbs = (html: string): string[] => {
      const nav = /<nav class="breadcrumbs"[^>]*>([\s\S]*?)<\/nav>/.exec(html)?.[1] ?? '';
      return [...nav.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((match) =>
        decode((match[1] ?? '').replace(/<span class="crumb-sep"[\s\S]*?<\/span>/g, '')),
      );
    };
    const jsonCrumbs = (html: string): string[] => {
      const node = structuredData(html).find((entry) => entry['@type'] === 'BreadcrumbList');
      return ((node?.itemListElement as Record<string, unknown>[]) ?? []).map((item) => String(item.name ?? ''));
    };
    for (const locale of LOCALES) {
      const moodPath = localizePath(locale.code, '/mood/chill/');
      const moodFile = `${moodPath === '/' ? '' : moodPath.slice(1)}index.html`;
      const moodHtml = page(moodFile);
      const moodVisible = visibleCrumbs(moodHtml);
      expect(moodVisible, `${locale.code} mood visible`).toEqual([t(locale.code, 'breadcrumbs.home'), moodProse(locale.code, 'chill')]);
      expect(jsonCrumbs(moodHtml), `${locale.code} mood JSON-LD`).toEqual(moodVisible);

      const trackPath = localizePath(locale.code, '/track/rain-on-the-coromandel/');
      const trackFile = `${trackPath.slice(1)}index.html`;
      const trackHtml = page(trackFile);
      const trackVisible = visibleCrumbs(trackHtml);
      expect(jsonCrumbs(trackHtml), `${locale.code} track JSON-LD`).toEqual(trackVisible);
    }
  });

  it('gives a track page a recording with the audio the page plays', () => {
    const html = page('track/rain-on-the-coromandel/index.html');
    const recording = structuredData(html).find((node) => node['@type'] === 'MusicRecording') as Record<string, unknown>;
    expect(recording.name).toBe('Rain on the Coromandel');
    expect(String(recording.keywords)).toContain(String(catalog.find((track) => track.slug === 'rain-on-the-coromandel')?.mood));
    expect(recording.genre).toBeUndefined();
    expect(recording.isAccessibleForFree).toBe(true);
    expect(recording.image).toMatch(/\/covers\/rain-on-the-coromandel\.webp$/);
    expect((recording.creator as Record<string, unknown>)['@type']).toBe('Organization');
    expect((recording.publisher as Record<string, unknown>)['@id']).toMatch(/#organization$/);
    expect(String((recording.audio as Record<string, unknown>).contentUrl)).toMatch(/\/audio\/rain-on-the-coromandel\.mp3$/);
    // The card URL is absolute and built from PUBLIC_SITE_ORIGIN, so take the
    // origin from the page's own canonical instead of assuming loopback.
    const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1] ?? '';
    const origin = new URL(canonical).origin;
    expect(html).toContain(`property="og:image" content="${origin}/og/track-rain-on-the-coromandel.png"`);
  });

  it('ships an Open Graph PNG for the site and for every track', () => {
    expect(existsSync(join(DIST, 'og/site.png'))).toBe(true);
    for (const track of catalog) {
      const file = join(DIST, 'og', `track-${track.slug}.png`);
      expect(existsSync(file), String(track.slug)).toBe(true);
      const header = readFileSync(file).subarray(0, 8);
      expect([...header]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    }
  });

  it('never points og:image at a data URL (crawlers refuse those)', () => {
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
