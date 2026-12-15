#!/usr/bin/env node
// Import illustrated covers: PNG/JPG masters -> portal/public/covers/<slug>.webp.
//
// The masters an image model produces are 1024px PNGs of 250-500 KB, and 35 of
// those on the home grid is a slow page. The published file is therefore a
// re-encode, not a copy: 800px (400 CSS px at 2x), WebP quality 82, which lands
// well inside the 80 KiB ceiling the gate enforces.
//
// This is a convenience, not a gate. It converts what it is given and then says
// which files the gate accepts - because "converted" and "correct" are different
// questions, and only the gate answers the second one (run `npm run check:covers`).
//
//   npm run covers:import -- art-source/covers-1024
//   npm run covers:import -- art-source/covers-1024 copper-kettle-hour
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COVER_SPEC, auditCover, decodeWithFfmpeg, readWebpSize } from './covers.mjs';
import { coverDir } from '../shared/cover-source.ts';
import { readFileSync } from 'node:fs';

const FFMPEG = process.env.FFMPEG ?? 'ffmpeg';
const SOURCE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp']);

/** Convert one master; returns the path written, or null when the source is unusable. */
export function convertCover(source, target) {
  mkdirSync(join(target, '..'), { recursive: true });
  execFileSync(FFMPEG, [
    '-v', 'error', '-y',
    '-i', source,
    // Square-crop centre first, then scale: a non-square master would otherwise
    // be squashed into the sleeve instead of cropped to it.
    '-vf', `crop='min(iw,ih)':'min(iw,ih)',scale=${COVER_SPEC.size}:${COVER_SPEC.size}:flags=lanczos`,
    '-frames:v', '1',
    '-c:v', 'libwebp', '-quality', '82', '-compression_level', '6',
    target,
  ]);
  return existsSync(target) ? target : null;
}

function main() {
  const [sourceDir, only] = process.argv.slice(2).filter((arg) => !arg.startsWith('-'));
  if (!sourceDir) {
    console.log('usage: npm run covers:import -- <masters-dir> [slug]');
    process.exit(2);
  }
  const from = resolve(sourceDir);
  if (!existsSync(from)) {
    console.log(`FAIL ${sourceDir} does not exist`);
    process.exit(1);
  }
  const target = coverDir();
  const sources = readdirSync(from)
    .filter((name) => SOURCE_EXT.has(extname(name).toLowerCase()))
    // Windows adds `name.png:Zone.Identifier` next to a downloaded file; those are
    // never images and must not be treated as masters.
    .filter((name) => !name.includes(':'))
    .filter((name) => !only || basename(name, extname(name)) === only);

  if (sources.length === 0) {
    console.log(`FAIL no PNG/JPG masters in ${sourceDir}${only ? ` for "${only}"` : ''}`);
    process.exit(1);
  }

  let written = 0;
  const problems = [];
  for (const name of sources) {
    const slug = basename(name, extname(name));
    const out = join(target, `${slug}.webp`);
    // Decode inside the same try/catch as the encode: ffmpeg exits non-zero on a
    // WebP it cannot read, and an uncaught throw here aborted the whole run on
    // the first bad file instead of naming it and carrying on.
    let bytes;
    let header;
    let decoded;
    try {
      convertCover(join(from, name), out);
      bytes = statSync(out).size;
      header = readWebpSize(readFileSync(out));
      decoded = decodeWithFfmpeg(out);
    } catch (error) {
      problems.push(`${name}: ffmpeg could not convert or decode it (${error instanceof Error ? error.message.split('\n')[0] : String(error)})`);
      continue;
    }
    written++;
    const weight = `${(bytes / 1024).toFixed(0)} KiB`;
    if (!header || !decoded) {
      problems.push(`${slug}: wrote a WebP the decoder cannot read`);
      continue;
    }
    // The gate's own judgement, so the tool cannot report success on art the
    // build would reject.
    const mood = moodOf(slug);
    if (!mood) {
      problems.push(`${slug}: no content/tracks/${slug}.json, so there is no mood to check the tint against`);
      continue;
    }
    const failures = auditCover({ name: `${slug}.webp`, width: header.width, height: header.height, rgb: decoded.rgb, mood });
    console.log(`${failures.length ? 'gate FAIL' : 'gate ok  '} ${slug.padEnd(30)} ${weight.padStart(8)}  ${header.width}x${header.height}`);
    for (const failure of failures) problems.push(failure.replace(`covers/${slug}.webp: `, `${slug}: `));
  }

  console.log(`\nconverted ${written} cover(s) into portal/public/covers/`);
  if (problems.length) {
    for (const problem of problems) console.log(`FAIL ${problem}`);
    console.log(`covers:import finished with ${problems.length} problem(s); run npm run check:covers for the full verdict`);
    process.exit(1);
  }
  console.log('covers:import ok; run npm run check:covers to confirm the whole set');
  process.exit(0);
}

/** The mood of a track, read from content/tracks like every other tool does. */
function moodOf(slug) {
  const file = join('content', 'tracks', `${slug}.json`);
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, 'utf8')).mood ?? null;
  } catch {
    return null;
  }
}

// Imported by tests/covers-import.test.ts; only a direct invocation runs the CLI.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
