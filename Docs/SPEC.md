# SPEC: Free instant-play music portal (v1)

Status: draft v0.3. Flips applied: A6 (domain outside budget), A10 (48 hrs/week), A3 (launch language is English, ADR-017). Generator = Walzer: ACCEPTED (ADR-004), with the caveat that the M1 listen test was informal.
Launch language: English only for v1 (ADR-017). No regional script font, no localised mood labels, `titleLocal` stays optional and unrendered. Localisation is a post-v1 decision.

## 1. Goal
A free, no-login, mobile-first music site in the layout style of bajao.pk (category rows + search + a song page). Ad-supported. Differentiators, in priority order: mood curation, a clean and fast page, regional language (deferred to post-v1 by ADR-017; v1 is English only).

## 2. Audience
Casual listeners aged 10-35, mostly on mid-range phones over 4G. Assume slow networks and small screens.

## 3. Non-goals
Accounts, payments, native apps, public uploads, comments, playlists saved server-side.

## 4. Hard constraints
- Static-first on a CDN. No server, no database in v1.
- Mobile Lighthouse >= 90, enforced in CI (fails the build below 90).
- Recurring infrastructure <= $1/month on free tiers. A custom domain is allowed OUTSIDE this budget.
- Solo owner at ~48 hrs/week, agents write most code. Target: public launch in ~3 weeks.
- Every track must be legal to play beside ads (section 8).

## 5. Pages
| Route | Purpose |
|---|---|
| `/` | Home: search box, mood rows (horizontal rails) |
| `/mood/[slug]` | All tracks of one mood |
| `/track/[slug]` | Music page: player, fullscreen, related songs, short text (mood, language named in English, notes) |
| `/credits`, `/takedown`, `/privacy` | Trust pages (third-party notices, takedown contact, privacy) |
| `/404` | Missing path: the app shell, the empty-state voice and one way back |

Search is client-side over a prebuilt index: a static `/search.json` (slug, title, mood, tags, duration, `aiLabel` and a normalised haystack per track — no audio URLs, no cover data), fetched only after the reader first focuses or types into the field. Its gzip size is a budget in `tools/budgets.mjs`. The player persists across navigation (ADR-009).

No page in v1 has a "category" row: moods are the only axis the home page groups by (ADR-017 keeps the launch single-language, so the category vocabulary a bajao.pk-style portal would carry has no data behind it).

What plays next is decided by the session queue (ADR-022): `/queue.json` (slug, title, mood, cover, duration, audio per playable track — embed tracks excluded because they cannot autoplay) is fetched on the first Play, never on load, and holds its own gzip budget. The queue plays a mood to its end and then moves to the next mood in canonical order rather than looping the category, and every fourth track it offers one from a different mood, marked "suggested" in the mini-player. Once every playable track has been queued once, the cycle starts again.

## 6. Data model (one JSON file per track in `content/tracks/`)
```
id, slug, title, titleLocal, mood (one of 8), language, tags[], durationSec,
kind: "walzer" | "embed",
audio: { url, bytes, format }            // kind=walzer
embed: { provider, url }                  // kind=embed
license: { type, sourceUrl, checkedOn },
songSource: "songs/<slug>.music.js",      // kind=walzer
aiLabel: true|false, createdOn
```
Cover art: each track's sleeve is `covers/<slug>.webp`, an illustrated square WebP committed under `portal/public/covers/` (ADR-021). A track with no illustrated file yet gets a sleeve generated at build time from its mood colour and a seeded pattern (SVG), so art can land one track at a time and a new track never waits for it. Both are resolved at build time by `shared/cover-source.ts`, and `npm run check:covers` gates every committed file (name, WebP, square, ≤ 80 KiB, mood-tint ground).

`content/providers.json` is the embed ledger: one row per provider with `id, name, termsUrl, checkedOn, adsAllowed, notes`. A track's `embed.provider` is a ledger id, and `npm run check:embeds` fails when that id is missing, when `adsAllowed` is not `true`, or when `checkedOn` is older than 365 days (ADR-011, SPEC §8).

Starter mood set (English labels; ADR-017 means no localisation pass in v1 — trim or extend the set, but the eight ids are the colour system): chill, focus, happy, romantic, sad, workout, festive, sleep.

