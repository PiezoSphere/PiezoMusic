// Browser suite for the built site (SPEC §4/§5). Not part of `npm test`: vitest
// owns the pure modules and the built-tree checks, while everything here needs a
// real Chromium against a real HTTP server (`tools/serve.mjs portal/dist`), which
// is what makes seek ranges, ClientRouter persistence and computed animation
// state observable at all.
//
// Two phone widths, because the design is a phone design: 390x844 and 360x640
// are the sizes the transport and the mini-player were fixed at, and a rule that
// only holds at one of them is not a rule.
import { defineConfig } from '@playwright/test';
import { BASE_URL } from './tests/e2e/support.ts';

const PORT = new URL(BASE_URL).port;

export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  fullyParallel: true,
  // A test.only in a committed spec would silently shrink the suite in CI.
  forbidOnly: Boolean(process.env.CI),
  // 0 locally so a flaky assertion shows up as flaky; 1 in CI so a genuinely
  // timing-sensitive assertion does not fail a release on a slow runner.
  retries: process.env.CI ? 1 : 0,
  timeout: 120_000,
  expect: { timeout: 5_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    // Keep the one-time bookmark prompt out of unrelated flows; bookmark.spec.ts
    // opts out of this state so the prompt itself is still exercised.
    storageState: 'tests/e2e/storage-state.json',
  },
  projects: [
    {
      name: 'phone-390x844',
      use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
    {
      name: 'phone-360x640',
      use: { browserName: 'chromium', viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true },
    },
  ],
  // The built tree only: e2e never runs against `astro dev`, because the dev
  // server transforms and re-serves modules the shipped site does not have.
  webServer: {
    command: `node tools/serve.mjs portal/dist ${PORT}`,
    url: `${BASE_URL}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
