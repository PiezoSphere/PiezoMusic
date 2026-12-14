#!/usr/bin/env node
// `npm run add:track -- <slug>` — the one command between "the song file exists"
// and "the track is gated, rendered and in the catalog".
//
// Before this tool, adding a track was four copy-pasted commands from
// tools/music/README.md run in the right order, plus a fifth to write the catalog
// entry and a sixth to check the catalog is still unique. Missing one of them was
// silent: a track that renders but never reaches content/tracks/ has no page, and
// a catalog entry written before the render carries the wrong duration.
//
// This tool only orchestrates. Every gate it runs belongs to the music lane
// (tools/music/{licence,render,check,catalog}.mjs) and is called exactly as its
// README documents, with the slug as the argument; nothing here edits that code,
// the songs, audio-out/ or content/tracks/. It stops at the first non-zero exit
// and says which step failed, so a failure is never summarised away.
//
//   npm run add:track -- my-new-track
//   npm run add:track -- my-new-track --dry-run     (renders nothing, writes nothing)
//
// Exit codes follow the music tools: 0 done, 1 a gate failed, 2 usage error.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TRACKS, mp3Path, songPath, vendorInstalled } from './music/lib/paths.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORTAL_AUDIO = join(ROOT, 'portal', 'public', 'audio');

/** SPEC §6 slugs are lower-case hyphenated words; the file name is the slug. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Long enough for `rain-on-the-coromandel`, short enough to type and to be a URL. */
export const MAX_SLUG_LENGTH = 64;

/** The reason a slug is unusable, or null. Pure: the tests call it directly. */
export function slugError(slug) {
  if (!slug) return 'a slug is required';
  if (slug.length > MAX_SLUG_LENGTH) return `longer than ${MAX_SLUG_LENGTH} characters`;
  if (!SLUG_PATTERN.test(slug)) {
    return 'must be lower-case words joined by single hyphens (a-z, 0-9), e.g. "rain-on-the-coromandel"';
  }
  return null;
}

/**
 * The gates in the order they must run, as commands. `why` is printed in dry-run
 * and in the failure line, because "step 4 failed" without the reason is a
 * message that sends you to the source.
 */
export function stepsFor(slug) {
  return [
    {
      id: 'licence',
      why: 'LICENCE GATE (SPEC §7.5, §8): no samples(), no opt-in packs, every asset CC0/MIT/Unlicense, no compiler warnings',
      command: 'node',
      args: ['tools/music/licence.mjs', slug],
    },
    {
      id: 'render',
      why: 'RENDER: compile → WASM → tail-fold wrap → 128 kbps mp3 in audio-out/ (+ a copy in portal/public/audio/ for the preview)',
      command: 'node',
      args: ['tools/music/render.mjs', slug],
    },
    {
      id: 'check',
      why: 'POST-RENDER GATE: duration, 48 kHz stereo, 128 kbps, size, peak, clipping, loop seam',
      command: 'node',
      args: ['tools/music/check.mjs', slug],
    },
    {
      id: 'catalog-diff',
      why: 'CATALOG DIFF: the fields that follow from the render (id, durationSec, audio.bytes, license, songSource)',
      command: 'node',
      args: ['tools/music/catalog.mjs', slug],
    },
    {
      id: 'catalog-write',
      why: 'CATALOG WRITE: apply that diff to content/tracks/<slug>.json, keeping the hand-written fields',
      command: 'node',
      args: ['tools/music/catalog.mjs', slug, '--write'],
    },
    {
      id: 'names',
      why: 'IDENTITY GATE (npm run check:names): ids, slugs and titles stay unique across the catalog',
      command: 'npm',
      args: ['run', '--silent', 'check:names'],
    },
  ];
}

/** Every catalogued slug, from the file names (SPEC §6: the file name is the slug). */
export function cataloguedSlugs(dir = TRACKS) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => name.slice(0, -'.json'.length));
}

function haveFfmpeg() {
  return spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0;
}

function fail(message, code = 1) {
  console.error(`add:track FAILED: ${message}`);
  return code;
}

/** Prints the ordered plan; used by --dry-run and by the failure message. */
function describe(steps) {
  steps.forEach((step, index) => {
    console.log(`  ${index + 1}. [${step.id}] ${step.why}`);
    console.log(`     $ ${[step.command, ...step.args].join(' ')}`);
  });
}

function usage(message) {
  if (message) console.error(`add:track: ${message}`);
  console.error(
    'usage: npm run add:track -- <slug> [--dry-run]\n' +
      '  <slug>      songs/<slug>.music.js must already exist (see tools/music/README.md)\n' +
      '  --dry-run   check the slug and the prerequisites, print the plan, render nothing',
  );
  return 2;
}

