import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { MOODS } from '../shared/tracks.ts';
import { localeFromPathname } from '../shared/i18n/locales.ts';
import { t } from '../shared/i18n/format.ts';
import { moodLabel } from '../shared/i18n/moods.ts';
import { internalLinks, resolves, walk } from '../tools/budgets.mjs';
import { normalize } from '../portal/src/scripts/search-core.ts';
import { requireBuiltTree } from './global-setup';

const DIST = 'portal/dist';
const read = (path: string): string => readFileSync(join(DIST, path), 'utf8');

/** The catalog as the build reads it: the file name is the slug. */
const catalog = readdirSync('content/tracks')
  .filter((name) => name.endsWith('.json'))
  .map((name) => JSON.parse(readFileSync(join('content/tracks', name), 'utf8')) as { slug: string; mood: string; kind: string });
const populated = new Set(catalog.map((track) => track.mood));

const moodLinks = (html: string): string[] =>
  internalLinks(
    // Language-switcher links preserve the equivalent path across locales and
    // are not mood navigation (a current-locale option links to this page).
    html.replace(/<details class="lang-switcher">[\s\S]*?<\/details>/g, ''),
  )
    .map((href) => /^\/mood\/([a-z]+)\/$/.exec(href)?.[1] ?? '')
    .filter(Boolean);

describe('mood pages', () => {
  // Every assertion here reads the built tree, so it only means something after
  // `npm run build`. A targeted run without a build fails here, naming the build,
  // instead of printing green skips (tests/global-setup.ts).
  beforeAll(() => requireBuiltTree('tests/pages.test.ts'));

  it('exists for every mood in MOODS, not only the moods with tracks', () => {
    for (const mood of MOODS) {
      expect(existsSync(join(DIST, 'mood', mood, 'index.html')), `/mood/${mood}/`).toBe(true);
    }
  });

  it('gives every mood page a real content path, empty or not', () => {
    for (const mood of MOODS) {
      const html = read(`mood/${mood}/index.html`);
      expect(/<h1\b/.test(html), `/mood/${mood}/ has no heading`).toBe(true);
      const hasSleeves = /class="[^"]*\bsleeve-play\b/.test(html);
      const hasEmptyState = /data-empty-state/.test(html);
      // Exactly one of the two, and never a heading on a blank sheet. The
      // catalog populates all eight moods today, so the "empty" half of this
      // asserts on the built tree only when a mood really is empty; the
      // deterministic coverage is the fixture build below, which empties a mood
      // on purpose (Docs/REVIEW B24).
      expect(hasSleeves !== hasEmptyState, `/mood/${mood}/ must have either cards or an empty state, not both/neither`).toBe(
        true,
      );
      if (populated.has(mood)) {
        expect(hasSleeves, `/mood/${mood}/ has tracks but no cards`).toBe(true);
        continue;
      }
      expect(html, `/mood/${mood}/ is empty but has no empty state`).toContain('No songs in this mood yet.');
      const targets = internalLinks(html);
      expect(targets, `/mood/${mood}/ offers no way home`).toContain('/');
      expect(
        targets.some((href) => href.startsWith('/mood/') && href !== `/mood/${mood}/`),
        `/mood/${mood}/ offers no populated mood to try`,
      ).toBe(true);
    }
  });

  it('links only to moods that have tracks', () => {
    for (const page of ['index.html', ...MOODS.map((mood) => `mood/${mood}/index.html`)]) {
      for (const mood of moodLinks(read(page))) {
        expect(populated.has(mood), `${page} links to /mood/${mood}/ which has no tracks`).toBe(true);
      }
    }
  });
});