A mood page is built for **every** mood in the set, including moods with no tracks yet, because `/mood/<slug>/` is guessable and linked from outside. Moods with no tracks render an empty state (no songs in this mood yet, plus the way out); navigation (home chips, mood-page chips) links only to moods that have tracks.

## 7. Music generation pipeline (kind = walzer)
1. Agent writes `songs/<slug>.music.js` (Walzer pattern language).
2. Render with Walzer's CLI to WAV (no GPU, no browser needed).
3. Encode to 128 kbps mp3 (about 3 MB per 3 min track).
4. Upload to R2; write the track JSON; commit.
5. CI gate: reject the song if any sample source is not CC0, MIT, Unlicense or Walzer's own. Specifically reject Dirt-Samples, the drum-machines pack and any `samples(...)` URL not on an allowlist.
6. Keep Walzer's THIRD_PARTY_NOTICES.txt linked from `/credits` (needed for the MIT-licensed sounds).
Songs are instrumental only. Walzer cannot sing words (it has a few vowel-syllable samples).
To confirm in the M1 spike: how to call Walzer's render script from this repo (vendored clone or dependency), maximum practical song length (docs show 8-bar loops), and whether regional-style instruments and pitch bends are possible.

## 8. Content and legal rules
- Allowed sources: (a) Walzer songs with verified sounds only; (b) embeds from providers whose terms allow embedding next to ads, recorded in `providers.json` with the terms URL and check date.
- Not allowed: uploaded or ripped commercial songs; Creative Commons tracks marked non-commercial.
- Label agent-composed tracks as AI-composed.
- Takedown path on `/takedown`; remove within 48 hours.

## 9. Performance budget (mobile)
- Home HTML <= 30 KB gzip; initial JS <= 50 KB gzip; LCP < 2.5 s on 4G mid-tier Android; CLS < 0.05.
- Self-hosted subset fonts, `font-display: swap`. No third-party script before the first tap on Play.
- Embeds are click-to-load facades. Audio is `preload="none"` until tapped.

## 10. Ads
One banner slot per page, height reserved (no layout shift), loaded after first Play tap, no interstitials, no autoplay video. Every page carries the slot, including `/credits`, `/takedown`, `/privacy` and the 404: a page that reserves no space is a page whose layout changes the day advertising arrives. The reserved slot renders as a labelled placeholder box by default (`PUBLIC_AD_SLOT=placeholder`; `on` hands the box to a network script, `off` hides it) and makes no request of its own: no third-party script exists in v1, and nothing is fetched before the first Play tap. Its height is fixed, not a minimum, so filling it clips rather than pushes.

## 11. Player
One persistent audio element, Media Session (lock-screen controls), fullscreen via Fullscreen API with a CSS full-viewport fallback on iPhone Safari, related songs precomputed at build time from mood + language + tags.

## 12. Milestones (each demoable; ~3 weeks)
| # | When | Demo |
|---|---|---|
| M0 | Day 1-2 | Live URL, 5 hard-coded tracks, one track page playing from R2 on a phone, baseline Lighthouse saved. Verify persistent player across navigation. |
| M1 | Day 3-5 | Walzer spike: 5 tracks in 3 moods incl. one 2-3 min arrangement, CLI-rendered to mp3, CI licence gate working, listen test. GATE: if quality is unacceptable, fall back to embeds + optional open-weight model. |
| M2 | Week 2 | "Add track" command end to end (song file -> mp3 -> JSON -> live) plus the full music page (player, lock-screen, embed facade, fullscreen, related). |
| M3 | Week 2 end | Home with mood rows and search; DESIGN.md applied. |
| M4 | Week 3 | Lighthouse CI gate, hotlink and rate rules on audio, trust pages, ad slot in test mode, sitemap. |
| M5 | Week 3 end | ~200 tracks, custom domain, public launch, sitemap submitted to Search Console. |

## 13. Post-v1 ideas (not scoped)
- Live "intensity" mode: Walzer can fade layers in and out, so a calm-to-energetic slider could re-mix a track in the browser (lazy-load the WASM engine only on tap).
- Vocal songs via embeds or an open-weight vocal model, only if the listen test demands it.
- A Worker for play counts and trending.
