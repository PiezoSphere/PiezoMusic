import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { MOODS } from '../shared/tracks.ts';
import { internalLinks, resolves, walk } from '../tools/budgets.mjs';
import { normalize } from '../portal/src/scripts/search-core.ts';

const DIST = 'portal/dist';
const built = existsSync(join(DIST, 'index.html'));
const read = (path: string): string => readFileSync(join(DIST, path), 'utf8');

/** The catalog as the build reads it: the file name is the slug. */
const catalog = readdirSync('content/tracks')
  .filter((name) => name.endsWith('.json'))
  .map((name) => JSON.parse(readFileSync(join('content/tracks', name), 'utf8')) as { slug: string; mood: string; kind: string });
const populated = new Set(catalog.map((track) => track.mood));

const moodLinks = (html: string): string[] =>
  internalLinks(html)
    .map((href) => /^\/mood\/([a-z]+)\/$/.exec(href)?.[1] ?? '')
    .filter(Boolean);

describe('mood pages', () => {
  // Every assertion here reads the built tree, so it only means something after
  // `npm run build`. `npm run check:budgets` runs the same dead-link walk in CI
  // after the build, so a skipped run here is not an unguarded gap.
  it.skipIf(!built)('exists for every mood in MOODS, not only the moods with tracks', () => {
    for (const mood of MOODS) {
      expect(existsSync(join(DIST, 'mood', mood, 'index.html')), `/mood/${mood}/`).toBe(true);
    }
  });

  it.skipIf(!built)('gives every mood page a real content path, empty or not', () => {
    for (const mood of MOODS) {
      const html = read(`mood/${mood}/index.html`);
      expect(/<h1\b/.test(html), `/mood/${mood}/ has no heading`).toBe(true);
      const hasSleeves = /class="[^"]*\bsleeve-play\b/.test(html);
      const hasEmptyState = /data-empty-state/.test(html);
      expect(hasSleeves || hasEmptyState, `/mood/${mood}/ is a bare page`).toBe(true);
      // A mood with tracks must show them; a mood without must say so and offer
      // a way out, never a heading on a blank sheet.
      if (populated.has(mood)) expect(hasSleeves, `/mood/${mood}/ has tracks but no cards`).toBe(true);
      else expect(hasEmptyState, `/mood/${mood}/ is empty but has no empty state`).toBe(true);
    }
  });

  it.skipIf(!built)('links only to moods that have tracks', () => {
    for (const page of ['index.html', ...MOODS.map((mood) => `mood/${mood}/index.html`)]) {
      for (const mood of moodLinks(read(page))) {
        expect(populated.has(mood), `${page} links to /mood/${mood}/ which has no tracks`).toBe(true);
      }
    }
  });

  it.skipIf(!built)('offers a way out of an empty mood, whenever one exists', () => {
    // The catalog aims to populate every mood, so the empty state is tested
    // conditionally: if a mood ever empties (or a ninth mood is added before its
    // first track), it must still explain itself and offer two ways out.
    const empty = MOODS.filter((mood) => !populated.has(mood));
    if (empty.length === 0) {
      for (const mood of MOODS) {
        expect(read(`mood/${mood}/index.html`), `/mood/${mood}/ is populated by the catalog`).toMatch(/class="[^"]*\bsleeve-play\b/);
      }
      return;
    }
    for (const mood of empty) {
      const html = read(`mood/${mood}/index.html`);
      expect(html, `/mood/${mood}/`).toContain('No songs in this mood yet.');
      const targets = internalLinks(html);
      expect(targets).toContain('/');
      expect(targets.some((href) => href.startsWith('/mood/') && href !== `/mood/${mood}/`)).toBe(true);
    }
  });
});

describe('links in the built tree', () => {
  it.skipIf(!built)('has no dead internal link on any page', () => {
    const pages = walk(DIST, ['.html']);
    expect(pages.length).toBeGreaterThan(0);
    const dead: string[] = [];
    for (const page of pages) {
      for (const href of internalLinks(readFileSync(page, 'utf8'))) {
        if (!resolves('.', href)) dead.push(`${page.replace(`${DIST}/`, '')} -> ${href}`);
      }
    }
    expect(dead).toEqual([]);
  });

  it.skipIf(!built)('resolves a directory index, a file and a fragment-only link', () => {
    expect(resolves('.', '/')).toBe(true);
    expect(resolves('.', '/credits/')).toBe(true);
    expect(resolves('.', '/credits')).toBe(true);
    expect(resolves('.', '/notices/walzer-THIRD_PARTY_NOTICES.txt')).toBe(true);
    expect(resolves('.', '/mood/sad/')).toBe(true);
    expect(resolves('.', '/no-such-page/')).toBe(false);
  });
});

