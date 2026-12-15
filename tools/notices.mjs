#!/usr/bin/env node
// Copies Walzer's legal texts into the shipped tree so /credits can link them
// (SPEC §7 step 6: keep Walzer's notices linked from /credits, because the
// bundled sounds are MIT/CC0/Unlicense rather than ours).
//
// Two files are served, not linked:
//   THIRD_PARTY_NOTICES.txt  the CC0/MIT/Unlicense sample and dependency notices;
//   LICENSE                  Walzer's own MIT licence text.
// Both come from the vendored generator (vendor/walzer/, ADR-012), which is
// committed; these are copies, never edits, so the shipped text stays
// byte-identical to what ships with the generator. A github.com URL is not a
// substitute: a legal notice this site relies on has to be readable on this site,
// even if the upstream repository moves.
//
// A missing source fails the build: a /credits page that promises notices and
// links nothing is worse than a loud error.
import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** The files copied, with the vendor source and the public destination for each. */
export const NOTICE_FILES = Object.freeze([
  {
    source: resolve(ROOT, 'vendor/walzer/THIRD_PARTY_NOTICES.txt'),
    output: resolve(ROOT, 'portal/public/notices/walzer-THIRD_PARTY_NOTICES.txt'),
    url: '/notices/walzer-THIRD_PARTY_NOTICES.txt',
  },
  {
    source: resolve(ROOT, 'vendor/walzer/LICENSE'),
    output: resolve(ROOT, 'portal/public/notices/walzer-LICENSE.txt'),
    url: '/notices/walzer-LICENSE.txt',
  },
]);

/** Kept for the existing imports in tests/embeds.test.ts. */
export const NOTICE_SOURCE = NOTICE_FILES[0].source;
export const NOTICE_OUTPUT = NOTICE_FILES[0].output;
export const NOTICE_URL = NOTICE_FILES[0].url;
export const LICENSE_URL = NOTICE_FILES[1].url;

/**
 * Copies one notice into the public tree; returns both paths and the size.
 * Defaults to the third-party notices, which is the call the old API made.
 */
export function emitNotices(source = NOTICE_SOURCE, output = NOTICE_OUTPUT) {
  const stat = statSync(source); // throws, with the path, when the checkout is broken
  mkdirSync(dirname(output), { recursive: true });
  copyFileSync(source, output);
  return { source, output, bytes: stat.size, sourceText: readFileSync(source, 'utf8') };
}

/** Copies every notice file.
 *
 * Every source is stat'ed and read *before* the first byte is written: a checkout
 * missing the second file must not ship a tree where the first one was already
 * replaced, and a source read failure has to leave the public tree untouched. */
export function emitAllNotices() {
  const prepared = NOTICE_FILES.map((file) => ({
    ...file,
    stat: statSync(file.source), // throws, with the path, when the checkout is broken
    sourceText: readFileSync(file.source, 'utf8'),
  }));
  for (const file of prepared) {
    mkdirSync(dirname(file.output), { recursive: true });
    copyFileSync(file.source, file.output);
  }
  return prepared.map(({ source, output, stat, sourceText, url }) => ({ source, output, url, bytes: stat.size, sourceText }));
}

function main() {
  try {
    for (const result of emitAllNotices()) {
      console.log(`notices: ${result.url} (${result.bytes} bytes, copied from ${result.source.slice(ROOT.length)})`);
    }
  } catch (error) {
    console.log(`notices FAILED: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

// Imported by tests; only a direct invocation writes the file.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
