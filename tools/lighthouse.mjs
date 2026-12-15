#!/usr/bin/env node
// `npm run check:lighthouse` — the SPEC §4 gate ("Mobile Lighthouse >= 90,
// enforced in CI"), in one non-interactive command.
//
// What it does, in order:
//   1. refuses to run without a built tree (a missing portal/dist is a failure,
//      never a skip: that is how a perf gate quietly stops existing);
//   2. finds a Chrome — CHROME_PATH if set, else a system Chrome, else the
//      Chromium Playwright already downloaded. No Chrome means a one-line
//      explanation and exit 1, unless SKIP_LIGHTHOUSE=1 asked for the skip;
//   3. serves portal/dist with tools/serve.mjs on 127.0.0.1:4382;
//   4. runs `lhci autorun`, which collects against lighthouserc.cjs, asserts the
//      budgets and writes the HTML/JSON reports into .lighthouseci/;
//   5. stops the server and exits with lhci's status.
//
// Ownership (B5): "the port answers" is not the same as "our server answers". A
// leftover preview on the same port satisfies a health check, and then Lighthouse
// measures a tree this run never built. So the wrapper (a) requires its child to
// print the bind-confirmation line before anything is measured, and (b) gives the
// child a per-run token via PM_SERVE_TOKEN, which tools/serve.mjs answers only at
// GET /_pm-token. A foreign server cannot return this run's token, so the race the
// old `serverExited` check lost is closed.
//
// SKIP_LIGHTHOUSE=1 is the only way to pass without measuring, and it says so on
// stdout, so a skipped gate is visible in the log rather than implied. The pure
// parts (candidate order, "is this a usable binary", the token comparison) are
// imported by tests/lighthouse.test.ts; only a direct invocation runs the gate.
import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readdirSync, rmSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOKEN_ENV, TOKEN_PATH } from './serve.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(import.meta.url);
/** The port has one source: lighthouserc.cjs (default + env override + URLs). */
const lhci = require('../lighthouserc.cjs');

export const DIST = resolve(ROOT, 'portal/dist');
export const DEFAULT_PORT = lhci.DEFAULT_PORT;
export const PORT = Number(process.env.LIGHTHOUSE_PORT ?? DEFAULT_PORT);
export const ORIGIN = `http://127.0.0.1:${PORT}`;

/** The single line printed when the gate cannot find a browser. */
export const NO_CHROME_MESSAGE =
  'no Chrome available: set CHROME_PATH to a Chrome/Chromium binary, or run `npx playwright install chromium` ' +
  '(SKIP_LIGHTHOUSE=1 skips the gate and says so in the log)';

/** Chrome candidates, in the order the runner should trust them. */
export function chromeCandidates() {
  const candidates = [];
  if (process.env.CHROME_PATH) candidates.push(process.env.CHROME_PATH);
  for (const path of [
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/snap/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ]) {
    candidates.push(path);
  }
  // Playwright is already a dev dependency and its Chromium is a full build, so
  // the gate does not need a second browser download to exist. Newest first.
  const cache =
    process.env.PLAYWRIGHT_BROWSERS_PATH ||
    join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'ms-playwright');
  try {
    for (const entry of readdirSync(cache).sort().reverse()) {
      if (!entry.startsWith('chromium-')) continue;
      for (const layout of [
        'chrome-linux64/chrome',
        'chrome-linux/chrome',
        'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
      ]) {
        candidates.push(join(cache, entry, layout));
      }
    }
  } catch {
    /* no Playwright cache: the system candidates above still apply */
  }
  return candidates;
}

/** The first candidate that is a non-empty executable file, or null. */
export function findChrome(candidates = chromeCandidates()) {
  for (const candidate of candidates) {
    try {
      const stat = statSync(candidate);
      const executable = process.platform === 'win32' || (stat.mode & 0o111) !== 0;
      if (stat.isFile() && stat.size > 0 && executable) return candidate;
    } catch {
      /* unreadable path: try the next one */
    }
  }
  return null;
}

/**
 * Chrome profiles chrome-launcher cannot place correctly under WSL.
 *
 * On WSL, chrome-launcher 1.x sets `TEMP` to the *Windows* LOCALAPPDATA path and
 * then `mkdtempSync(join(TEMP, 'lighthouse.'))`. `join` on Linux cannot resolve a
 * drive letter, so the profile is created as a directory literally named
 * `C:\Users\<name>\AppData\Local/lighthouse.XXXXXX` **inside the working
 * directory** — one per URL per run, which shows up as untracked junk in the repo
 * root. Nothing in this repository can have a name like that, so they are removed
 * after the run: only the ones this invocation created, never a pre-existing one.
 */
