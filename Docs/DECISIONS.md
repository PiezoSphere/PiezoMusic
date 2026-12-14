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
- Status: PROPOSED (awaiting owner confirmation). Supersedes the earlier open-weight GPU model plan.
- Decision: Agents write songs as Walzer code, the CLI renders them to WAV, then mp3. No GPU.
- Why: Zero compute cost; bundled sounds are CC0, MIT or Unlicense; songs are small text files, diffable and reproducible; the agent can render and check its own output without a browser.
- Consequences: No sung lyrics. Regional-language identity lives in UI, titles, mood names and SEO text, and possibly in embeds. Quality ceiling is library/lo-fi/ambient/game-style music, not studio-recorded songs.
- Revisit if: the M1 listen test fails, or sung regional songs become the headline.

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
- Status: Accepted, VERIFY in M0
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
