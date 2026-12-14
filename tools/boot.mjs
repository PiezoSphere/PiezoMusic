#!/usr/bin/env node
// Emits portal/public/scripts/theme-boot.js from portal/src/scripts/theme-boot.ts.
//
// The no-flash theme script has to be a classic, render-blocking, external file
// (a module script is deferred, so the first paint would be the wrong theme; an
// inline script is blocked by script-src 'self'). Astro writes its own scripts
// as modules, so this one file is copied by the dev/build hooks instead.
//
// The copy is verbatim, which is only safe while the source stays plain
// JavaScript. That is not a convention here, it is checked: the emitted file is
// parsed by `node --check`, and a type annotation (or any other TypeScript-only
// syntax) fails the build instead of shipping a script that silently dies before
// paint. tests/theme-boot.test.ts runs the same check.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const BOOT_SOURCE = resolve(ROOT, 'portal/src/scripts/theme-boot.ts');
export const BOOT_OUTPUT = resolve(ROOT, 'portal/public/scripts/theme-boot.js');

/** Copies the boot source into the shipped public tree and returns both paths. */
export function emitThemeBoot() {
  const source = readFileSync(BOOT_SOURCE, 'utf8');
  mkdirSync(dirname(BOOT_OUTPUT), { recursive: true });
  writeFileSync(BOOT_OUTPUT, source);
  return { source, output: BOOT_OUTPUT };
}

/** Throws when the emitted file is not valid JavaScript. */
export function checkThemeBoot(output = BOOT_OUTPUT) {
  execFileSync(process.execPath, ['--check', output], { stdio: 'pipe' });
}

function main() {
  const { source, output } = emitThemeBoot();
  try {
    checkThemeBoot(output);
  } catch (error) {
    const detail = error instanceof Error ? (error.stderr?.toString().trim() || error.message) : String(error);
    console.error(
      `theme-boot FAILED: ${relative(ROOT, BOOT_SOURCE)} is not plain JavaScript, so the copy at ` +
        `${relative(ROOT, BOOT_OUTPUT)} would not parse in a browser.\n${detail}`,
    );
    process.exit(1);
  }
  console.log(`theme-boot ok: ${relative(ROOT, BOOT_OUTPUT)} (${Buffer.byteLength(source)} B, plain JS)`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