describe('/search.json', () => {
  const indexPath = join(DIST, 'search.json');
  const index = existsSync(indexPath) ? (JSON.parse(readFileSync(indexPath, 'utf8')) as { v: number; tracks: Record<string, unknown>[] }) : null;

  it('is built', () => {
    expect(existsSync(indexPath)).toBe(true);
  });

  it.skipIf(!index)('carries only the fields ranking and a result row need', () => {
    const allowed = new Set(['slug', 'title', 'mood', 'tags', 'durationSec', 'aiLabel', 'haystack']);
    expect(index?.v).toBe(1);
    expect(index?.tracks.length).toBe(catalog.length);
    for (const row of index?.tracks ?? []) {
      expect(Object.keys(row).sort()).toEqual([...allowed].sort());
      expect(JSON.stringify(row)).not.toMatch(/audio|cover|\.mp3|data:image/i);
    }
  });

  it.skipIf(!index)('builds the haystack with the same normaliser the browser uses', () => {
    for (const row of index?.tracks ?? []) {
      const expected = normalize([row.title, ...(row.tags as string[]), row.mood].join(' '));
      expect(row.haystack, String(row.slug)).toBe(expected);
    }
  });
});

describe('track pages', () => {
  it.skipIf(!built)('renders the transport for a walzer track and no embed facade', () => {
    const html = read('track/rain-on-the-coromandel/index.html');
    expect(html).toContain('data-scrub');
    expect(html).toContain('data-play');
    expect(html).not.toContain('data-embed-play');
  });

  it.skipIf(!built)('marks the now-playing section with its own track slug', () => {
    // The mini-player hides itself on this page by comparing these two slugs, so
    // the attribute is the contract, not decoration.
    const html = read('track/rain-on-the-coromandel/index.html');
    expect(html).toMatch(/<section[^>]*data-now-playing[^>]*data-slug="rain-on-the-coromandel"/);
  });
});

