# Adversarial review log

Rules: `skill/role-adverserial-reviewer.md`. Round 1 is a full audit; later
rounds are delta-only (max 3 rounds per review series).

## Round 1 (`c1f1342`) — Changes Needed

**Root Causes:** `CODE_BUG`, `INFRA`, `WEAK_TESTS`, `PLAN`, `SPEC`

The core invariants (CSP with no `unsafe-inline`, no third-party request before
first Play, one `preload=none` audio element, embed ledger gating, design hard
rules on shadow/gradient/focus ring/reduced-motion, all 35 tracks' audio
metadata and emitted SEO) verify clean. Approval is blocked by **false-negative
build gates** (the initial-JS budget under-measures by 33%; deleted CSS passes;
deploy accepts loopback origins), **five player runtime defects**, **schema
drift + false legal copy on `/credits`**, **one ADR-017 violation**, and **seven
P1 test-integrity gaps**.

### Fix status — Round 1 (working tree, post-`c1f1342`)

All blocking items B1–B29 are addressed in the working tree, ready for the
Round-2 delta review. Verified locally on the rebuilt tree:

- `npm run typecheck`, `npm run lint`, `npm run check:names`,
  `npm run check:embeds`, `npm run check:covers` — clean.
- `npm run build && npm run check:budgets` — `budgets ok` (initial JS now
  13,037 B gz across the static import closure; 404 exempted from canonical and
  required to carry `noindex`).
