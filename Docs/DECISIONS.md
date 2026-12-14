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
- Note (updated): the *slot* is now visible by default as a reserved placeholder (`PUBLIC_AD_SLOT=placeholder`), because a layout with no visible ad position is a layout nobody can plan for. It is markup only - no network script, no request, nothing above the fold - so the Lighthouse and no-third-party-before-Play rules are untouched. `PUBLIC_AD_SLOT=on` is the switch a network script will be attached to; `off` hides the box.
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

## ADR-018: The CSP and cache policy are a generated file, not a convention
- Status: Accepted
- Decision: `npm run postbuild` runs `tools/headers.mjs`, which writes `portal/dist/_headers` for Cloudflare Pages. It derives the policy from the same build inputs the pages used: `PUBLIC_GA_ID` (analytics on/off), `PUBLIC_AUDIO_ORIGIN` (media-src), and the origins of any `embed.url` the catalog actually carries (frame-src). `npm run check:budgets` then requires the file to exist, checks every built page has a `Cache-Control` rule, and re-checks that no page carries an inline sink the policy would block.
- Why: the site was "CSP-safe by construction" — the markup was honest, but nothing at the edge enforced it. A policy that only exists in a comment is a policy one careless commit away from being false. Generating it from the build inputs also means analytics cannot quietly widen `script-src`: with `PUBLIC_GA_ID` unset the policy says `'self'` and names no Google host at all.
- Consequence: cache rules are written per path family from the pages that were actually built (a route family of three or more pages collapses to `/family/*`), and families never overlap, so no response is claimed by two rules that disagree. JSON-LD is the one inline `<script>` allowed, because it is a data block: browsers never execute it, so `script-src 'self'` does not apply and no violation is reported. The budget gate re-parses every block.
- Revisit if: the host stops honouring `_headers`, or a header (HSTS, COOP) needs a value the CDN must own.

## ADR-019: Analytics is opt-in by build, and starts on the first Play
- Status: Accepted (implements SPEC §9 "no third-party script before the first tap on Play")
- Decision: GA4 is configured only by `PUBLIC_GA_ID` (`G-XXXXXXX`). Unset, malformed or `UA-`/`GTM-` means the build emits nothing: no script tag, no `data-analytics` attribute, no CSP allowance, no cookie. When it is set, the page carries one local module (`portal/src/scripts/analytics.ts`) which fetches nothing on load; on the first real Play (`play` on the audio element, or an embed facade tap) it injects gtag.js, sends `gtag('js')` and one `page_view`, and sends one `page_view` per later `astro:page-load`. `navigator.doNotTrack === '1'` and `localStorage['pm'].analytics === false` both suppress it entirely. `send_page_view` is false on the config call and only `page_location` is sent: no user id, no track title, no listening history.
- Why: measurement should not cost a frame, a fourth-party request or a cookie before the reader has asked for anything. The tap is the first moment the reader has expressed intent, and it is also the only moment when a third-party request cannot hurt LCP or the initial-JS budget.
- Consequence: the loader is downloaded on load (a local module of about 300 bytes gzipped, the only added request); gtag.js is not. Analytics on a page nobody plays is therefore a zero-event page view, and `/privacy` states the same thing in the same words the code enforces.
- Revisit if: the owner needs session or retention metrics that require the script before the first tap.

## ADR-020: One rendered PNG share card per page, not per-track SVG or a font pipeline
- Status: Accepted
- Decision: `/og/site.png`, `/og/mood-<mood>.png` and `/og/track-<slug>.png` are written at build time by `shared/og-image.ts`: a few flat shapes drawn into a pixel buffer and encoded as PNG with `node:zlib` (IHDR/IDAT/IEND), no dependency and no browser. Cards are 1200x630, deterministic per (mood, seed), and carry no text — `og:title` and `og:image:alt` carry the words.
- Why: the sleeves are `data:image/svg+xml` URLs, and social crawlers refuse data URLs, so every share showed an empty card. A per-track raster card is the cheapest honest fix that is still per-track: a headless browser or an image service would be a runtime dependency inside a static build, and rendering text correctly needs a font rasteriser and a layout pass. A colour-and-pattern card per mood plus the real title is strictly more than the single site-wide card this replaces and costs about 8 KB per page.
- Consequence: ~8 KB per page in `dist/og/`, fetched only by crawlers, and no page budget changes (images are not in the HTML/CSS budget). PNG correctness is unit-tested by re-walking the chunks, checking every CRC and inflating the IDAT stream.
- Revisit if: cards need the track title drawn on them (that is the point where a font pipeline becomes worth its weight), or a host serves OG images dynamically.