function main(argv) {
  if (argv.includes('--help') || argv.includes('-h')) {
    usage();
    return 0;
  }
  const known = new Set(['--dry-run']);
  const unknown = argv.filter((arg) => arg.startsWith('--') && !known.has(arg));
  if (unknown.length) return usage(`unknown option: ${unknown.join(', ')}`);
  const positional = argv.filter((arg) => !arg.startsWith('--'));
  if (positional.length !== 1) return usage(positional.length === 0 ? undefined : `expected one slug, got ${positional.length}`);
  const dryRun = argv.includes('--dry-run');
  const slug = positional[0];

  const slugProblem = slugError(slug);
  if (slugProblem) return fail(`"${slug}" is not a usable slug: ${slugProblem}`);

  // Preconditions, in the order a reader would hit them. They are checked in
  // dry-run too: a plan whose first step is certain to fail is not a plan.
  const song = songPath(slug);
  if (!existsSync(song)) {
    return fail(
      `songs/${slug}.music.js does not exist. Write the song first (vendor/walzer/docs/API.md, ` +
        'tools/music/README.md "Add a track"); the pipeline cannot invent one.',
    );
  }
  if (existsSync(join(TRACKS, `${slug}.json`))) {
    return fail(
      `content/tracks/${slug}.json already exists, so "${slug}" is already in the catalog. ` +
        `To re-render an existing track: npm run music:render -- ${slug} && npm run music:check -- ${slug} && ` +
        `node tools/music/catalog.mjs ${slug} --write`,
    );
  }
  const vendor = resolve(ROOT, 'vendor/walzer');
  if (!vendorInstalled()) {
    return fail(
      `the vendored generator is not installed (no ${join(vendor, 'node_modules', '.bin', 'tsx')}). ` +
        'Run `cd vendor/walzer && npm ci` once (tools/music/README.md "Prerequisites").',
    );
  }
  if (!haveFfmpeg()) {
    return fail(
      'ffmpeg is not on PATH; the render encodes to 128 kbps mp3 with libmp3lame and the check gate ' +
        'probes the result (tools/music/README.md "Prerequisites").',
    );
  }

  const steps = stepsFor(slug);

  if (dryRun) {
    console.log(`add:track --dry-run: "${slug}" would go through ${steps.length} steps and write nothing now.`);
    describe(steps);
    console.log('\n  After the steps it would print the next steps: listen, review, upload the mp3, commit.');
    const mp3 = mp3Path(slug);
    console.log(
      existsSync(mp3)
        ? `  ${mp3} already exists: a real run would overwrite it (mp3s are content-addressed by name, so publish a new slug instead of replacing a live file).`
        : '  No mp3 yet: the render step is what creates audio-out/<slug>.mp3.',
    );
    return 0;
  }

  // The render copies its mp3 into the preview tree only when that folder exists,
  // and it is gitignored, so a fresh checkout has none. Creating it here is what
  // makes the "listen" step below work without a second manual command.
  mkdirSync(PORTAL_AUDIO, { recursive: true });

  for (const [index, step] of steps.entries()) {
    const label = `step ${index + 1}/${steps.length} (${step.id})`;
    console.log(`\nadd:track ${label}: ${step.why}`);
    const result = spawnSync(step.command, step.args, { cwd: ROOT, stdio: 'inherit', shell: false });
    if (result.error) return fail(`${label} could not start: ${result.error.message}`);
    if (result.status !== 0) {
      // The identity gate runs last because it is the only way to see the file
      // just written, which means a duplicate id or title surfaces after the
      // catalog has changed: undo that here rather than leave the tree dirty and
      // the re-run blocked by the precondition above.
      const json = join(TRACKS, `${slug}.json`);
      let rolledBack = false;
      if (step.id === 'catalog-write' || step.id === 'names') {
        if (existsSync(json)) {
          rmSync(json, { force: true });
          rolledBack = true;
        }
      }
      return fail(
        `${label} exited ${result.status}. Read the gate's own message above; nothing after it ran, and ` +
          `content/tracks/${slug}.json was ${rolledBack ? 'removed (rolled back)' : 'not touched'}.`,
      );
    }
  }

  const mp3 = mp3Path(slug);
  const bytes = existsSync(mp3) ? statSync(mp3).size : 0;
  console.log(`\nadd:track ok: "${slug}" is licensed, rendered, gated and catalogued (${(bytes / 1024).toFixed(0)} kB mp3 in audio-out/).`);
  console.log('Next steps (this tool does not do them for you):');
  console.log(`  1. listen:   npm run serve   → http://127.0.0.1:4321/track/${slug}/`);
  console.log(`  2. review:   git status && git diff content/tracks/${slug}.json`);
  console.log(`               fill in any hand-written field the catalog diff listed as assumed (title, mood, language, tags)`);
  console.log(`  3. publish:  upload audio-out/${slug}.mp3 to R2 (Docs/DEPLOY.md §1); it is not deployed with the site`);
  console.log(`  4. commit:   git add songs/${slug}.music.js content/tracks/${slug}.json && git commit`);
  return 0;
}

// Imported by tests/add-track.test.ts; only a direct invocation runs the pipeline.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
