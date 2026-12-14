// Which art a page should show for a track: illustrated art when it exists, the
// generated sleeve otherwise.
//
// The generated sleeve (shared/cover.ts) is a pure function of the slug, so it can
// never be missing and never needs a file. Illustrated art is a real asset the
// owner generates outside this repository and drops into portal/public/covers/,
// one track at a time - which means the build has to answer "is there a file?"
// for every track on every page. That question is a filesystem fact, asked once
// per build: the answer is cached, so 35 tracks x 4 page types cost 35 stats.
//
// Server-side only (node:fs). Astro components run in Node at build time and this
// module is never imported by a client script, so nothing here reaches the
// browser; `tools/covers.mjs` is the gate that keeps the files honest.
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { coverDataUrl } from './cover.ts';
import type { Mood } from './tracks.ts';

/** Astro serves portal/public/ at the site root, so the URL is /covers/<slug>.webp. */
export const COVER_URL_PREFIX = '/covers/';

/**
 * The repository root, found by walking up from the working directory.
 *
 * `import.meta.url` is NOT usable here: Vite rewrites it to the *output* location
 * for modules the .astro pages import, so this resolved to
 * portal/dist/portal/public/covers during a build and every track silently fell
 * back to the generated sleeve - a wrong answer that looks exactly like "no art
 * has been dropped in yet". The walk is a handful of stats, cached, and it also
 * covers running from inside portal/.
 */
const ROOT_MARKERS = ['content/tracks', 'portal/src'];

export function repoRoot(from: string = process.cwd()): string {
  let dir = from;
  for (let depth = 0; depth < 6; depth++) {
    if (ROOT_MARKERS.every((marker) => existsSync(join(dir, marker)))) return dir;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return from;
}

/** Absolute path of the cover directory; overridable so a test can point it at /tmp. */
export function coverDir(root: string = repoRoot()): string {
  return join(root, 'portal', 'public', 'covers');
}

const cache = new Map<string, string>();

/**
 * The `src` for a track's cover: `/covers/<slug>.webp` when that file is on disk,
 * else the generated SVG data URL. `dir` exists only for the unit tests.
 */
export function coverUrl(slug: string, mood: Mood, dir: string = coverDir()): string {
  const key = `${dir}\u0000${slug}`;
  const cached = cache.get(key);
  if (cached !== undefined) return cached;
  const url = existsSync(join(dir, `${slug}.webp`)) ? `${COVER_URL_PREFIX}${slug}.webp` : coverDataUrl(slug, mood);
  cache.set(key, url);
  return url;
}

/** Test hook: forget the memoised answers (the file set changes between cases). */
export function clearCoverCache(): void {
  cache.clear();
}
