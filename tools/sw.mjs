#!/usr/bin/env node
// Stamps a build-specific cache version into portal/dist/sw.js.
//
// The service worker source (portal/public/sw.js) keeps a valid-JS placeholder
// so it can be linted/parsed and copied by Astro; postbuild runs this tool to
// replace that placeholder with a hash of the built tree (excluding sw.js,
// _headers and e2e audio stand-ins). A new deploy therefore gets a new
// `piezosphere-shell-v<hash>` cache, and activate prunes every older shell cache.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DIST = 'portal/dist';
export const CACHE_VERSION_PLACEHOLDER = '__PM_BUILD_VERSION__';
const SKIP_TOP_LEVEL = new Set(['sw.js', '_headers', 'audio']);

function buildFiles(dir, base = dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (dir === base && SKIP_TOP_LEVEL.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) buildFiles(path, base, out);
    else out.push(path);
  }
  return out;
}

/** Deterministic short hash of the built tree that the service worker serves. */
export function buildVersion(distRoot = DIST) {
  const base = resolve(distRoot);
  if (!existsSync(base)) throw new Error(`${distRoot} is missing — run \`npm run build\` first`);
  const hash = createHash('sha256');
  for (const file of buildFiles(base).sort((a, b) => a.localeCompare(b))) {
    const rel = relative(base, file).split('\\').join('/');
    hash.update(rel);
    hash.update('\0');
    hash.update(readFileSync(file));
    hash.update('\0');
  }
  return `v${hash.digest('hex').slice(0, 12)}`;
}

/**
 * Replaces the placeholder in dist/sw.js with a build-specific version.
 * Idempotent check: an unstamped build is an error, so a missing postbuild step
 * cannot quietly ship the `v1`-style shared cache name again.
 */
export function stampServiceWorker({ root = '.', dist = DIST } = {}) {
  const base = resolve(root, dist);
  const swPath = join(base, 'sw.js');
  if (!existsSync(swPath)) throw new Error(`${dist}/sw.js is missing — run \`npm run build\` first`);
  const source = readFileSync(swPath, 'utf8');
  if (!source.includes(CACHE_VERSION_PLACEHOLDER)) {
    throw new Error(`${dist}/sw.js has no ${CACHE_VERSION_PLACEHOLDER} placeholder — was it already stamped?`);
  }
  const version = buildVersion(base);
  const stamped = source.replace(CACHE_VERSION_PLACEHOLDER, version);
  writeFileSync(swPath, stamped);
  return { path: `${dist}/sw.js`, version, bytes: statSync(swPath).size };
}

function main() {
  try {
    const result = stampServiceWorker();
    console.log(`sw ok: ${result.path} stamped ${result.version} (${result.bytes} B)`);
  } catch (error) {
    console.log(`sw FAILED: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
