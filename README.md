# PochiMusic

A free, no-login, mobile-first music portal: mood rows, sleeve cards, one
persistent player. Static site, pre-rendered with Astro, deployed to Cloudflare
Pages.

This tree is the **M0 slice** (SPEC §12): the repository foundation, the design
system, and the portal shell that plays audio. The music itself — the generator,
the songs and the rendered mp3s — lives in a parallel lane and is not in this
part of the tree (see *Ownership*).

## Run it

```bash
npm ci                 # Node >= 22, npm only
npm run dev            # http://localhost:4321 (Astro dev, project root = portal/)
npm run build          # static build into portal/dist
npm run serve          # serve the built tree on http://127.0.0.1:4321
```

Gates, in the order CI runs them:

```bash
npm run typecheck      # tsc --noEmit (strict + noUncheckedIndexedAccess) AND astro check --root portal
npm run lint           # unsafe-sink + inline-style gate, flat ESLint config
npm test               # vitest: schema, seeds, cover art, player reducer, search, embeds, budgets, add:track, lighthouse
npm run check:names    # unique ids/slugs/titles in content/tracks
npm run check:embeds   # embed provider ledger: known, ads-allowed, checked within 365 days
npm run check:covers   # illustrated sleeves: name, WebP, square, <= 80 KiB, mood-tint ground
npm run covers:import  # art-source/<dir> PNGs -> portal/public/covers/*.webp (800px, q82)
npm run build          # static build into portal/dist
npm run check:budgets  # size + coverage + no-inline + no-dead-link gate on portal/dist
npm run test:e2e       # Playwright + axe: search, player, mood routes, 404 and /credits, at 390x844 and 360x640
npm run check:lighthouse  # SPEC §4: mobile Lighthouse on portal/dist (performance >= 0.90 fails the build)
```

`npm run typecheck` has two halves because `tsc` only sees TypeScript: the second
half is `astro check`, which reads `portal/tsconfig.json` (`astro/tsconfigs/strictest`)
and is the only thing that types a value inside a `.astro` template. Without that
tsconfig in the project root, `astro check` reports zero diagnostics on any input,
which looks exactly like a pass.

