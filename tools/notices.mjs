#!/usr/bin/env node
// Copies Walzer's THIRD_PARTY_NOTICES.txt into the shipped tree so /credits can
// link it (SPEC §7 step 6: keep Walzer's notices linked from /credits, because
// the bundled sounds are MIT/CC0/Unlicense rather than ours).
//
// The source is the vendored generator (vendor/walzer/, ADR-012), which is
// committed; this is a copy, never an edit, so the notices stay byte-identical to
// what ships with the generator. A missing source fails the build: a /credits page
// that promises notices and links nothing is worse than a loud error.
import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

export const NOTICE_SOURCE = resolve(ROOT, 'vendor/walzer/THIRD_PARTY_NOTICES.txt');
export const NOTICE_OUTPUT = resolve(ROOT, 'portal/public/notices/walzer-THIRD_PARTY_NOTICES.txt');
/** The path /credits links, because that is what the browser asks for. */
export const NOTICE_URL = '/notices/walzer-THIRD_PARTY_NOTICES.txt';

/** Copies the notices into the public tree; returns both paths and the size. */
export function emitNotices(source = NOTICE_SOURCE, output = NOTICE_OUTPUT) {
  const stat = statSync(source); // throws, with the path, when the checkout is broken
  mkdirSync(dirname(output), { recursive: true });
  copyFileSync(source, output);
  return { source, output, bytes: stat.size, sourceText: readFileSync(source, 'utf8') };
}

function main() {
  try {
    const { output, bytes } = emitNotices();
    console.log(`notices: ${NOTICE_URL} (${bytes} bytes, copied from vendor/walzer/THIRD_PARTY_NOTICES.txt)`);
    console.log(`notices: wrote ${output}`);
  } catch (error) {
    console.log(`notices FAILED: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

// Imported by tests; only a direct invocation writes the file.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