## ADR-021: Illustrated covers are files with a measured palette; the generated sleeve is the fallback
- Status: Accepted
- Decision: a track's sleeve is `covers/<slug>.webp` when that file exists in `portal/public/covers/`, and the generated SVG from `shared/cover.ts` otherwise (`shared/cover-source.ts` resolves it at build time). Masters are PNGs outside git (`art-source/`); `npm run covers:import` centre-crops them to square, scales to 800px and encodes WebP q82. `npm run check:covers` gates every published file: the name must be the track slug, the format must be a WebP whose header and decoder agree, it must be square and 400–2048px, at most 80 KiB, **at least 25% of it must be that track's mood tint**, and at least 70% of sampled pixels must lie on the palette (paper `#FFF4E6`, sun `#FFC84A`, ink `#221B16`, the mood tint) measured against the lines between palette colours.
- Why: the generated sleeves are deterministic and weightless but abstract — they say "chill" and say nothing about *Copper Kettle Hour* — while 35 images generated one at a time by an image model have no such guarantee. A human looking at 35 previews is not a gate, so the gate measures. The first cut demanded 90% palette purity and rejected six good covers whose *interiors* add a scene colour (a night sky, a terracotta kettle) over a correctly tinted ground; the rule DESIGN §4.5 actually states is about the ground ("a square cover in the mood pastel"), so the ground is what is enforced — the delivered set measures 36–83% tint — and palette purity stays as a loose 70% family guard (delivered: 75.3–100%). Both thresholds sit in the wide gap between real art and the failure modes: a photographic render scores 0% tint and 1.3% palette, an off-brand flat graphic 0% and 0%.
- Consequence: art can land one track at a time and the build never breaks mid-way; the delivered set is 35 covers in 648 KB (8–44 KiB each) and the home page measures a *better* LCP than with generated sleeves (1655ms vs 2254ms), because the first cover is now an 8–20 KiB file instead of a 1.4 KiB data URL per sleeve times 35. The gate cannot tell a two-colour gradient from a flat fill, so "flat fills, no gradients" stays a human review item; that limit is written down in `Docs/COVERS.md` rather than papered over. Because 800px art is a real asset, the eager-image decision moved from `index < 4` inside each card to a `leading` prop per rail: it had marked 32 of 35 sleeves eager while the art was an inline data URL, and would have put about 2 MB in front of first paint otherwise. Vite rewrites `import.meta.url` to the *output* directory for modules the .astro pages import, so the resolver walks up from the working directory to the repository root instead — and a build test fails if a file on disk is not the one the page references, because a silent fallback is exactly how that bug hid.
- Revisit if: illustrated covers become the only source (then the generated-sleeve test fixtures and the fallback path can go), or a host-side image transform makes per-file weight irrelevant.

## ADR-022: The session queue is a manifest, not the page's DOM
- Status: Accepted
- Decision: `/queue.json` is written at build time (every playable track: slug, title, mood, cover, duration, audio URL; embed tracks excluded because they cannot autoplay). On the first Play the player fetches it, and `buildSessionQueue` (portal/src/scripts/queue-core.ts) turns it into an order: the tapped track's mood to its end, then the next mood in the canonical MOODS rotation, wrapping once through the catalog; every fourth track played, one track from a *different* mood is inserted as a suggestion, taken from the next mood in rotation that still has something unplayed. Next/Prev walk that order; a tap on another mood's card rebuilds it rooted at that track. If the manifest cannot be fetched, Next/Prev fall back to the page's own cards exactly as before.
- Why: the queue used to be "every `[data-play]` on this page, in DOM order", which on a mood page is that mood's own four or five tracks - so the last chill song ended and the first chill song started again, forever, and a track page's Next walked only the related rail. The reader had no way out of a category except pressing something else. A manifest is the smallest thing that knows the whole catalog; it is fetched on the first tap so it costs nothing on load, and it has its own gzip budget (measured 1,357 B against 6 KB) like the search index.
- Consequence: the mini-player labels an interlude "suggested" (the mood chip alone read like a mistake), and the track page still follows playback, so a cross-mood suggestion lands on that track's page with its own mood chip. The suggestion cadence is counted across the session rather than per mood - a mood with two tracks left still gets its suggestion - and it tapers near the end of a cycle when the only unplayed tracks belong to the mood already playing. Selecting a track never happens for `kind=embed`: an embed needs a tap (ADR-011), so it is absent from the manifest as well as from the markup.
- Revisit if: the catalog grows beyond a few hundred tracks (the manifest would want paging), or the queue should become user-editable (that is a stored list, a different feature).