export function wslProfileDirs(dir = ROOT) {
  try {
    return readdirSync(dir).filter((name) => {
      if (!/^[A-Za-z]:\\/.test(name)) return false;
      try {
        return statSync(join(dir, name)).isDirectory();
      } catch {
        return false;
      }
    });
  } catch {
    return [];
  }
}

/** True when the response body is this run's token. Exported because the race this
 *  replaces was invisible without a test that can feed it two bodies. */
export function ownershipMatches(body, token) {
  return typeof body === 'string' && Boolean(token) && body.trim() === token;
}

/**
 * Proves that the process answering `origin` is the child that was spawned:
 * it must answer GET /_pm-token with the per-run token. A foreign static server
 * answers 404 (or its own 200 without the token) and this returns false.
 */
export async function waitForOwnServer(token, { origin = ORIGIN, timeoutMs = 10_000 } = {}) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${origin}${TOKEN_PATH}`, { redirect: 'manual' });
      // Anything but our token means somebody else owns this port; waiting
      // longer cannot fix that.
      return response.status === 200 && ownershipMatches(await response.text(), token);
    } catch {
      /* not listening yet */
    }
    await new Promise((done) => setTimeout(done, 100));
  }
  return false;
}

async function main() {
  if (process.env.SKIP_LIGHTHOUSE === '1') {
    console.log('check:lighthouse SKIPPED: SKIP_LIGHTHOUSE=1 (unset it to make this a failure)');
    return 0;
  }

  try {
    statSync(join(DIST, 'index.html'));
  } catch {
    console.error(
      `check:lighthouse FAILED: ${DIST} has no index.html — run \`npm run build\` first ` +
        '(a missing tree is not a passing budget)',
    );
    return 1;
  }

  const chrome = findChrome();
  if (!chrome) {
    console.error(`check:lighthouse FAILED: ${NO_CHROME_MESSAGE}`);
    return 1;
  }
  console.log(`check:lighthouse: CHROME_PATH=${chrome}`);

  // See wslProfileDirs: recorded before the run so only this run's junk is removed.
  const profilesBefore = new Set(wslProfileDirs());
  const token = randomUUID();
  const server = spawn(process.execPath, [join(ROOT, 'tools/serve.mjs'), 'portal/dist', String(PORT)], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'inherit'],
    env: { ...process.env, [TOKEN_ENV]: token, LIGHTHOUSE_PORT: String(PORT) },
  });
  let serverExited = false;
  let bound = false;
  let serverOutput = '';
  server.on('exit', () => {
    serverExited = true;
  });
  server.stdout?.on('data', (chunk) => {
    serverOutput += String(chunk);
    // serve.mjs prints this from its listen callback: the bind succeeded, on this
    // port, for this process.
    if (/^serving .* on http:\/\/127\.0\.0\.1:/m.test(serverOutput)) bound = true;
  });

  try {
    const bindDeadline = Date.now() + 10_000;
    while (!bound && !serverExited && Date.now() < bindDeadline) {
      await new Promise((done) => setTimeout(done, 50));
    }
    if (!bound) {
      console.error(
        `check:lighthouse FAILED: tools/serve.mjs never confirmed it bound ${ORIGIN}` +
          `${serverExited ? ' (it exited: is port ' + PORT + ' already in use?)' : ' (timed out)'}. ` +
          'Nothing was measured.',
      );
      return 1;
    }

    // Bind confirmation says *a* server is up; the token says it is ours.
    if (!(await waitForOwnServer(token))) {
      console.error(
        `check:lighthouse FAILED: ${ORIGIN}${TOKEN_PATH} did not answer with this run's token, so the tree ` +
          'being priced is not the one this run started (another server owns the port). Nothing was measured.',
      );
      return 1;
    }

    // lhci ships its own binary; --no-install keeps this off the network.
    const status = spawnSync('npx', ['--no-install', 'lhci', 'autorun'], {
      cwd: ROOT,
      stdio: 'inherit',
      env: { ...process.env, CHROME_PATH: chrome, LIGHTHOUSE_PORT: String(PORT) },
    }).status ?? 1;

    if (status !== 0) {
      console.error(
        `\ncheck:lighthouse FAILED (lhci exited ${status}). The HTML report for each URL is in .lighthouseci/; ` +
          '.lighthouseci/assertion-results.json names the metric, the measured value and the limit.',
      );
    } else {
      console.log('\ncheck:lighthouse ok: every assertion in lighthouserc.cjs held (.lighthouseci/ has the reports)');
    }
    return status;
  } finally {
    if (!serverExited) server.kill('SIGTERM');
    for (const dir of wslProfileDirs()) {
      if (profilesBefore.has(dir)) continue;
      rmSync(join(ROOT, dir), { recursive: true, force: true });
    }
  }
}

// Imported by tests/lighthouse.test.ts; only a direct invocation runs the gate.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main();
}
