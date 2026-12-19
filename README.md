# PiezoSphere Music

A free, no-login, mobile-first music portal: mood rails, sleeve cards, one
persistent player, and a top-10 static localization (464 pre-rendered pages:
English at `/` plus nine locale-prefixed routes). Built with Astro, vanilla
TypeScript and an external-CSS/JS-only strict CSP, deployed to Cloudflare Pages.

The portal lane (this tree) owns the site, its build/gates and the shared
contracts. The music lane owns the generator, songs, rendered mp3s and vendor
code under `vendor/`, `songs/`, `tools/music/` and `audio-out/` (see *Ownership*).

## Run it

```bash
nvm use                # .nvmrc: Node 22.13
npm ci                 # Node >= 22.13, npm only
npm run dev            # http://localhost:4321 (Astro dev, project root = portal/)
npm run build          # static build into portal/dist (postbuild writes _headers + stamps sw.js)
npm run serve          # serve the built tree on http://127.0.0.1:4321
```

Gates, in the order CI runs them:

```bash
npm run typecheck      # tsc --noEmit (strict + noUncheckedIndexedAccess) AND astro check --root portal
npm run lint           # unsafe-sink + inline-style gate, flat ESLint config
npm run check:names    # unique ids/slugs/titles in content/tracks
npm run check:embeds   # embed provider ledger: known, ads-allowed, checked within 365 days
npm run check:covers   # illustrated sleeves: name, WebP, square, <= 80 KiB, mood-tint ground
npm run covers:import  # art-source/<dir> PNGs -> portal/public/covers/*.webp (800px, q82)
npm run build          # static build into portal/dist; postbuild writes _headers + stamps sw.js
npm test               # vitest: schema, i18n, navigation, PWA, player, search, embeds, budgets, SEO, add:track, lighthouse
npm run check:budgets  # size + coverage + no-inline + no-dead-link + headers gate on portal/dist
npm run test:e2e       # Playwright + axe: search, player, mood routes, 404, trust, i18n, navigation, PWA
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

`postbuild` runs `tools/config.mjs` (resolved analytics/contact config and
warnings), `tools/headers.mjs` (writes `portal/dist/_headers` for the build
inputs), and `tools/sw.mjs` (replaces the service-worker cache placeholder with a
hash of the built tree so each deploy gets a fresh `piezosphere-shell-*` cache).

## What ships

- **Design system**: tokens match the ancestor PochiGameNext exactly, with the
  music-only mood tints added on top. Flat surfaces (no shadows/gradients), 3px
  white sleeve edge, ±1° card tilt, 3px focus ring, reduced-motion switch.
- **Tracks are data**: one JSON file per track in `content/tracks/` produces home
  rails, mood pages, browse, track pages and search/queue manifests with no
  per-track code. There are 35 tracks and eight moods.
- **Cover art**: 35 illustrated WebP sleeves under `portal/public/covers/`
  (ADR-021), with the build-time seeded SVG as the fallback; no layout shift.
- **Persistent player**: one `<audio preload="none">`; nothing is requested
  before a tap. The mini-player appears after the first Play, Media Session
  metadata is set, and the disc/equalizer only move while audio plays. The shell
  survives navigation via `ClientRouter` + `transition:persist` (ADR-009; still
  unproven on iPhone Safari).
- **Home/navigation**: hero with Play song, search field, mood rails, desktop
  persistent mood sidebar (≥1024), mobile bottom tabs, breadcrumbs on mood/track
  pages, and a server-rendered language switcher. The old home horizontal mood
  chip row is gone; the chip visual language lives in the sidebar.
- **Search**: prebuilt `/search.json`, fetched on first focus/type (or a `/?q=`
  link), debounced and ranked title-prefix > title > tag > mood, capped at 24;
  `Esc` restores the rails, `/` focuses the field. With JS off the rails stay.
- **Localization (Phase 1, ADR-023)**: English at `/` plus nine static
  locale-prefixed locales (`/zh/`, `/hi/`, `/es/`, `/fr/`, `/ar/`, `/bn/`,
  `/pt/`, `/ru/`, `/ur/`) across home, browse, settings, all mood pages and all
  track pages (464 pages total). Includes `lang`/`dir`, RTL mirrors for `ar`/`ur`,
  natural-case localized copy, language switcher preserving path/query/hash,
  localized SEO/hreflang/sitemap, and a small runtime JSON payload (<3 KB/page).
  The language switcher is server-rendered with no locale persistence or
  redirect. Track titles/tags stay English; `titleLocal` remains optional and
  unrendered. Trust/legal pages (`/credits/`, `/privacy/`, `/takedown/`) and the
  404 stay English-authoritative/English-only in Phase 1, with a visible
  localized "English only" notice on localized pages and language menu.
  Non-Latin scripts use system font fallback (no new webfonts). Translations are
  agent-authored drafts pending native-speaker review.
- **PWA**: web app manifest, icons (192/512/maskable/apple-touch), and a
  root-scope service worker (`portal/public/sw.js`). The worker precaches all ten
  home shells, browse/settings, manifest, icons and the hashed CSS/JS/font assets
  the shells reference; navigations and same-origin HTML fetches (incl.
  `ClientRouter`) are network-first with locale-aware offline fallback
  (`/<locale>/` shell for localized paths, then `/`), static assets use
  stale-while-revalidate, and cache writes are best-effort so a quota error never
  hides a fresh 200. `/audio/*` (Range/streaming), `/queue.json`, `/search.json`,
  `/sw.js`, non-GET and cross-origin requests are bypassed/never cached. The
  cache version is stamped at postbuild and old `piezosphere-shell-*` caches are pruned
  on activate.
- **Trust, privacy and analytics**: privacy copy matches the build — analytics
  is off unless `PUBLIC_GA_ID` is a real GA4 id and/or
  `PUBLIC_CF_ANALYTICS_TOKEN` is a valid Cloudflare Web Analytics site token.
  When on, gtag.js and/or Cloudflare's beacon are injected only after the first
  Play, only `page_location` is sent by GA4, both honour Do Not Track and the
  local opt-out, and the page describes `/search.json` plus the `/?q=`
  search-link exception. `/credits` carries Walzer notices/licence; `/takedown`
  carries the contact address; `/privacy` states exactly what the build does.
- **Moods**: every mood has a page; empty moods show an empty state with a way
  out, navigation only links populated moods, and `check:budgets` fails on any
  internal link with no built file.
- **Embeds**: schema, provider ledger (`content/providers.json`), click-to-load
  facade and `check:embeds` exist; no provider is cleared and no track uses them
  yet. See `Docs/EMBEDS.md`.
- **Headers/CSP**: generated `_headers` includes strict CSP (no inline), HSTS,
  `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and per-family
  cache rules (`/_astro/*` immutable; un-hashed `/fonts/*` day-revalidating;
  `/sw.js` and `/manifest.webmanifest` must-revalidate; icons/images day+edge
  cache). The deploy guard refuses loopback origins and a placeholder/unset
  contact email.
- **Gates**: budgets measure the built tree, no-inline fails on inline
  `<style>`/`<script>`/`style=""`, catalog coverage fails if a track/mood has no
  page, and headers/SEO/sitemap/OG checks run against `portal/dist`.

## Environment

| Variable | Default | Used for |
| --- | --- | --- |
| `PUBLIC_SITE_ORIGIN` | `http://localhost:4321` | `site` in `portal/astro.config.mjs`, canonical/OG URLs, sitemap, JSON-LD |
| `PUBLIC_AUDIO_ORIGIN` | `http://localhost:4321/audio` | mp3 URLs on pages and CSP `media-src` origin (production: the R2 origin, optionally with `/audio` path) |
| `PUBLIC_CONTACT_EMAIL` | `hello@piezosphere.example` (placeholder) | address on `/takedown`, `/privacy`, `/credits`; non-deploy builds warn while placeholder, deploy guard fails |
| `PUBLIC_GA_ID` | unset (GA4 off) | GA4 measurement id (`G-…`); unset/malformed emits no GA4 script and no Google CSP allowance |
| `PUBLIC_CF_ANALYTICS_TOKEN` | unset (Cloudflare Web Analytics off) | Cloudflare Web Analytics 32-hex site token from the beacon snippet; unset/malformed emits no beacon and no Cloudflare CSP allowance |
| `PUBLIC_AD_SLOT` | `placeholder` | `placeholder` renders the reserved ad box markup only (no request); `on` is the future network-slot switch; `off` renders nothing |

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
shared/i18n/               locale registry, build-time dictionaries, moods, format/plural, runtime payload
shared/seo.ts              canonical/OG/JSON-LD/sitemap helpers (localized parameters)
shared/cover.ts            seeded sleeve art (SVG data URL) + cover-source resolution
portal/astro.config.mjs    Astro root; static output, external CSS/JS only
portal/src/components/     SleeveCard, MoodRail, MoodChip, MoodSidebar, MobileTabs, Breadcrumbs,
                           LanguageSwitcher, MiniPlayer, NowPlaying, Equalizer, AdSlot, EmbedFacade
portal/src/views/          shared HomeView, BrowseView, MoodView, TrackView, SettingsView
portal/src/layouts/Base.astro
portal/src/pages/          English index, browse, settings, track/[slug], mood/[slug], search.json,
                           queue.json, robots.txt, sitemap.xml, og/[name].png.ts, credits, takedown, privacy, 404
portal/src/pages/[locale]/ localized index, browse, settings, mood/[slug], track/[slug]
portal/src/scripts/        theme-boot (classic), theme, store, player, player-state, search, search-core,
                           embed, analytics, i18n-client, nav-state, pwa
portal/src/styles/         tokens.css, base.css, components.css
portal/public/fonts/       self-hosted OFL subsets + licence texts
portal/public/sw.js        dependency-free root service worker (version stamped at postbuild)
portal/public/manifest.webmanifest, portal/public/icons/  installable PWA metadata + PNG icons
portal/public/covers/      illustrated WebP sleeves
tools/budgets.mjs          size + coverage + no-inline + dead-link + deploy guards (importable)
tools/headers.mjs          generates dist/_headers; writes CSP/cache/security headers (importable)
tools/sw.mjs               stamps the build-specific service-worker cache version
tools/embeds.mjs           embed provider gate (importable, unit-tested)
tools/boot.mjs             emits the render-blocking theme script
tools/add-track.mjs        one-command track pipeline (calls tools/music/; owns nothing there)
tools/lighthouse.mjs       SPEC §4 gate: serves portal/dist, finds Chrome, runs lhci
tools/notices.mjs          copies Walzer's third-party notices into the public tree
tools/serve.mjs            zero-dep static server for preview/e2e (applies global _headers security headers)
tools/names.mjs            catalog identity gate
lighthouserc.cjs           Lighthouse thresholds, URLs and the mobile settings
playwright.config.ts       browser suite config (two phone widths, tools/serve.mjs)
portal/tsconfig.json       the Astro project's tsconfig: what makes `astro check` check
tests/                     vitest unit tests (plus built-tree checks when portal/dist exists)
tests/e2e/                 Playwright specs: home, search, player, mood, pages, navigation, i18n, PWA, a11y, analytics
```

## Ownership

This lane owns everything above. A parallel music lane owns `vendor/`, `songs/`,
`tools/music/` and `audio-out/`: nothing in this tree writes there, and the
`music:render` script points at `tools/music/render.mjs`, which that lane
provides. When the mp3s exist they are served at `/audio/<slug>.mp3` locally
(`portal/public/audio/`) and from the audio origin in production.

## Stubbed or deferred

- **Ads** are a reserved placeholder by default: `AdSlot` renders the fixed-height box with its "Ad" chip on every page and makes no request; `PUBLIC_AD_SLOT=off` hides it and `on` is the slot a future network script will fill. There is no ad script at all in v1.
- **Embeds** have the mechanism (schema, ledger, facade, gate) but no track uses
  them, because no provider has been cleared for an ad-supported page yet: every
  row in `content/providers.json` is `"unverified"` or `false`, with the clause that
  was read quoted in its notes. `npm run check:embeds` passes with zero embed
  tracks and fails the first one that picks an unconfirmed provider.
- **Localisation**: Phase 1 portal integration is shipped (routes, views, language
  switcher, RTL, localized metadata/sitemap, runtime payload). Translations are
  agent-authored drafts pending native-speaker review; trust/legal pages remain
  English-authoritative/English-only with a visible notice; non-Latin scripts use
  system font fallback; `titleLocal` stays optional and unrendered.
- **Audio** files: the audio fixtures point at `/audio/<slug>.mp3`; those mp3s are
  produced by the music lane and are absent from a portal checkout on purpose.
- **Search** ranks over title, tags and mood only. There is no fuzzy/typo
  tolerance, no result preview on the rails, and no per-result play button (the
  index carries no audio URL by design); a result is a link to its track page.

## Docs

`Docs/SPEC.md` (what), `Docs/DESIGN.md` (how it looks), `Docs/DECISIONS.md`
(why), `Docs/EMBEDS.md` (adding an embed track), `Docs/COVERS.md` (cover art),
`Docs/DEPLOY.md` (one-time Cloudflare/CI/launch setup), `Docs/TODO.md` (launch
checklist), `Docs/REVIEW.md` (review history).
