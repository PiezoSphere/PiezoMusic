# DECISIONS (ADR log)

Format: Status / Decision / Why / Revisit if.

## ADR-001: Static-first with Astro + vanilla TypeScript on Cloudflare Pages
- Status: Accepted
- Decision: Pre-render every page. Deploy with the same Direct Upload flow as PochiGames.
- Why: $0 hosting, best Lighthouse, one indexable page per track, one toolchain across both portals.
- Revisit if: tracks pass ~10,000 (build time) or instant publishing becomes a requirement (then add a Worker).

## ADR-002: Audio on R2 at 128 kbps mp3
- Status: Accepted
- Decision: Store audio in an R2 bucket served through the CDN. About 3 MB per 3 min track.
- Why: Free egress; free tier covers 10 GB storage (about 3,000 tracks), 1M writes and 10M reads per month. Cloudflare raises R2 storage list price in 2027, which only matters beyond 10 GB.
- Revisit if: reads approach 10M/month, or storage passes 10 GB.

## ADR-003: Legal gate, only licence-clean sources
- Status: Accepted
- Decision: Walzer songs with verified sounds, or embeds from providers whose terms allow ads alongside. Nothing else.
- Why: Ads make this commercial use. Unlicensed music means takedowns and ad-account bans.
- Revisit if: the owner secures written permissions or a licensing deal.

## ADR-004: Generator = Walzer, instrumental only for v1
- Status: Accepted (owner confirmed). Evidence as of M1: five songs rendered offline in ~2 min total, deterministic, 1:16-2:55 each, 128 kbps mp3 at 1.2-2.7 MB; quality is library/lo-fi territory. Supersedes the earlier open-weight GPU model plan.
- Decision: Agents write songs as Walzer code, the CLI renders them to WAV, then mp3. No GPU.
- Why: Zero compute cost; bundled sounds are CC0, MIT or Unlicense; songs are small text files, diffable and reproducible; the agent can render and check its own output without a browser.
- Consequences: No sung lyrics. Regional-language identity lives in UI, titles, mood names and SEO text, and possibly in embeds. Quality ceiling is library/lo-fi/ambient/game-style music, not studio-recorded songs.
- Caveat (recorded, not hidden): the listen test that justified this decision was **informal** — the owner heard the five M1 tracks on phone speakers and a laptop, not a scored A/B against a reference set. `slow-current` remains the weakest track (dark, quiet on phone speakers); the other four carry the sound. If the M1 gate on real traffic says otherwise, the fallback in SPEC §12 M1 still applies.
- Revisit if: a formal listen test fails, or sung regional songs become the headline.

## ADR-005: Pre-render audio instead of live in-browser synthesis
- Status: Accepted
- Decision: Ship mp3, not Walzer scores, for the main player.
- Why: Reliable lock-screen controls and background playback on phones, lower battery use, no WASM or sample download before playback.
- Revisit if: a live "intensity" mode is built (lazy-load WASM on that page only).

## ADR-006: Owner-only publishing, no user uploads
- Status: Accepted
- Why: Uploads need a backend, moderation and takedown handling. That breaks the budget and multiplies copyright risk.
- Revisit if: artist submissions become core (add a review queue and a Worker).

## ADR-007: Ads, one slot, after first tap, off until traffic
- Status: Accepted
- Why: Ad scripts are the biggest threat to Lighthouse >= 90; networks usually want content and traffic first. Reserved slot height prevents layout shift.
- Revisit if: the owner already has an approved ad account.

## ADR-008: Custom domain allowed outside the $1/month budget
- Status: Accepted (owner flipped A6)
- Why: Brand and SEO are better on an owned domain; the domain cost is excluded from the infrastructure cap.
- Note: Choose the domain before launch (M5). Changing it later costs search ranking.

## ADR-009: Persistent player via view transitions
- Status: Accepted, VERIFIED in M0 on Chromium (audio kept playing across a navigation, 2.4 s -> 4.5 s, zero console errors). Still unproven on iOS Safari.
- Decision: Keep one audio element alive across page navigations using Astro's view-transition persistence.
- Why: A multi-page static site would otherwise stop the music on every tap.
- Revisit if: it hurts Lighthouse or breaks on iOS (fallback: single-page shell for the player area).

## ADR-010: Fullscreen with iPhone fallback
- Status: Accepted
- Decision: Fullscreen API where supported; CSS full-viewport mode on iPhone Safari.
- Why: As far as known, iPhone Safari does not offer element fullscreen.

## ADR-011: Embeds are click-to-load facades
- Status: Accepted
- Why: Third-party iframes cost Lighthouse points and leak requests before the user asks for them. Each provider's embed terms are checked and logged in `providers.json`.