`npm run test:e2e` needs Chromium (`npx playwright install chromium`) and ffmpeg
for the audio stand-ins it writes into the gitignored `portal/dist/audio/`; its
global setup builds `portal/dist` for `127.0.0.1:4381` when the tree is missing or
was built for another audio origin. `npm run check:lighthouse` finds a Chrome
(`CHROME_PATH`, a system Chrome, or Playwright's Chromium) and serves
`portal/dist` with `tools/serve.mjs`; without a browser it fails with one line
rather than passing quietly, and `SKIP_LIGHTHOUSE=1` is the only way to skip it
(the skip is printed).

`npm run build` and `npm run dev` both first run `tools/boot.mjs`, which emits
`portal/public/scripts/theme-boot.js` from
`portal/src/scripts/theme-boot.ts` and copies Walzer's
`THIRD_PARTY_NOTICES.txt` to `portal/public/notices/` for `/credits`. The theme
has to be set before the first paint, which only a classic render-blocking script
can do, and the CSP has no `'unsafe-inline'`, so it cannot be an inline script and
cannot be an Astro module either. The copy is verbatim, so the source must stay
plain JavaScript; the tool parses the emitted file with `node --check` and fails
the build if it does not.

## What M0 proves

- The design system renders from tokens that match the ancestor portal exactly,
  with the music-only mood tints added on top.
- Tracks are data: one JSON file per track in `content/tracks/` produces home
  rails, mood pages and track pages with no per-track code.
- Cover art ships as 35 illustrated WebP sleeves under `portal/public/covers/`
  (ADR-021), with the build-time seeded SVG as the fallback; there is no layout
  shift.
- One `<audio>` element with `preload="none"`; nothing is requested before a tap.
  The mini-player appears after the first Play, Media Session metadata is set,
  and the disc and equalizer only move while audio plays.
- The shell survives navigation: `ClientRouter` + `transition:persist` keep the
  audio element (ADR-009 — still unproven on iPhone Safari, see the comment in
  `portal/src/scripts/player.ts`).
- Search works over a prebuilt index (`/search.json`, ~0.4 KB gzip for five
  tracks): fetched on first focus, debounced, ranked title-prefix > title > tag >
  mood, capped at 24, `Esc` restores the rails, `/` focuses the field. With JS off
  the rails simply stay.
- Every mood in `MOODS` has a page. Moods with no tracks show an empty state with
  a way out; navigation only links to moods that have tracks, and
  `check:budgets` fails on any internal link with no built file.
- Embeds are provisioned, not faked: the schema, the provider ledger
  (`content/providers.json`), the click-to-load facade and `check:embeds` all
  exist, and no track uses them yet. See `Docs/EMBEDS.md`.
- Every gate above is real: budgets measure the built tree, the no-inline gate
  fails on an inline `<style>`/`<script>`/`style=""`, and the catalog coverage
  gate fails if a track has no page.

## Environment

| Variable | Default | Used for |
| --- | --- | --- |
| `PUBLIC_SITE_ORIGIN` | `http://localhost:4321` | `site` in `portal/astro.config.mjs`, canonical URLs |
| `PUBLIC_AUDIO_ORIGIN` | `http://localhost:4321/audio` | mp3 URLs on pages (production: the R2 origin) |
| `PUBLIC_AD_SLOT` | `placeholder` | `placeholder` renders the reserved ad box with its "Ad" chip (markup only, no request); `on` renders the slot for a network script; `off` renders nothing |

The track JSON files record the local audio origin
(`http://localhost:4321/audio/<slug>.mp3`) and every page rebuilds the origin
from `PUBLIC_AUDIO_ORIGIN`, so a production build points at R2 without editing
content. Malformed values fall back to the local default rather than baking an
`undefined` into an `<audio src>`.

## Adding a track

The song pipeline lives in the music lane (`songs/`, `tools/music/`, `audio-out/`).
This lane only orchestrates it, in one command:

```bash
npm run add:track -- <slug>            # licence → render → check → catalog diff+write → check:names
npm run add:track -- <slug> --dry-run  # validate the slug and the prerequisites, print the plan, render nothing
```

It stops at the first failing gate with that gate's own message and a non-zero
exit, and it prints the steps it does not do for you (listen, review, upload the
mp3 to R2, commit). It calls `tools/music/{licence,render,check,catalog}.mjs`
exactly as `tools/music/README.md` documents them and modifies none of them.

## Layout

```
content/tracks/            one JSON per track (SPEC §6); the file name is the slug
content/providers.json     embed provider ledger (SPEC §8, Docs/EMBEDS.md)
shared/tracks.ts           schema rules + pure helpers (tilt, seeds, durations, related, populated moods)
shared/cover.ts            seeded sleeve art (SVG data URL)
portal/astro.config.mjs    Astro root; static output, external CSS/JS only
portal/src/components/     SleeveCard, MoodRail, MoodChip, MiniPlayer, NowPlaying, Equalizer, AdSlot, EmbedFacade
portal/src/layouts/Base.astro
portal/src/pages/          index, track/[slug], mood/[slug], search.json, credits, takedown, privacy
portal/src/scripts/        theme-boot (classic), theme, store, player, player-state, search, search-core, embed
portal/src/styles/         tokens.css, base.css, components.css
portal/public/fonts/       self-hosted OFL subsets + licence texts
tools/budgets.mjs          size + coverage + no-inline + dead-link gates (importable)
tools/embeds.mjs           embed provider gate (importable, unit-tested)
tools/boot.mjs             emits the render-blocking theme script
tools/add-track.mjs        one-command track pipeline (calls tools/music/; owns nothing there)
tools/lighthouse.mjs       SPEC §4 gate: serves portal/dist, finds Chrome, runs lhci
tools/notices.mjs          copies Walzer's third-party notices into the public tree
lighthouserc.cjs           Lighthouse thresholds, URLs and the mobile settings
playwright.config.ts       browser suite config (two phone widths, tools/serve.mjs)
portal/tsconfig.json       the Astro project's tsconfig: what makes `astro check` check
tools/names.mjs            catalog identity gate
tools/serve.mjs            zero-dep static server for preview/e2e
tests/                     vitest unit tests (plus built-tree checks when portal/dist exists)
tests/e2e/                 Playwright specs: search, player, mood, pages, a11y
```

## Ownership

This lane owns everything above. A parallel music lane owns `vendor/`, `songs/`,
`tools/music/` and `audio-out/`: nothing in this tree writes there, and the
`music:render` script points at `tools/music/render.mjs`, which that lane
provides. When the mp3s exist they are served at `/audio/<slug>.mp3` locally
(`portal/public/audio/`) and from the audio origin in production.

## Stubbed or deferred

- **Ads** are a reserved placeholder by default: `AdSlot` renders the fixed-height box with its "Ad" chip on every page and makes no request; `PUBLIC_AD_SLOT=off` hides it and `on` is the slot a network script will fill,
  and there is no ad script at all in v1.
- **Embeds** have the mechanism (schema, ledger, facade, gate) but no track uses
  them, because no provider has been cleared for an ad-supported page yet: every
  row in `content/providers.json` is `"unverified"` or `false`, with the clause that
  was read quoted in its notes. `npm run check:embeds` passes with zero embed
  tracks and fails the first one that picks an unconfirmed provider.
- **Localisation** is deferred: v1 is English only (ADR-017). `titleLocal` is
  optional in the schema and no fixture sets it; the mood chips are the English
  ALL-CAPS set.
- **Audio** files: the audio fixtures point at `/audio/<slug>.mp3`; those mp3s are
  produced by the music lane and are absent here on purpose.
- **Search** ranks over title, tags and mood only. There is no fuzzy/typo
  tolerance, no result preview on the rails, and no per-result play button (the
  index carries no audio URL by design); a result is a link to its track page.

## Docs

`Docs/SPEC.md` (what), `Docs/DESIGN.md` (how it looks), `Docs/DECISIONS.md`
(why), `Docs/EMBEDS.md` (adding an embed track), `Docs/DEPLOY.md` (one-time
Cloudflare and CI setup).
