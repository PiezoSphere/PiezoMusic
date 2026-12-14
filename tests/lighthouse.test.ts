import { afterAll, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NO_CHROME_MESSAGE, findChrome, wslProfileDirs } from '../tools/lighthouse.mjs';

// `npm run check:lighthouse` (tools/lighthouse.mjs + lighthouserc.cjs) is the
// SPEC §4 gate. The measurement itself needs a browser and a server, so this
// suite pins the two things that decide whether it measures anything at all:
// which binary it accepts (and that it never silently proceeds without one), and
// that lighthouserc.cjs still carries the thresholds SPEC §4 names. A gate whose
// assertions were deleted would otherwise stay green forever.
const require = createRequire(import.meta.url);
const scratch = mkdtempSync(join(tmpdir(), 'pm-lighthouse-'));

afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

describe('lighthouse browser resolution', () => {
  it('returns null for an empty candidate list instead of guessing', () => {
    expect(findChrome([])).toBeNull();
    expect(findChrome(['', '/definitely/not/a/browser'])).toBeNull();
  });

  it('ignores a file that is not executable', () => {
    const plain = join(scratch, 'not-executable');
    writeFileSync(plain, '#!/bin/sh\nexit 0\n', { mode: 0o644 });
    expect(findChrome([plain])).toBeNull();
  });

  it('accepts the first usable executable in the list', () => {
    const executable = join(scratch, 'chrome');
    writeFileSync(executable, '#!/bin/sh\nexit 0\n');
    chmodSync(executable, 0o755);
    expect(findChrome(['/definitely/not/a/browser', executable])).toBe(executable);
  });

  it('explains the two ways out in one line when no browser exists', () => {
    expect(NO_CHROME_MESSAGE).not.toContain('\n');
    expect(NO_CHROME_MESSAGE).toContain('CHROME_PATH');
    expect(NO_CHROME_MESSAGE).toContain('SKIP_LIGHTHOUSE=1');
  });

  it('recognises only drive-letter chrome profiles as removable WSL leftovers', () => {
    // chrome-launcher under WSL creates `C:\Users\...\lighthouse.XXXX` *inside the
    // working directory*; the gate deletes the ones it created and must never
    // touch a real path.
    const leftover = 'C:\\Users\\tester\\AppData\\Local\\lighthouse.abc123';
    mkdirSync(join(scratch, leftover), { recursive: true });
    mkdirSync(join(scratch, 'portal'), { recursive: true });
    writeFileSync(join(scratch, 'a-file'), 'x');
    expect(wslProfileDirs(scratch)).toEqual([leftover]);
  });
});

describe('lighthouserc.cjs', () => {
  const config = require('../lighthouserc.cjs') as {
    ci: {
      collect: { url: string[]; settings: Record<string, unknown> };
      assert: { assertions: Record<string, [string, Record<string, number>]> };
      upload: { target: string; outputDir: string };
    };
  };

  it('measures the three page shapes, on the mobile configuration', () => {
    const urls = config.ci.collect.url;
    expect(urls).toHaveLength(3);
    expect(urls.some((url) => new URL(url).pathname === '/')).toBe(true);
    expect(urls.some((url) => new URL(url).pathname.startsWith('/track/'))).toBe(true);
    expect(urls.some((url) => new URL(url).pathname.startsWith('/mood/'))).toBe(true);

    const settings = config.ci.collect.settings;
    expect(settings.formFactor).toBe('mobile');
    expect(settings.throttlingMethod).toBe('simulate');
    expect(settings.screenEmulation).toMatchObject({ mobile: true, width: 412, height: 823, deviceScaleFactor: 1.75 });
    expect(settings.throttling).toMatchObject({ cpuSlowdownMultiplier: 4, rttMs: 150 });
  });

  it('keeps the SPEC §4 thresholds and makes the failing metric name itself', () => {
    const assertions = config.ci.assert.assertions;
    expect(assertions['categories:performance']).toEqual(['error', { minScore: 0.9 }]);
    expect(assertions['categories:accessibility']).toEqual(['error', { minScore: 0.95 }]);
    expect(assertions['categories:best-practices']).toEqual(['warn', { minScore: 0.9 }]);
    expect(assertions['categories:seo']).toEqual(['warn', { minScore: 0.9 }]);
    expect(assertions['largest-contentful-paint']).toEqual(['error', { maxNumericValue: 2500 }]);
    expect(assertions['cumulative-layout-shift']).toEqual(['error', { maxNumericValue: 0.05 }]);
    expect(assertions['total-blocking-time']).toEqual(['error', { maxNumericValue: 200 }]);
  });

  it('writes its reports to a local, gitignored directory instead of a public URL', () => {
    expect(config.ci.upload.target).toBe('filesystem');
    expect(config.ci.upload.outputDir).toBe('.lighthouseci');
  });
});
