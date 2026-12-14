// Shared fixtures for the browser suite: where the site is, what the catalog
// says, and the audio stand-ins the player tests need.
//
// The browser specs assert behaviour the project has already got wrong once
// (rails that linked an empty mood, a search index fetched on load, a disc that
// spun while paused, a mood link that 404'd), so they need a real built tree and
// real audio — not a unit-test double.
//
// Audio: the mp3s themselves belong to the music lane (`audio-out/`, published
// to R2) and are absent from a portal checkout, which used to make "does the
// player actually play" unverifiable. `tools/serve.mjs` serves `portal/dist`, so
// a deterministic 128 kbps stand-in of exactly the catalog duration is written
// into the gitignored build tree. Same codec, same bitrate, same length, silent
// content: the player decodes, seeks and persists exactly as it would on the
// real file, and no binary lands in git.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** The preview port for the browser suite. Deliberately NOT the dev port 4321:
 *  `reuseExistingServer` would otherwise attach to a running `astro dev` (or
 *  another checkout's server) and the suite would silently measure the wrong
 *  tree — dev markup, dev URLs, no built assets. Nothing else in this repo uses
 *  this port, so a server answering here is the one tools/serve.mjs started. */
export const PORT = 4381;
/** Loopback literal, not `localhost`: the server binds 127.0.0.1, and a browser
 *  that resolves localhost to ::1 first would race an address fallback. */
export const BASE_URL = `http://127.0.0.1:${PORT}`;
export const AUDIO_ORIGIN = `${BASE_URL}/audio`;
export const DIST = 'portal/dist';
export const TRACKS = 'content/tracks';

export interface CatalogTrack {
  slug: string;
  title: string;
  mood: string;
  durationSec: number;
  kind: string;
}

/** The catalog as the build reads it: the file name is the slug (SPEC §6). */
export function catalog(): CatalogTrack[] {
  return readdirSync(TRACKS)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => {
      const entry = JSON.parse(readFileSync(join(TRACKS, name), 'utf8')) as Partial<CatalogTrack>;
      return {
        slug: entry.slug ?? name.replace(/\.json$/, ''),
        title: entry.title ?? '',
        mood: entry.mood ?? '',
        durationSec: Number(entry.durationSec ?? 0),
        kind: entry.kind ?? '',
      };
    });
}

/** Moods that have at least one track: the only ones navigation may link to. */
export function populatedMoods(): Set<string> {
  return new Set(catalog().map((track) => track.mood).filter(Boolean));
}

/** The one track the specs use as "a track page": deterministic, single mood. */
export const PLAYER_TRACK = 'rain-on-the-coromandel';

function buildWithLoopbackOrigins(): void {
  // Both origins point at the preview server so a canonical URL, an og:url and
  // an <audio src> are all same-origin with the page under test. Building with
  // the production origins would send the player to R2 and the test would be
  // measuring the network instead of this repository.
  execFileSync('npm', ['run', 'build'], {
    stdio: 'inherit',
    env: { ...process.env, PUBLIC_SITE_ORIGIN: BASE_URL, PUBLIC_AUDIO_ORIGIN: AUDIO_ORIGIN },
  });
}

/** True when the tree on disk is a build of *this* checkout for the preview origin. */
function distUsable(): boolean {
  const home = join(DIST, 'index.html');
  if (!existsSync(home)) return false;
  return readFileSync(home, 'utf8').includes(AUDIO_ORIGIN);
}

/**
 * Guarantees a servable tree before the web server starts: build when
 * `portal/dist` is missing, and rebuild when the existing tree was built for
 * another audio origin (a production build would make every player test fetch
 * from the real bucket).
 */
export function ensureDist(): void {
  if (distUsable()) return;
  console.log(`e2e: ${DIST} is missing or was built for another audio origin — running npm run build`);
  buildWithLoopbackOrigins();
}

const FFMPEG = process.env.FFMPEG_PATH ?? 'ffmpeg';

function ffmpegAvailable(): boolean {
  try {
    execFileSync(FFMPEG, ['-version'], { stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

/**
 * Writes `portal/dist/audio/<slug>.mp3` for every playable track when the build
 * does not already have one. Fails loudly: a suite that silently skipped the
 * player because an encoder was missing is a suite that never checked the player.
 */
export function ensureAudioFixtures(): string[] {
  const dir = join(DIST, 'audio');
  mkdirSync(dir, { recursive: true });
  const wanted = catalog().filter((track) => track.kind === 'walzer');
  const missing = wanted.filter((track) => {
    const file = join(dir, `${track.slug}.mp3`);
    return !existsSync(file) || statSync(file).size === 0;
  });
  if (missing.length === 0) return [];
  if (!ffmpegAvailable()) {
    throw new Error(
      `e2e: ${missing.length} audio fixture(s) missing from ${dir} and ffmpeg is not on PATH ` +
        `(set FFMPEG_PATH or install ffmpeg; the music pipeline needs it too).`,
    );
  }
  const written: string[] = [];
  for (const track of missing) {
    const file = join(dir, `${track.slug}.mp3`);
    execFileSync(
      FFMPEG,
      [
        '-y',
        '-hide_banner',
        '-loglevel',
        'error',
        '-f',
        'lavfi',
        '-i',
        `sine=frequency=220:sample_rate=48000:duration=${track.durationSec}`,
        '-ac',
        '2',
        '-c:a',
        'libmp3lame',
        '-b:a',
        '128k',
        file,
      ],
      { stdio: 'pipe' },
    );
    written.push(file);
  }
  return written;
}
