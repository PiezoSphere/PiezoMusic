import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Vitest global setup: the built tree is a prerequisite of the full suite.
 *
 * Several gate suites (`tests/budgets.test.ts`, `tests/headers.test.ts`,
 * `tests/pages.test.ts`, `tests/seo.test.ts`, `tests/covers.test.ts`, ...) read
 * `portal/dist`, and before this file each of them quietly `it.skipIf`'d or
 * early-returned when the tree was absent. A skipped gate looks exactly like a
 * passing one in CI output, so a full run now fails hard instead.
 *
 * Targeted runs stay usable: `npx vitest run tests/<file>` is how a single unit
 * file is checked without a build, so when the command line names a test path
 * this setup defers to the file's own guard (`requireBuiltTree`) and lets the
 * pure tests in it run. CI's `npm test` is an unfiltered run and still fails hard.
 */

/** `portal/dist/index.html`, relative to the repo root vitest runs from. */
export const BUILT_INDEX = join('portal', 'dist', 'index.html');

/** True when the command line narrowed the run to named files/filters.
 *  Exported so the full-run/targeted-run split is testable without a build. */
export function targetedRun(argv = process.argv.slice(2)): boolean {
  const keywords = new Set(['run', 'watch', 'dev', 'related', 'bench']);
  return argv.some((arg) => !arg.startsWith('-') && !keywords.has(arg));
}

/** Throws unless a build exists. Built-tree tests call this at their own top so
 *  a targeted run cannot pass by measuring nothing. */
export function requireBuiltTree(suite: string): void {
  if (existsSync(BUILT_INDEX)) return;
  throw new Error(
    `${BUILT_INDEX} is missing: ${suite} measures the built tree, and a missing build is a failure, ` +
      'not a skip. Run `npm run build` first.',
  );
}

export default function setup(): void {
  if (targetedRun()) return;
  requireBuiltTree('the full vitest run');
}
