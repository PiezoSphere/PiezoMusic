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

  it.skipIf(!built)('offers a way out of an empty mood', () => {
    const html = read('mood/sad/index.html');
    expect(html).toContain('No songs in this mood yet.');
    const targets = internalLinks(html);
    expect(targets).toContain('/');
    expect(targets.some((href) => href.startsWith('/mood/') && href !== '/mood/sad/')).toBe(true);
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
});