- `npm test` — 490 passed, 1 skipped (the GA-on built-tree assertion, run by
  CI's analytics pass).
- `npx playwright test` — 90 passed, 6 skipped (the GA-on analytics specs).

Remaining known gaps after this pass:
- `portal/src/scripts/search.ts` failed-state-while-focused nit (outside the
  fix lanes' scopes) — still open.
- Real iPhone Safari `transition:persist` (ADR-009) and the live `lhci autorun`
  run are still unverified in this environment (unchanged).
- A Round-2 delta review of the fixes has not been run yet.

### Blocking Issues

#### Gates & CI
- **B1 (`tools/budgets.mjs:304-312`) [`CODE_BUG`]** — "initial JS (gz)" sums
  only `<script>`/`modulepreload` URLs in `index.html` and never follows static
  imports. Current tree: reported 8,674 B, actually 13,037 B fetched (33%
  under-count); an 187,564 B transitive closure still prints `ok`. Fix: resolve
  the static import graph of built modules; add a transitive-import test.
- **B2 (`tools/budgets.mjs:315`) [`CODE_BUG`]** — deleting the stylesheet yields
  `ok CSS total (gz), 0 file(s): 0 <= 12288` and exit 0; missing `<img>`,
  `<link>`, non-home `<script src>` also pass. Fix: fail on zero CSS files and
  verify every referenced asset resolves.
- **B3 (`.github/workflows/ci.yml:213-215`) [`INFRA`]** — deploy origin guard
  tests only `-z`; `http://localhost:4321` or a scheme-less origin passes and
  every canonical/audio URL ships loopback. Fix: require `https://`, non-loopback
  origins; fail if built tree contains `localhost`/`127.0.0.1`.
- **B4 (`tools/headers.mjs:265`) [`CODE_BUG`]** — generated `_headers` has no
  rule for `/covers/*` (35 WebPs) or `/scripts/*` (render-blocking
  `theme-boot.js`). Gate only walks HTML. Fix: add both families; make the gate
  walk the whole dist tree.
- **B5 (`tools/lighthouse.mjs:157-174`, `:28` vs `lighthouserc.cjs:23`)
  [`CODE_BUG`]** — foreign-server guard loses a race; `LIGHTHOUSE_PORT` honoured
  by wrapper but not `lighthouserc.cjs`. Fix: bind-confirmed ownership token;
  single port source for URLs.
- **B6 (`tools/budgets.mjs:167-168`) [`CODE_BUG`]** — no-inline re-check misses
  unquoted `style=` and inline `on*=` handlers.
- **B7 (`tools/budgets.mjs:252-263`) [`CODE_BUG`]** — zero-byte `_headers` skips
  CSP and Cache-Control checks and passes `check:budgets`.
- **B8 (`.github/workflows/ci.yml:83-86`) [`INFRA`]** — `lighthouse` job omits
  `PUBLIC_GA_ID`/`PUBLIC_CONTACT_EMAIL`; gate measures a different build than
  deploy ships once analytics is on.

#### Player runtime (`portal/src/scripts/player.ts`)
- **B9 (`player.ts:171-215`, `:136-140`) [`CODE_BUG`]** — no in-flight guard on
  `ensureQueue`; `step` snapshots `current` before `await`. Two Next taps fetch
  `/queue.json` twice and land paused; `ended`+Next gives 3 fetches. Fix:
  memoise the promise, serialise `step`, never take the pause branch from `step`.
- **B10 (`player.ts:176-189`) [`CODE_BUG`]** — stale manifest response
  overwrites a newer rebuild; wrong rotation and wrong "suggested" mark. Fix:
  request id + desired root; apply only the latest.
- **B11 (`player.ts:136-140`, `:393-402`; `player-state.ts:69-73`)
  [`CODE_BUG`]** — after a load error, tapping Play calls `play()` without
  re-setting `src`/`load()`, and any soft navigation resets status to `paused`,
  erasing the error. Fix: reload `src` when `status==='error'`; re-dispatch
  `error` in `restore()` when `audio.error` is set.
- **B12 (`player.ts:411-472`) [`CODE_BUG`]** — document-level listeners sit
  behind the audio element's `__pm.wired`; when `transition:persist` fails, a
  second document click listener is added and one tap plays then pauses. Fix:
  separate document-level and element-level wiring guards.
- **B13 (`player.ts:231-248`) [`CODE_BUG`]** — Astro swaps `<html>` attributes
  on soft nav, stripping `is-fullscreen`; state stays `true`, chrome reappears,
  Close needs two taps. Fix: derive exit from state and re-stamp the class in
  render/restore or `astro:before-swap`.

#### Design conformance
- **B14 (`portal/src/components/NowPlaying.astro:44`,
  `EmbedFacade.astro:36`, `components.css:634`, passed at
  `pages/track/[slug].astro:130,143`) [`CODE_BUG`]** — `titleLocal` is still
  rendered as `.track-title-local`, against ADR-017 ("must not be rendered").
- **B15 (`components.css:541-544`) [`CODE_BUG`]** — desktop header pill is
  `max-width: var(--maxw)` (1200px); DESIGN §6 says 720px.
- **B16 (`components.css:1207`) [`CODE_BUG`]** — `.empty-state` uses
  `var(--hairline)` as a box boundary (1.45:1); DESIGN §2 forbids it.
- **B17 (`components.css:367-375`) [`CODE_BUG`]** — `.sleeve-card` animates the
  hover/focus straighten+lift; DESIGN §4 says "Never animated".

#### Content / schema / SEO
- **B18 (`portal/src/content.config.ts:26,37-62` vs `shared/tracks.ts:139-202`)
  [`PLAN`]** — schemas drift: Zod gate accepts walzer with `embed`, embed with
  `audio`/`songSource`, missing `tags`, `slug` != filename, invalid
  `songSource`/`audio.url`, unknown fields, future `createdOn`/`checkedOn`. No
  test imports `content.config.ts`. Fix: `.strict()` unions, thread filename,
  require `tags`, reject future dates, add a parity test.
- **B19 (`portal/src/pages/credits.astro:82,139-140`) [`CODE_BUG`]** — trust
  page states "no image files in the repository" and SVG-only covers; false
  since `5a5c22a` (35 WebPs ship). Fix copy + guard test.
- **B20 (`portal/src/pages/track/[slug].astro:105-107,153`; `Docs/SPEC.md:27`
  vs `Docs/DESIGN.md:129`) [`SPEC`]** — SPEC §5 requires `language` in the short
  text; loaded but never rendered, DESIGN forbids ALL-CAPS code.
- **B21 (`Docs/SPEC.md:44`, `Docs/DESIGN.md:83`) [`SPEC`]** — both still
  describe SVG-only covers; superseded by ADR-021.
- **B22 (`shared/seo.ts:134`) [`CODE_BUG`]** — `inLanguage` hardcoded to `'en'`
  instead of the track's `language`.
- **B23 (`Docs/SPEC.md:74` vs `pages/privacy.astro:110`) [`SPEC`]** — SPEC says
  one ad slot per page; trust/404 pages carry none and privacy copy is stale.

#### Test integrity
- **B24 (`tests/e2e/mood.spec.ts:30`, `tests/pages.test.ts:60`)
  [`WEAK_TESTS`]** — empty-mood state has zero live coverage (test skips when
  `sad` is populated; pages test early-returns when no mood is empty).
- **B25 (`tools/budgets.mjs:207`, `tests/budgets.test.ts:8-21`)
  [`WEAK_TESTS`]** — budget boundary never exercised (mutating to `<= limit*4`
  or `< limit` keeps tests green); `LIMITS.queueManifest` unpinned.
- **B26 (`tests/e2e/player.spec.ts:99,117`) [`WEAK_TESTS`]** — Next-handover
  tests pass with `ensureQueue` stubbed to `[]`; coupled to `sad` having
  exactly 4 tracks and `waitForTimeout(350)`.
- **B27 (`tests/theme-boot.test.ts:31-34`, `tests/e2e/home.spec.ts:113`)
  [`WEAK_TESTS`]** — theme-boot logic only substring-grepped; deleting the
  `astro:before-swap` stamp passes 18/18.
- **B28 (`tests/queue-core.test.ts:58-76`) [`WEAK_TESTS`]** — every-fourth
  suggestion cadence unpinned; `expect(SUGGESTION_EVERY).toBe(4)` is a
  tautology.
- **B29 (`portal/src/scripts/embed.ts`, `tools/names.mjs`) [`WEAK_TESTS`]** —
  two shipped modules have no executing test.

### Resolution decisions (lead)
- **B15** — follow DESIGN §6: header pill max-width 720px.
- **B17** — DESIGN §4 wins: remove the card hover transition.
- **B20** — render the track's language as an English name (map known codes,
  fallback to the raw code) in the short text; no ALL-CAPS code; keep SPEC §5.
- **B23** — render the reserved ad slot on every page per SPEC §10; fix the
  privacy copy to say reserved placeholder with no network request.
- **B21** — update SPEC §6 / DESIGN §4.5 to ADR-021 reality (illustrated WebP
  first, generated SVG fallback).

### Non-Blocking Nits
- `tools/serve.mjs` — symlink containment, 416 for unsatisfiable range, clean
  EADDRINUSE message.
- `tools/embeds.mjs` — bind `embed.url` host to the named provider; enforce
  365-day staleness for unused ledger rows too.
- `tools/notices.mjs` — read all sources before writing any.
  `tools/covers-import.mjs` — move ffmpeg decode inside try/catch.
- 1024-byte KB and `maxNumericValue` loosen SPEC §9 limits marginally; align to
  bytes and strict comparisons.
- `AGENTS.md` gate order must match CI (build before test).
- Built-tree tests skip when `portal/dist` is absent; add a vitest globalSetup
  that fails hard if the tree is missing.
- `shared/seo.ts` — drop blanket `isFamilyFriendly`, org-level description;
  `tests/seo.test.ts:214` escaped-title comparison.
- `portal/src/pages/404.astro` — noindex / drop canonical+og:url.
- `portal/src/pages/search.json.ts` — add `aiLabel` to SPEC §5 field list.
- `Docs/SPEC.md:25` — "category rows" absent from DESIGN/home; drop or scope.
- Tags mix `lofi` / `lo-fi`.
- Design nits: `.mini-art` 2px edge + hard-coded `#fff`; `.ad-slot` fixed
  height; `.chips` focus-ring clip; `.dot` dead CSS; DESIGN §2 contrast figures.
- Player nits: 1-item queue Next toggles pause; URL rewrite when browsing
  another track while playing; `dragging` not cleared off-range; search failed
  state while focused. Missing tests: `queue.json.ts` contract, Prev button,
  queue-fetch failure fallback, rebuild-on-tap, 5-track suggestion cadence.
- `Docs/TODO.md` — note that embed source path is currently unshippable
  (0 providers `adsAllowed:true`, 0 embed tracks).

## Round 2 (delta against `c1f1342`) — Changes Needed → fixed

Delta review of the Round-1 fixes. Security, content/SEO and gates lanes verified
their Round-1 items closed; design lane LGTM. Two lanes raised incomplete
fixes/regressions, all fixed before Round 3:

- **Security B1** — `referencedAssets` resolved `<link rel=stylesheet>` but not
  `<link rel=preload>`/`icon`/`srcset`, so deleting the preloaded font or the
  favicon passed `check:budgets`. Fixed: all fetch-bearing links, srcset/source
  and poster are resolved and tested.
- **Test B1** — budget comparison boundary (`<= limit` vs `< limit`) and
  `LIMITS.queueManifest` were still unpinned. Fixed with at-limit / one-byte-over
  `audit()` fixtures and a `LIMITS.queueManifest === 6 * 1024` assertion.
- **Player B1** — `step()` still snapshotted before `await ensureQueue`, so a
  Play/card tap during an in-flight manifest could be overridden or paused.
  Fixed with a tap epoch captured at request time and re-checked after the await.
- **Player B2** — `followPlayback` was re-armed by the Play/Pause toggle, so
  pausing from the mini-player while reading another track page rewrote the URL.
  Fixed: only track-changing actions arm it.
- **Player B3** — CSS fullscreen class was re-stamped on pages with no player
  stage, hiding header/footer/mini-player on home/mood/trust with no exit. Fixed:
  the class is only applied when `[data-now-playing][data-slug]` exists.
- **Integration race found by the lead during stress runs** — between Astro's
  body swap and `astro:page-load`, a `timeupdate` render could run with the
  outgoing page's `followPlayback = true` and navigate back to the playing track.
  Fixed by re-deriving `followPlayback` in the `astro:after-swap` handler. The
  two gated-route e2e tests now hold `/queue.json` with a test-owned gate instead
  of a fixed 800 ms sleep. Verified with 3 × 147 passing stress runs.

Also fixed in this pass: `docs`/README stale claims (five tracks, no image files),
`lofi`/`lo-fi` tag spelling, and `requireBuiltTree()` guards in `pages`/`seo` tests.

## Round 3 (final delta) — LGTM

All four delta lanes (gates/security, player runtime, test integrity,
content/SEO) returned **LGTM** with no blocking issues and no new regressions.
Mutation probes confirmed the Round-2 pins (font/favicon deletion fails
`check:budgets`; `<=`→`<` and `queueManifest` mutations fail the tests; removing
the `astro:after-swap` re-derivation reproduces the URL-rewrite race and is
caught by the e2e specs; dist-less targeted runs fail instead of skipping).

The 3-round cap is reached; the series is closed. Open non-blocking nits for a
future pass:
- deterministic unit-level pin for the `astro:after-swap` followPlayback window
  (currently only caught probabilistically by two e2e specs);
- `srcset` comma splitting would false-positive on a data/transform URL;
- older double-Next e2e still uses a fixed 800 ms route delay;
- auto-advance (`ended`) on another track's page sets `followPlayback = true` and
  navigates away — confirm intended;
- `tests/schema-sync.test.ts` matrix is parity-only; `404.html` path checks use
  `/` (Windows-hostile);
- `/credits` does not name image-model provenance of the illustrated sleeves.

Final verified state: `typecheck`, `lint`, `check:names`, `check:embeds`,
`check:covers`, `build`, `check:budgets` clean; `npm test` 495 passed / 1 skipped;
Playwright 98 passed / 6 skipped plus 3 × 147 stress passes.