## ADR-012: Pin and vendor Walzer
- Status: PROPOSED (with ADR-004)
- Why: The project is very new (about 3 commits, 15 stars, one author at the time of review). It is MIT-licensed, so a vendored copy at a pinned commit keeps the pipeline reproducible if upstream changes or disappears.
- Revisit if: upstream matures (releases, more contributors).

## ADR-013: Design ancestor is PochiGameNext, not PochiGames
- Status: Accepted (resolves the "PochiGames tokens win" clause in DESIGN.md)
- Decision: The cream-paper idea family lives in `~/git/PochiGameNext` (`--paper #FFF4E6`, `--ink #221B16`, `--sun #FFC84A`, Archivo Black + Inter). `~/git/PochiGames` is a dark arcade design (Manrope, midnight/lime) and is NOT the ancestor. Wherever DESIGN.md names PochiGames, read PochiGameNext.
- Why: The proposed music tokens match the cream family, not the arcade one; picking the arcade family would silently delete the sticker language the SPEC depends on.
- Consequences: All shared tokens are the ancestor's real values, not DESIGN.md's approximations. Three DESIGN.md rules lose to the ancestor: **no box-shadow anywhere** (the 3px hard offset is deleted), **no ink outline on the card body** (the cover gets the ancestor's 3px white border instead), and **tilt is ±1° from the slug, straightening on hover/focus**, not ±1.5° alternating down a row.
- Revisit if: the owner wants visible depth on sleeves — that is then a deliberate, documented break.

## ADR-014: Dark mood tints follow the ancestor's 22% mix, then separate
- Status: Accepted
- Decision: Dark mood colours are computed as 22% of the light tint over `#1F1A16`, then each mood's contribution is scaled by the smallest factor in 0.25 steps that keeps it ≥9 per channel away from the moods already accepted (k = 1 / 1.25 / 1 / 1 / 1.5 / 1.25 / 1 / 1.25). The table and rule live in a `tokens.css` comment; a unit test re-checks the separation.
- Why: A flat 22% put all eight moods inside one 13-value grey band, which breaks "mood is the colour system".
- Revisit if: a ninth mood is added, or dark-mode contrast fails an audit.

## ADR-015: Astro owns asset emission; no bespoke build tool
- Status: Accepted (differs from the ancestor's esbuild + concatenated `core.css`)
- Decision: Build with plain `astro build` and `build.inlineStylesheets:'never'`, `assetsInlineLimit:0`. One CSS file per page, hashed under `/_astro/`. The only generated script is `theme-boot.js`, emitted by `tools/boot.mjs` as an external render-blocking file so the CSP can stay `'self'` without `'unsafe-inline'`.
- Why: The ancestor's 400-line `tools/build.mjs` exists to assemble a two-origin storefront and host-injected JS; this portal needs neither, and its hand-rolled pipeline is the reason CSS/JS drift from the Astro graph.
- Consequence: no inline `<style>` and no inline `<script>` in the built HTML (asserted in a test). Budgets are measured on Astro's own output.
- Revisit if: Astro's asset graph stops meeting the CSP or budget rules.

## ADR-016: Local mp3 copies are dev-only; the catalog URL is env-driven
- Status: Accepted (until the R2 bucket exists)
- Decision: `audio-out/*.mp3` and `portal/public/audio/*.mp3` are gitignored. `tools/music/catalog.mjs` writes `audio.url` from `MUSIC_AUDIO_BASE` (default `http://localhost:4321/audio`). Production builds set `PUBLIC_AUDIO_ORIGIN` to the R2 CDN origin.
- Why: Committing ~9 MB of binaries to save a dev step would bloat the repo and make the deploy guard unable to prove where audio comes from.
- Revisit if: audio ever needs to ship from the same origin as the pages.

## ADR-017: The launch language is English for v1 (A3 resolved)
- Status: Accepted (owner decision, flips the open item A3)
- Decision: v1 ships in English only. There is **no regional script font**, no localised mood labels, and `titleLocal` is not rendered as a localisation feature — the field stays optional in the schema so a future language can be added without a migration, and no fixture sets it. Mood labels stay the English ALL-CAPS set in `shared/tracks.ts` (`CHILL`, `FOCUS`, …). Search, empty states, error copy and the embed facade copy are English.
- Why: A second language is a content, typography and QA commitment (subset fonts per script, translated labels, an A3 listen test in that language), and v1 has neither the content nor the time. The SPEC's "regional language" differentiator is deferred rather than dropped; English-first still lets mood curation and a clean page carry the launch.
- Consequences: DESIGN's "regional script" type role and the mood-chip localisation clause do not apply in v1; they stay documented as the shape a second language would take. `titleLocal` must not be rendered as a fallback that duplicates `title`. Any future language is a new ADR that names the script, the font subset and the copy owners.
- Revisit if: the site has traction in a market where English is the barrier, or the owner picks a launch language and funds the font subsetting and translation pass.
