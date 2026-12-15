// Lighthouse CI configuration — the SPEC §4 hard constraint:
// "Mobile Lighthouse >= 90, enforced in CI (fails the build below 90)".
//
// Run it with `npm run check:lighthouse` (tools/lighthouse.mjs). That wrapper
// serves portal/dist on 127.0.0.1:4382 with tools/serve.mjs, finds a Chrome and
// exports CHROME_PATH, then runs `lhci autorun` against these URLs. lhci's own
// static server is not used, so what is measured is the same zero-dependency
// server the preview and the browser suite use.
//
// Port: the default lives here and nowhere else (`DEFAULT_PORT`), and
// `LIGHTHOUSE_PORT` overrides it. tools/lighthouse.mjs imports both, so the port
// it waits on, the port it passes to tools/serve.mjs and the URLs below cannot
// disagree — the review found the wrapper honouring the variable while these URLs
// stayed hard-coded on 4382, which is a measurement of the wrong tree under one
// env var.
//
// MOBILE: this is Lighthouse's *default* configuration, not an option.
// `--preset=mobile` does not exist (`cli-flags.js` accepts only perf, experimental
// and desktop; the mobile "preset" IS core/config/default-config.js, and desktop
// overrides it). The mobile settings are therefore pinned explicitly below, so a
// future Lighthouse version cannot quietly widen the viewport and turn this into
// a desktop gate that passes for the wrong reason.

/** The port tools/serve.mjs is started on; the single source for the URLs below. */
const DEFAULT_PORT = 4382;
const PORT = Number(process.env.LIGHTHOUSE_PORT ?? DEFAULT_PORT);

const originFor = (port) => `http://127.0.0.1:${port}`;

/** The three URLs, all on `port`. Home, the one long track page, and the mood
 *  page with the most sleeves: the three layouts, and the only ones with a
 *  player, a rail and a grid respectively. */
const urlsFor = (port) => [
  `${originFor(port)}/`,
  `${originFor(port)}/track/rain-on-the-coromandel/`,
  `${originFor(port)}/mood/chill/`,
];

module.exports = {
  DEFAULT_PORT,
  PORT,
  originFor,
  urlsFor,
  ci: {
    collect: {
      url: urlsFor(PORT),
      // Three runs, asserted on the median: a performance score is a range, not a
      // point, and the first CI run measured 0.85/448 ms TBT on a shared runner
      // while the same tree measured 0.97/69 ms locally. A single run is a coin
      // flip on shared hardware; the median is the same claim with the noise
      // subtracted. The thresholds themselves are unchanged.
      numberOfRuns: 3,
      settings: {
        // The mobile preset, spelled out (Lighthouse 13 default-config values).
        formFactor: 'mobile',
        throttlingMethod: 'simulate',
        screenEmulation: { mobile: true, width: 412, height: 823, deviceScaleFactor: 1.75, disabled: false },
        throttling: {
          rttMs: 150,
          throughputKbps: 1638.4,
          requestLatencyMs: 562.5,
          downloadThroughputKbps: 1474.56,
          uploadThroughputKbps: 675,
          cpuSlowdownMultiplier: 4,
        },
        chromeFlags: '--no-sandbox --disable-dev-shm-usage',
      },
    },
    assert: {
      // Median, spelled out. @lhci/utils defaults to 'optimistic', which takes
      // Math.max for minScore and Math.min for maxNumericValue: with three runs
      // the gate then passes if ANY single run clears the bar, so a tree that
      // regressed to 0.62/0.65/0.97 still reported green while the report
      // printed the median it never evaluated. Tests pin this field.
      aggregationMethod: 'median',
      assertions: {
        // Hard gates: a regression here fails `npm run check:lighthouse` and the
        // CI job. SPEC §4 names performance and the a11y floor; best-practices and
        // SEO are warnings in the same report, so a drop is visible without
        // blocking an unrelated change.
        'categories:performance': ['error', { minScore: 0.9 }],
        'categories:accessibility': ['error', { minScore: 0.95 }],
        'categories:best-practices': ['warn', { minScore: 0.9 }],
        'categories:seo': ['warn', { minScore: 0.9 }],
        // The category score is a weighted average; a single metric can be well
        // past its own ceiling while the average still passes. These three say
        // which metric failed, in milliseconds, so a failure explains itself.
        //
        // SPEC §9 writes "LCP < 2.5 s" and "CLS < 0.05" with a *strict* `<`;
        // lhci's `maxNumericValue` compares `measured <= value`. 2499 and 0.0499
        // are the largest values lhci can accept while still enforcing the
        // strict reading, so a run that lands exactly on the SPEC number fails.
        // TBT is this repo's own main-thread budget (not a SPEC number), stated
        // as a ceiling (`<= 200`), so it is left at 200.
        'largest-contentful-paint': ['error', { maxNumericValue: 2499 }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.0499 }],
        'total-blocking-time': ['error', { maxNumericValue: 200 }],
      },
    },
    upload: {
      // Local files, never temporary-public-storage: a CI artifact, not a public
      // link. Writes .lighthouseci/*.report.html and *.report.json (gitignored),
      // and the CI job uploads that directory whether the gate passed or failed.
      target: 'filesystem',
      outputDir: '.lighthouseci',
    },
  },
};
