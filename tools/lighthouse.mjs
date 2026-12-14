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
// SKIP_LIGHTHOUSE=1 is the only way to pass without measuring, and it says so on
// stdout, so a skipped gate is visible in the log rather than implied. The pure
// parts (candidate order, "is this a usable binary") are imported by
// tests/lighthouse.test.ts; only a direct invocation runs the gate.
import { spawn, spawnSync } from 'node:child_process';
import { readdirSync, rmSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const DIST = resolve(ROOT, 'portal/dist');
export const PORT = Number(process.env.LIGHTHOUSE_PORT ?? 4382);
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

/** Polls the gate's own origin until tools/serve.mjs answers, or gives up. */
export async function waitForServer(timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${ORIGIN}/`, { redirect: 'manual' });
      if (response.status === 200) return true;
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

  const server = spawn(process.execPath, [join(ROOT, 'tools/serve.mjs'), 'portal/dist', String(PORT)], {
    cwd: ROOT,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  let serverExited = false;
  server.on('exit', () => {
    serverExited = true;
  });

  try {
    if (!(await waitForServer())) {
      console.error(`check:lighthouse FAILED: tools/serve.mjs did not answer on ${ORIGIN} (is port ${PORT} in use?)`);
      return 1;
    }
    // `waitForServer()` is satisfied by *anything* listening on that port, so a
    // leftover preview server would be measured instead of this build. If our own
    // server has already exited, the tree being priced is somebody else's.
    if (serverExited) {
      console.error(
        `check:lighthouse FAILED: tools/serve.mjs exited immediately, so ${ORIGIN} is answered by another ` +
          'process and the scores would describe a tree this run never built',
      );
      return 1;
    }

    // lhci ships its own binary; --no-install keeps this off the network.
    const status = spawnSync('npx', ['--no-install', 'lhci', 'autorun'], {
      cwd: ROOT,
      stdio: 'inherit',
      env: { ...process.env, CHROME_PATH: chrome },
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
