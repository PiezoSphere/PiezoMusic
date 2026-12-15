import { afterAll, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NO_CHROME_MESSAGE, DEFAULT_PORT, ORIGIN, PORT, findChrome, ownershipMatches, wslProfileDirs } from '../tools/lighthouse.mjs';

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
    DEFAULT_PORT: number;
    PORT: number;
    originFor: (port: number) => string;
    urlsFor: (port: number) => string[];
    ci: {
      collect: { url: string[]; settings: Record<string, unknown>; numberOfRuns: number };
      assert: {
        aggregationMethod?: string;
        assertions: Record<string, [string, Record<string, number>]>;
      };
      upload: { target: string; outputDir: string };
    };
  };

  it('has one port for the wrapper, the server and every measured URL (B5)', () => {
    // The review: LIGHTHOUSE_PORT was honoured by tools/lighthouse.mjs but not by
    // this file, so one env var measured a hard-coded port instead.
    expect(config.DEFAULT_PORT).toBe(DEFAULT_PORT);
    expect(config.PORT).toBe(PORT);
    expect(ORIGIN).toBe(config.originFor(PORT));
    for (const url of config.ci.collect.url) expect(new URL(url).origin).toBe(ORIGIN);
    // …and the builder moves every URL with the port, so a future default change
    // cannot leave one of the three behind.
    for (const url of config.urlsFor(5001)) expect(new URL(url).port).toBe('5001');
    expect(config.urlsFor(5001).map((url) => new URL(url).pathname)).toEqual(
      config.ci.collect.url.map((url) => new URL(url).pathname),
    );
  });

  it('rejects a document that did not come from the server this run spawned', () => {
    // The token is the ownership proof; a foreign server on the same port cannot
    // answer with it.
    expect(ownershipMatches('run-token\n', 'run-token')).toBe(true);
    expect(ownershipMatches('run-token ', 'run-token')).toBe(true);
    expect(ownershipMatches('another-server', 'run-token')).toBe(false);
    expect(ownershipMatches('', 'run-token')).toBe(false);
    expect(ownershipMatches('run-token', '')).toBe(false);
    expect(ownershipMatches(undefined, 'run-token')).toBe(false);
  });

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

  it('asserts the median of several runs, not the best of them', () => {
    // @lhci/utils defaults to 'optimistic': minScore then takes Math.max and
    // maxNumericValue Math.min across runs, so one lucky run out of three passed
    // a gate that had regressed to 0.62/0.65/0.97. Both fields are pinned here
    // because either one alone silently restores the old behaviour.
    expect(config.ci.assert.aggregationMethod).toBe('median');
    expect(config.ci.collect.numberOfRuns).toBeGreaterThanOrEqual(3);
  });

  it('fails the gate on a tree that only sometimes clears the bar', async () => {
    // The real assertion engine, fed three runs whose median is far below the
    // threshold: if the config ever loses the median, this probe stops failing.
    const mod = '@lhci/utils/src/assertions.js';
    const { getAllAssertionResults } = (await import(/* @vite-ignore */ mod)) as {
      getAllAssertionResults: (
        assert: unknown,
        lhrs: unknown[],
      ) => { passed: boolean; name?: string }[];
    };
    type Lhr = { categories: Record<string, { score: number }>; audits: Record<string, { numericValue: number }> };
    const run = (perf: number, lcp: number, tbt: number): Lhr => ({
      categories: {
        performance: { score: perf },
        accessibility: { score: 1 },
        'best-practices': { score: 1 },
        seo: { score: 1 },
      },
      audits: {
        'largest-contentful-paint': { numericValue: lcp },
        'cumulative-layout-shift': { numericValue: 0 },
        'total-blocking-time': { numericValue: tbt },
      },
    });
    const results = getAllAssertionResults(
      { ...config.ci.assert, assertions: config.ci.assert.assertions as never },
      [run(0.62, 4200, 900), run(0.65, 3800, 780), run(0.97, 900, 40)] as never,
    );
    const failed = results.filter((result: { passed: boolean }) => !result.passed);
    expect(failed.length, 'the median run is 0.65 perf / 3800 ms LCP, so this must fail').toBeGreaterThan(0);
  });

  it('keeps the SPEC §4 thresholds and makes the failing metric name itself', () => {
    const assertions = config.ci.assert.assertions;
    expect(assertions['categories:performance']).toEqual(['error', { minScore: 0.9 }]);
    expect(assertions['categories:accessibility']).toEqual(['error', { minScore: 0.95 }]);
    expect(assertions['categories:best-practices']).toEqual(['warn', { minScore: 0.9 }]);
    expect(assertions['categories:seo']).toEqual(['warn', { minScore: 0.9 }]);
    // SPEC §9 says LCP < 2.5 s and CLS < 0.05; lhci compares `<=`. 2499 ms and
    // 0.0499 are the largest values it accepts while keeping the strict reading,
    // so a run that lands exactly on the SPEC number fails the gate.
    expect(assertions['largest-contentful-paint']).toEqual(['error', { maxNumericValue: 2499 }]);
    expect(assertions['cumulative-layout-shift']).toEqual(['error', { maxNumericValue: 0.0499 }]);
    expect(assertions['total-blocking-time']).toEqual(['error', { maxNumericValue: 200 }]);
  });

  it('writes its reports to a local, gitignored directory instead of a public URL', () => {
    expect(config.ci.upload.target).toBe('filesystem');
    expect(config.ci.upload.outputDir).toBe('.lighthouseci');
  });
});