describe('links in the built tree', () => {
  beforeAll(() => requireBuiltTree('tests/pages.test.ts'));

  it('has no dead internal link on any page', () => {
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

  it('resolves a directory index, a file and a fragment-only link', () => {
    expect(resolves('.', '/')).toBe(true);
    expect(resolves('.', '/credits/')).toBe(true);
    expect(resolves('.', '/credits')).toBe(true);
    expect(resolves('.', '/notices/third-party-notices.txt')).toBe(true);
    expect(resolves('.', '/mood/sad/')).toBe(true);
    expect(resolves('.', '/no-such-page/')).toBe(false);
  });
});

describe('/search.json', () => {
  beforeAll(() => requireBuiltTree('tests/pages.test.ts'));

  const indexPath = join(DIST, 'search.json');
  const index = existsSync(indexPath) ? (JSON.parse(readFileSync(indexPath, 'utf8')) as { v: number; tracks: Record<string, unknown>[] }) : null;

  it('is built', () => {
    expect(existsSync(indexPath)).toBe(true);
  });

  it('carries only the fields ranking and a result row need', () => {
    const allowed = new Set(['slug', 'title', 'mood', 'tags', 'durationSec', 'aiLabel', 'haystack']);
    expect(index?.v).toBe(1);
    expect(index?.tracks.length).toBe(catalog.length);
    for (const row of index?.tracks ?? []) {
      expect(Object.keys(row).sort()).toEqual([...allowed].sort());
      expect(JSON.stringify(row)).not.toMatch(/audio|cover|\.mp3|data:image/i);
    }
  });

  it('builds the haystack with the same normaliser the browser uses', () => {
    for (const row of index?.tracks ?? []) {
      const expected = normalize([row.title, ...(row.tags as string[]), row.mood].join(' '));
      expect(row.haystack, String(row.slug)).toBe(expected);
    }
  });
});

describe('track pages', () => {
  beforeAll(() => requireBuiltTree('tests/pages.test.ts'));

  it('renders the transport for a walzer track and no embed facade', () => {
    const html = read('track/rain-on-the-coromandel/index.html');
    expect(html).toContain('data-scrub');
    expect(html).toContain('data-play');
    expect(html).not.toContain('data-embed-play');
  });

  it('marks the now-playing section with its own track slug', () => {
    // The mini-player hides itself on this page by comparing these two slugs, so
    // the attribute is the contract, not decoration.
    const html = read('track/rain-on-the-coromandel/index.html');
    expect(html).toMatch(/<section[^>]*data-now-playing[^>]*data-slug="rain-on-the-coromandel"/);
  });
});

describe('copy (DESIGN §3/§8: sentence case, no field syntax)', () => {
  beforeAll(() => requireBuiltTree('tests/pages.test.ts'));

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

  it('renders the track hint as one sentence, with no CMS field names', () => {
    const html = read('track/rain-on-the-coromandel/index.html');
    const hint = html.match(/<p class="hint">([\s\S]*?)<\/p>/)?.[1] ?? '';
    // SPEC §5 requires the language in the short text; ADR-017 and DESIGN §8
    // forbid shipping it as a code, so it is the English name of the language.
    expect(hint.replace(/\s+/g, ' ').trim()).toBe('Instrumental, in English. Tagged lofi, rain and swung.');
    expect(hint).not.toContain('tags:');
    expect(hint).not.toContain('·');
    expect(hint).not.toMatch(/\b[A-Z]{2,}\b/);
  });

  it('renders the ledes in sentence case, without catalog counts on the home page', () => {
    // The home lede avoids a catalog count so the copy does not age as tracks
    // are added. Counts on mood pages still come from the catalog.
    const homeLede =
      'Music sorted by how you feel, not by who made it. Tap a sleeve and it plays on this page. Nothing starts on its own.';
    expect(paragraphs(read('index.html'))).toContain(homeLede);
    expect(paragraphs(read('index.html'))).not.toContain(`${catalog.length} tracks,`);
    expect(paragraphs(read('index.html'))).not.toContain('sorted by how you feel rather than who made them');
    const chill = catalog.filter((track) => track.mood === 'chill').length;
    expect(paragraphs(read('mood/chill/index.html'))).toContain(
      `${chill} tracks. Chill is one of eight moods; pick another any time.`,
    );
  });

  it('gives every track a unique editorial description and shows it on the page', () => {
    const tracks = readdirSync('content/tracks')
      .filter((name) => name.endsWith('.json'))
      .map((name) => JSON.parse(readFileSync(join('content/tracks', name), 'utf8')) as { slug: string; description?: string });
    const notes = tracks.map((track) => track.description ?? '');
    expect(notes.every((note) => note.length >= 60 && note.length <= 240), 'every track description is present and bounded').toBe(
      true,
    );
    expect(new Set(notes).size).toBe(notes.length);
    for (const track of tracks) {
      const html = read(`track/${track.slug}/index.html`);
      expect(html, track.slug).toContain('id="track-about-title"');
      expect(paragraphs(html), track.slug).toContain(track.description);
    }
  });

  it('keeps ALL CAPS out of prose and the middle dot out of paragraphs', () => {
    // Acronyms that are the subject of the sentence are not shouting.
    const acronyms = new Set(['AI', 'SIL', 'MIT', 'SPEC', 'SVG', 'PNG', 'CDN', 'CC0', 'ADR', 'WAV', 'MP3']);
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
  beforeAll(() => requireBuiltTree('tests/pages.test.ts'));

  it('drops the mood where the section heading already says it', () => {
    // Home renders h2 CHILL over cards whose eyebrow was "CHILL / 01", "CHILL / 02":
    // the mood was printed twice and the number was the only new information.
    const home = read('index.html');
    const eyebrows = [...home.matchAll(/<span class="eyebrow">([^<]*)<\/span>/g)].map((m) => m[1]);
    expect(eyebrows.length).toBeGreaterThan(0);
    for (const eyebrow of eyebrows) expect(eyebrow).toMatch(/^[0-9]{2}$/);
    const moodPage = read('mood/chill/index.html');
    for (const [, eyebrow] of moodPage.matchAll(/<span class="eyebrow">([^<]*)<\/span>/g)) expect(eyebrow).toMatch(/^[0-9]{2}$/);
  });

  it('keeps the mood in the mixed-mood Related rail', () => {
    const html = read('track/rain-on-the-coromandel/index.html');
    const eyebrows = [...html.matchAll(/<span class="eyebrow">([^<]*)<\/span>/g)].map((m) => m[1]);
    // The number is the track's position within its own mood, so pinning "02"
    // would make this test about the catalog rather than the component.
    expect(eyebrows.some((eyebrow) => /^[A-Z]+ \/ [0-9]{2}$/.test(eyebrow ?? ''))).toBe(true);
    for (const eyebrow of eyebrows) expect(eyebrow ?? '').toMatch(/^[A-Z]+ \/ [0-9]{2}$/);
  });
});

describe('404 page', () => {
  beforeAll(() => requireBuiltTree('tests/pages.test.ts'));

  it('is built with the app shell and one way back', () => {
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
  beforeAll(() => requireBuiltTree('tests/pages.test.ts'));

  // The gate in tools/budgets.mjs accepts `/credits` because it also looks for
  // `credits/index.html`. A plain static host does not: it answers 404 for a
  // directory without its trailing slash. Every link the build emits for a page
  // must therefore carry the slash (assets and files with an extension are fine).
  it('carry a trailing slash or a file extension', () => {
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
  beforeAll(() => requireBuiltTree('tests/pages.test.ts'));

  // The art is the page's heaviest asset once illustrated covers land, so which
  // images load eagerly is a performance decision, not a detail. `index < 4` used
  // to decide it per rail, and the home page has one rail per mood: 32 of 35
  // sleeves were eager. Inline SVG hid it; 800px WebP art would not (SPEC §4).
  it('keeps the home page to a couple of eager sleeves', () => {
    const html = read('index.html');
    const eager = html.match(/loading="eager"/g)?.length ?? 0;
    const lazy = html.match(/loading="lazy"/g)?.length ?? 0;
    expect(eager).toBeLessThanOrEqual(3);
    expect(lazy).toBeGreaterThan(20);
    // One image competes with the LCP element; more than one would just queue.
    expect(html.match(/fetchpriority="high"/g)?.length ?? 0).toBe(1);
  });

  it('gives every sleeve art an intrinsic size and a decoding hint', () => {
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

  it('serves the illustrated file when the build sees one on disk', () => {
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

  it('serves the generated sleeve while no illustrated art exists', () => {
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

// ---------------------------------------------------------------------------
// A build from source, with one mood emptied on purpose.
//
// The empty-mood state could not be covered from portal/dist: the catalog
// populates all eight moods, so no built page contains it, and the two tests
// that looked for it skipped or returned early (Docs/REVIEW B24). This suite
// copies the build inputs into a throwaway directory, deletes one mood's tracks,
// builds, and reads the emitted HTML - so deleting the empty-state markup from
// portal/src/pages/mood/[slug].astro fails here, in plain `npm test`, with no
// stale dist and no Playwright.
//
// The fixture lives *inside* node_modules and nowhere else, because Astro
// resolves itself, its own components and the project's dependencies through an
// ancestor node_modules. A copy in /tmp needs a 730 MB node_modules clone, and a
// symlink to this repository's copy is what broke the first attempt (astro could
// not load its own ClientRouter.astro through it). Under node_modules the
// fixture sees the real dependency tree and the whole build takes about five
// seconds, which is why this is a vitest test and not a skipped one.
// ---------------------------------------------------------------------------
/** The mood this suite empties. Any mood works; `sleep` keeps the fixture's log readable. */
const EMPTY_MOOD: (typeof MOODS)[number] = 'sleep';
const FIXTURE_ROOT_ENTRIES = ['content', 'shared', 'tools', 'package.json', 'tsconfig.json'];
const FIXTURE_PORTAL_ENTRIES = ['src', 'astro.config.mjs'];
const FIXTURE_PUBLIC_ENTRIES = ['covers', 'fonts', 'icons', 'notices', 'scripts', 'favicon.svg', 'manifest.webmanifest', 'sw.js'];

function buildEmptyMoodFixture(): string {
  const repo = process.cwd();
  const dir = join(repo, 'node_modules', '.cache', `pm-mood-fixture-${process.pid}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(dir, 'portal', 'public'), { recursive: true });
  for (const entry of FIXTURE_ROOT_ENTRIES) cpSync(join(repo, entry), join(dir, entry), { recursive: true });
  for (const entry of FIXTURE_PORTAL_ENTRIES) cpSync(join(repo, 'portal', entry), join(dir, 'portal', entry), { recursive: true });
  for (const entry of FIXTURE_PUBLIC_ENTRIES) {
    cpSync(join(repo, 'portal', 'public', entry), join(dir, 'portal', 'public', entry), { recursive: true });
  }

  // Empty one mood, and give two tracks languages the catalog does not carry:
  // the hint's English-name map and its raw-tag fallback both need a case that
  // the real 35 tracks (all `en`) can never provide.
  const tracks = join(dir, 'content', 'tracks');
  for (const name of readdirSync(tracks)) {
    const file = join(tracks, name);
    const track = JSON.parse(readFileSync(file, 'utf8')) as { mood: string; language: string };
    if (track.mood === EMPTY_MOOD) {
      rmSync(file);
      continue;
    }
    if (name === 'rain-on-the-coromandel.json') track.language = 'ur';
    if (name === 'two-cups-one-window.json') track.language = 'zz';
    writeFileSync(file, `${JSON.stringify(track, null, 2)}\n`);
  }

  execFileSync(process.execPath, [join(repo, 'node_modules', 'astro', 'astro.js'), 'build', '--root', 'portal'], {
    cwd: dir,
    stdio: 'pipe',
    env: {
      ...process.env,
      PUBLIC_AD_SLOT: 'placeholder',
      PUBLIC_SITE_ORIGIN: 'http://127.0.0.1:4321',
      PUBLIC_AUDIO_ORIGIN: 'http://127.0.0.1:4321/audio',
    },
  });
  return dir;
}

let fixtureDir: string | null = null;
/** Built once per run: the copy and the build cost about seven seconds together. */
const fixture = (): string => (fixtureDir ??= buildEmptyMoodFixture());
const fixtureFile = (path: string): string => join(fixture(), 'portal', 'dist', path);
const fixtureRead = (path: string): string => readFileSync(fixtureFile(path), 'utf8');
const fixturePages = (): string[] => walk(join(fixture(), 'portal', 'dist'), ['.html']);

afterAll(() => {
  if (fixtureDir) rmSync(fixtureDir, { recursive: true, force: true });
});

describe('a built page for a mood with no tracks (fixture build)', () => {
  it('renders the empty state with two ways out, and cards in a mood that has tracks', { timeout: 240_000 }, () => {
    const empty = fixtureRead(`mood/${EMPTY_MOOD}/index.html`);
    // The block the pages used to lose without a red test: deleting it leaves a
    // heading over nothing, which is exactly what this asserts against.
    expect(empty.match(/data-empty-state/g)?.length ?? 0, `mood/${EMPTY_MOOD}/ has no empty state`).toBe(1);
    expect(empty).toContain('No songs in this mood yet.');
    expect(empty).not.toMatch(/class="[^"]*\bsleeve-play\b/);

    // Two ways out: home, and a mood that actually has songs.
    const actions = empty.match(/<p class="empty-actions">([\s\S]*?)<\/p>/)?.[1] ?? '';
    const hrefs = [...actions.matchAll(/href="([^"]+)"/g)].map((match) => match[1] ?? '');
    expect(hrefs).toContain('/');
    expect(hrefs.some((href) => /^\/mood\/[a-z]+\/$/.test(href) && href !== `/mood/${EMPTY_MOOD}/`)).toBe(true);
    // And the chips link only to moods that have tracks, so the page cannot send
    // the reader from one empty page to another.
    expect(moodLinks(empty).length).toBeGreaterThan(0);
    for (const mood of moodLinks(empty)) expect(mood).not.toBe(EMPTY_MOOD);

    // The other branch, from the same build: a populated mood renders its cards
    // and no empty state, so the two are alternatives rather than both or neither.
    const occupied = fixtureRead('mood/chill/index.html');
    expect(occupied).not.toContain('data-empty-state');
    expect(occupied).toMatch(/class="[^"]*\bsleeve-play\b/);
  });

  it('prints the language as an English name and falls back to the tag', { timeout: 240_000 }, () => {
    const mapped = fixtureRead('track/rain-on-the-coromandel/index.html').match(/<p class="hint">([\s\S]*?)<\/p>/)?.[1] ?? '';
    expect(mapped.replace(/\s+/g, ' ').trim()).toBe('Instrumental, in Urdu. Tagged lofi, rain and swung.');
    // SPEC §5 wants the language; ADR-017 forbids "UR" or "EN", so an unmapped
    // tag is printed as the tag, not shouted.
    const raw = fixtureRead('track/two-cups-one-window/index.html').match(/<p class="hint">([\s\S]*?)<\/p>/)?.[1] ?? '';
    expect(raw.replace(/\s+/g, ' ').trim()).toMatch(/^Instrumental, in zz\./);
    expect(raw).not.toMatch(/\b[A-Z]{2,}\b/);
  });

  it('renders no local-title line anywhere', { timeout: 240_000 }, () => {
    // ADR-017: `titleLocal` stays in the schema but must not be rendered, and the
    // class it used to render into is gone with it.
    for (const page of fixturePages()) {
      expect(readFileSync(page, 'utf8'), page).not.toContain('track-title-local');
    }
  });

  it('carries one reserved ad slot on every page and asks nothing of the network', { timeout: 240_000 }, () => {
    // SPEC §10: one banner slot per page, height reserved. The trust pages and
    // the 404 had none, so the promise was only true of three page kinds.
    const fixtureDist = join(fixture(), 'portal', 'dist');
    for (const page of fixturePages()) {
      const html = readFileSync(page, 'utf8');
      const slots = html.match(/data-ad-slot/g)?.length ?? 0;
      expect(slots, `${page} carries ${slots} ad slots`).toBe(1);
      const rel = page.slice(fixtureDist.length + 1).split('\\').join('/');
      const pathname = `/${rel.replace(/index\.html$/, '')}`;
      const localized = localeFromPathname(pathname);
      // The slot carries the local coffee button, not advertising placeholder text.
      expect(html, `${page} coffee link`).toContain('href="https://www.buymeacoffee.com/piezosphere"');
      expect(html, `${page} coffee image`).toContain('src="/buy-me-a-coffee.png"');
      expect(html, `${page} coffee alt`).toContain(`alt="${t(localized, 'ad.support')}"`);
      expect(html, `${page} old placeholder`).not.toContain('Reserved space for advertising');
      // A placeholder, not an ad: no third-party frame may be in the markup.
      expect(html).not.toMatch(/<iframe\b/);
    }
    const privacy = fixtureRead('privacy/index.html');
    expect(privacy).toContain('makes no network request');
    expect(privacy).not.toContain('stays empty and off');
  });

  it('answers noindex on the 404 and claims no canonical URL', { timeout: 240_000 }, () => {
    // B23: the page served for a missing path must not advertise a canonical URL
    // or slip into the index, and it must stay the only page without one.
    const notFound = fixtureRead('404.html');
    expect(notFound).toContain('<meta name="robots" content="noindex">');
    expect(notFound).not.toMatch(/<link[^>]*rel="canonical"/);
    expect(notFound).not.toContain('property="og:url"');
    for (const page of fixturePages()) {
      if (page.endsWith('/404.html')) continue;
      expect((readFileSync(page, 'utf8').match(/<link[^>]*rel="canonical"/g) ?? []).length, page).toBe(1);
    }
  });

  it('credits the illustrated sleeves and the generated fallback', { timeout: 240_000 }, () => {
    const credits = fixtureRead('credits/index.html');
    const prose = [...credits.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)]
      .map((match) => (match[1] ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim())
      .join('\n');
    // The claim that was false for 35 shipped covers. Keep the copy generic
    // about formats while still counting both kinds of sleeve truthfully.
    expect(prose).not.toMatch(/no image files/i);
    expect(prose).toContain('generated cover');
    // The count is computed by the page from the files on disk, so it cannot rot
    // the way a typed-in number would.
    const covers = join(fixture(), 'portal', 'public', 'covers');
    const illustrated = readdirSync(join(fixture(), 'content', 'tracks')).filter((name) =>
      existsSync(join(covers, `${name.replace(/\.json$/, '')}.webp`)),
    ).length;
    expect(prose, `credits must count the ${illustrated} illustrated sleeves`).toContain(`${illustrated} of them appear on the site`);
    // And no other page repeats the false claim.
    for (const page of fixturePages()) expect(readFileSync(page, 'utf8'), page).not.toMatch(/no image files/i);
  });

  it('renders /browse/ empty moods as non-links with a zero count', { timeout: 240_000 }, () => {
    for (const path of ['browse/index.html', 'es/browse/index.html']) {
      const html = fixtureRead(path);
      const label = path === 'browse/index.html' ? moodLabel('en', EMPTY_MOOD) : moodLabel('es', EMPTY_MOOD);
      expect(html, `${path} must not link the empty ${EMPTY_MOOD} mood`).not.toContain(`href="/mood/${EMPTY_MOOD}/"`);
      if (path !== 'browse/index.html') expect(html).not.toContain(`href="/es/mood/${EMPTY_MOOD}/"`);
      expect(html, `${path} lists the empty mood`).toContain(`mood-directory-empty tint-${EMPTY_MOOD}`);
      expect(html, `${path} names the empty mood`).toContain(label);
      expect(html, `${path} zero count`).toMatch(new RegExp(`mood-directory-empty[\\s\\S]*?0 (?:track|pista|tracks|pistas)`));
    }
  });

  it('ships the design hard rules in the built stylesheet', { timeout: 240_000 }, () => {
    // The rules DESIGN §4/§6 state, checked against what a browser actually
    // receives rather than against the source file: a rule that the bundler drops
    // or a later duplicate overrides is not shipped.
    const dir = join(fixture(), 'portal', 'dist', '_astro');
    const css = readdirSync(dir)
      .filter((name) => name.endsWith('.css'))
      .map((name) => readFileSync(join(dir, name), 'utf8'))
      .join('\n');
    const rule = (selector: string): string[] =>
      [...css.matchAll(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\{([^}]*)\\}`, 'g'))].map((match) => match[1] ?? '');

    expect(css).not.toMatch(/box-shadow/);
    expect(css).not.toMatch(/gradient\(/);
    expect(css).not.toMatch(/(^|[;{ ])filter:/);

    // B16: the empty-state box is a UI boundary, so it is --border, not the
    // 1.44:1 hairline DESIGN §2 reserves for dividers.
    const emptyState = rule('.empty-state').join('');
    expect(emptyState).toContain('border:var(--border)');
    expect(emptyState).not.toContain('hairline');

    // B17: a card straightens and lifts; DESIGN §4 says never animated.
    for (const block of rule('.sleeve-card')) expect(block).not.toContain('transition');

    // B15: the header pill stops at 720px (DESIGN §6).
    expect(css).toContain('max-width:720px');

    // Ad slot: fixed height, so filling it cannot shift the page.
    const adSlot = rule('.ad-slot').join('');
    expect(adSlot).toContain('height:100px');
    expect(adSlot).not.toContain('min-height');

    // The 3px white sleeve edge is one token, used by all three places that draw it.
    expect(css.match(/solid #fff/g)?.length ?? 0).toBe(1);
    expect(css.match(/border:var\(--sleeve-edge\)/g)?.length ?? 0).toBe(3);

    // B29: hidden embed Play button must actually hide after mounting.
    expect(rule('.pill-btn[hidden]').join('')).toContain('display:none');

    // DESIGN §4/§10: no ink outline on card bodies (hero plate, mood directory);
    // dark mood directory keeps a mood-disc edge instead.
    expect(rule('.hero-play').join('')).not.toContain('border:var(--border)');
    expect(rule('.mood-directory-item').join('')).not.toContain('border:var(--border)');
    expect(css).toMatch(/\[data-theme=["']?dark["']?\] \.mood-directory-item\{[^}]*var\(--mood-disc/);

    // RTL timeline and mirrored glyphs ship.
    expect(css).toContain('[dir=rtl] .scrubber-row');
    expect(css).toContain('.mini-progress');
    expect(css).toMatch(/\[dir=rtl\] \.flip-rtl/);
    // Buttons stay 44px and non-Latin headings reset negative tracking.
    expect(css).toContain('flex:0 0 44px');
    expect(css).toMatch(/\[lang\]:not\(\[lang=en\]\) \.display/);
  });
});