describe('copy (DESIGN §3/§8: sentence case, no field syntax)', () => {
  /** Every <p>'s visible text on a built page, tags stripped. */
  const paragraphs = (html: string): string[] =>
    [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map((m) =>
      (m[1] as string)
        .replace(/<[^>]*>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')
        .trim(),
    );

  it.skipIf(!built)('renders the track hint as one sentence, with no CMS field names', () => {
    const html = read('track/rain-on-the-coromandel/index.html');
    const hint = html.match(/<p class="hint">([\s\S]*?)<\/p>/)?.[1] ?? '';
    expect(hint.replace(/\s+/g, ' ').trim()).toBe('Instrumental. Tagged lofi, rain and swung.');
    expect(hint).not.toContain('tags:');
    expect(hint).not.toContain('·');
    expect(hint).not.toMatch(/\b[A-Z]{2,}\b/);
  });

  it.skipIf(!built)('renders the ledes in sentence case, with counts from the catalog', () => {
    // Counts are read from content/tracks/ so growing the catalog never reddens
    // this test for the wrong reason.
    const counted = (n: number): string =>
      `${n} ${n === 1 ? 'track' : 'tracks'}, sorted by how you feel rather than who made them. Tap a sleeve and it plays on this page. Nothing starts on its own.`;
    expect(paragraphs(read('index.html'))).toContain(counted(catalog.length));
    const chill = catalog.filter((track) => track.mood === 'chill').length;
    expect(paragraphs(read('mood/chill/index.html'))).toContain(
      `${chill} tracks. Chill is one of eight moods; pick another any time.`,
    );
  });

  it.skipIf(!built)('keeps ALL CAPS out of prose and the middle dot out of paragraphs', () => {
    // Acronyms that are the subject of the sentence are not shouting.
    const acronyms = new Set(['AI', 'SIL', 'MIT', 'SPEC', 'SVG', 'CDN', 'CC0', 'ADR', 'WAV', 'MP3']);
    const problems: string[] = [];
    for (const page of walk(DIST, ['.html'])) {
      for (const text of paragraphs(readFileSync(page, 'utf8'))) {
        if (text.includes('·')) problems.push(`${page}: middle dot in "${text.slice(0, 60)}"`);
        if (/\btags:/.test(text)) problems.push(`${page}: field syntax in "${text.slice(0, 60)}"`);
        for (const word of text.match(/\b[A-Z]{2,}\b/g) ?? []) {
          if (!acronyms.has(word)) problems.push(`${page}: ${word} in "${text.slice(0, 60)}"`);
        }
      }
    }
    expect(problems).toEqual([]);
  });
});

describe('card eyebrows (DESIGN §5)', () => {
  it.skipIf(!built)('drops the mood where the section heading already says it', () => {
    // Home renders h2 CHILL over cards whose eyebrow was "CHILL / 01", "CHILL / 02":
    // the mood was printed twice and the number was the only new information.
    const home = read('index.html');
    const eyebrows = [...home.matchAll(/<span class="eyebrow">([^<]*)<\/span>/g)].map((m) => m[1]);
    expect(eyebrows.length).toBeGreaterThan(0);
    for (const eyebrow of eyebrows) expect(eyebrow).toMatch(/^[0-9]{2}$/);
    const moodPage = read('mood/chill/index.html');
    for (const [, eyebrow] of moodPage.matchAll(/<span class="eyebrow">([^<]*)<\/span>/g)) expect(eyebrow).toMatch(/^[0-9]{2}$/);
  });

  it.skipIf(!built)('keeps the mood in the mixed-mood Related rail', () => {
    const html = read('track/rain-on-the-coromandel/index.html');
    const eyebrows = [...html.matchAll(/<span class="eyebrow">([^<]*)<\/span>/g)].map((m) => m[1]);
    // The number is the track's position within its own mood, so pinning "02"
    // would make this test about the catalog rather than the component.
    expect(eyebrows.some((eyebrow) => /^[A-Z]+ \/ [0-9]{2}$/.test(eyebrow ?? ''))).toBe(true);
    for (const eyebrow of eyebrows) expect(eyebrow ?? '').toMatch(/^[A-Z]+ \/ [0-9]{2}$/);
  });
});

describe('404 page', () => {
  it.skipIf(!built)('is built with the app shell and one way back', () => {
    const html = read('404.html');
    expect(html).toContain("That page isn't here.");
    expect(html).toContain('class="site-header');
    expect(html).toContain('class="site-footer');
    expect(html).toContain('data-mini');
    expect(html).toContain('skip-link');
    expect(html).toContain('empty-state');
    expect(internalLinks(html)).toContain('/');
  });
});

describe('internal page links', () => {
  // The gate in tools/budgets.mjs accepts `/credits` because it also looks for
  // `credits/index.html`. A plain static host does not: it answers 404 for a
  // directory without its trailing slash. Every link the build emits for a page
  // must therefore carry the slash (assets and files with an extension are fine).
  it.skipIf(!built)('carry a trailing slash or a file extension', () => {
    const bad: string[] = [];
    for (const page of walk(DIST, ['.html'])) {
      for (const href of internalLinks(readFileSync(page, 'utf8'))) {
        if (href.endsWith('/')) continue;
        if (/\.[a-z0-9]{2,5}$/i.test(href)) continue;
        bad.push(`${page.replace(`${DIST}/`, '')} -> ${href}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

describe('cover loading', () => {
  // The art is the page's heaviest asset once illustrated covers land, so which
  // images load eagerly is a performance decision, not a detail. `index < 4` used
  // to decide it per rail, and the home page has one rail per mood: 32 of 35
  // sleeves were eager. Inline SVG hid it; 800px WebP art would not (SPEC §4).
  it.skipIf(!built)('keeps the home page to a couple of eager sleeves', () => {
    const html = read('index.html');
    const eager = html.match(/loading="eager"/g)?.length ?? 0;
    const lazy = html.match(/loading="lazy"/g)?.length ?? 0;
    expect(eager).toBeLessThanOrEqual(3);
    expect(lazy).toBeGreaterThan(20);
    // One image competes with the LCP element; more than one would just queue.
    expect(html.match(/fetchpriority="high"/g)?.length ?? 0).toBe(1);
  });

  it.skipIf(!built)('gives every sleeve art an intrinsic size and a decoding hint', () => {
    const html = read('index.html');
    const arts = [...html.matchAll(/<img class="sleeve-art"[^>]*>/g)].map((match) => match[0]);
    expect(arts.length).toBeGreaterThan(0);
    for (const tag of arts) {
      expect(tag, tag.slice(0, 80)).toMatch(/width="400"/);
      expect(tag, tag.slice(0, 80)).toMatch(/height="400"/);
      expect(tag, tag.slice(0, 80)).toMatch(/decoding="async"/);
      expect(tag, tag.slice(0, 80)).toMatch(/loading="(eager|lazy)"/);
    }
  });

  it.skipIf(!built)('serves the illustrated file when the build sees one on disk', () => {
    // This is the assertion that would have caught Vite rewriting `import.meta.url`
    // inside the .astro pages: the resolver then pointed at portal/dist/... and
    // every track silently kept the generated sleeve while the art sat unused in
    // the repository. A warning-free fallback is the bug, so it gets a test.
    const dir = 'portal/public/covers';
    const covers = existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith('.webp')) : [];
    const home = read('index.html');
    for (const name of covers) {
      const slug = name.replace(/\.webp$/, '');
      expect(home, `covers/${name} exists, so /track/${slug}/ must use it`).toContain(`/covers/${name}`);
    }
  });

  it.skipIf(!built)('serves the generated sleeve while no illustrated art exists', () => {
    const dir = 'portal/public/covers';
    const illustrated = existsSync(dir) && readdirSync(dir).some((name) => name.endsWith('.webp'));
    const arts = [...read('index.html').matchAll(/<img class="sleeve-art" src="([^"]+)"/g)].flatMap((match) => match[1] ?? []);
    expect(arts.length).toBeGreaterThan(0);
    // Every sleeve resolves to one of the two sources, never to a 404.
    for (const src of arts) {
      if (illustrated) expect(src).toMatch(/^(data:image\/svg\+xml|\/covers\/[a-z0-9-]+\.webp)/);
      else expect(src.startsWith('data:image/svg+xml')).toBe(true);
    }
  });
});
