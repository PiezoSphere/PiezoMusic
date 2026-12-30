# Product Marketing Context

**Document version:** v1
**Last updated:** 2026-12-30

## Product Overview
**One-liner:** Free, no-login instrumental music sorted by mood, playable in the browser with one tap.
**What it does:** PiezoSphere Music serves 35 AI-composed instrumental tracks across eight moods (chill, focus, happy, romantic, sad, workout, festive, sleep). The home page is built around a featured sleeve and its Play button, then mood rails and search; every track page plays in-page and continues into a mood queue. Nothing autoplays, and there is no account, download, or upload.
**Product category:** Free ambient/mood music streaming and background listening for work, study, and winding down.
**Product type:** Static, ad-supported website and installable PWA (Cloudflare Pages).
**Business model:** Advertising (one reserved slot, switched on when traffic justifies it per ADR-007) plus an optional Buy Me a Coffee link. Free to use; recurring infrastructure budget ≤ $1/month on free tiers.

## Target Audience
**Target companies:** Not applicable — consumer product.
**Decision-makers:** The listener, usually on a mid-range Android phone over 4G (SPEC §2, ages 10–35).
**Primary use case:** Put music on quickly by feeling or task — focus while working, calm before sleep, energy for a workout — without signing up or curating a playlist.
**Jobs to be done:**
- Fill a room or headphone session with music in one tap.
- Match music to a mood without searching for "music for X" on YouTube or Spotify.
- Listen privately with no account, no email, no library to manage.
**Use cases:**
- Study and deep-work sessions (`focus`).
- Winding down and sleep (`sleep`, `chill`).
- Workouts (`workout`, `happy`).
- Background music on a phone or installed as a PWA.

## Personas
Consumer product; no B2B personas. The working picture is a phone-first casual listener who arrives cold from search, clicks a sleeve within a few seconds if the page makes the offer obvious, and abandons if it looks like a signup wall or a slow player.

## Problems & Pain Points
**Core problem:** Finding a quick, free, mood-appropriate stream is noisy: free tiers ask for an account, interrupt with video ads, need a playlist decision, or auto-play something unexpected.
**Why alternatives fall short:**
- YouTube/YouTube Music: free tier has video ads, a sign-in push, and no mood-sorted browser page.
- Spotify free: account required, shuffle limits, ads.
- AI music generators (Suno, Udio, etc.): make a song on request, not a quick listen by mood; usually need an account and a wait.
- Generic lo-fi streams: one vibe only, no choice by mood.
**What it costs them:** Time to get to a first sound, attention spent skipping ads, and the friction of signing in.
**Emotional tension:** "I just want something to put on" — the visitor is impatient, often on a phone, and wary of popups or autoplay.

## Competitive Landscape
**Direct:** Bajao.pk — layout inspiration for a free music portal; broad categories, not mood-first or no-account. Spotify/YouTube Music free tiers — large catalogs and familiar brand, but accounts and ads.
**Secondary:** AI music generators (Suno, Udio) — creation, not instant listening; account required.
**Indirect:** Hand-curated YouTube playlists, lo-fi radio streams, browser extensions, silence. Each works for one mood or one task; none combines mood, instant play, and no login.

## Differentiation
- Mood-first catalog with eight distinct moods and a featured sleeve that starts audio in one tap.
- No account, no download, no autoplay, and no third-party player before the first tap (SPEC §9).
- Static, CDN-hosted, PWA-installable, fast on 4G with a strict CSP.
- Every track is AI-composed and labelled as such; every embed provider is checked for ad-safe terms.
- Ten static UI locales, with English-authoritative trust pages.

## Objections & Anti-Personas
- **"Is this music any good?"** 35 tracks across eight moods; the M1 listen test was informal and `slow-current` was noted as the weakest track (ADR-004). Do not claim studio-quality production.
- **"Do I have to sign up or download anything?"** No account, no download; playback stays in the page.
- **"Will it start playing at me?"** Nothing starts on its own; audio is `preload="none"` and loads only after a tap.
- **"Is this AI slop / is it legal?"** Tracks are labelled AI-composed; sources are Walzer-generated or ad-safe embeds recorded in `content/providers.json`.
- **Anti-persona:** listeners wanting mainstream chart music, saved libraries, playlists, social features, or offline downloads; artists wanting to upload music; advertisers wanting an audience right now (traffic is pre-ads).

## Switching Dynamics
- **Push:** ads, sign-in walls, and playlist indecision on incumbent music apps.
- **Pull:** one tap from arrival to sound; explicit "no account, no autoplay" promise; mood-sorted.
- **Habit:** the visitor already has Spotify/YouTube installed; browser listening needs a reason to be remembered.
- **Anxiety:** unknown music quality, AI-generated tracks, and privacy (addressed on `/privacy` and by the no-third-party-script-before-Play rule).

## Customer Language
No verbatim customer quotes collected yet. The searcher's language is task/mood phrasing: "free music by mood", "music for focus", "study music no login", "calm music for sleep", "free background music no account".
**Words/phrases to use:** free, by mood, mood first, tap a sleeve, it plays, no account, no download, no autoplay, AI-composed, instrumental.
**Words/phrases to avoid:** "unlimited", "premium", "streaming platform", "sign up free", "hand-curated", claims of human production or studio quality.
**Glossary:** sleeve = cover art tile; mood = one of eight categories; rail = horizontal row of tracks; embeds = third-party players (currently none cleared).

## Brand Values
1. **Nothing starts on its own.** You get to decide when sound begins — enforced by `preload="none"`, first-Play-only analytics/beacon loading, and the CSP (`SPEC §9`, `tests/e2e/analytics.spec.ts`, `tools/headers.mjs`). *Cost:* no autoplay growth loop, and no analytics on visitors who never tap Play.
2. **No account, no download.** Music plays in the page, with preferences kept on your device — enforced by SPEC §3 non-goals and local-only `localStorage` (`pm`). *Cost:* no playlist sync, no email list, no personalization or cross-device history.
3. **Every track is legal to play beside ads.** Only Walzer-generated tracks with verified sounds and embed providers whose terms allow ad-adjacent embedding — enforced by `npm run check:embeds`, `npm run check:names`, and the provider ledger in `content/providers.json`. *Cost:* no mainstream or uploaded music, and the embed path is unexercised until a provider is cleared.
4. **Say what is measured.** The privacy page describes the exact analytics build that shipped — enforced by build-time branches in `portal/src/pages/privacy.astro` and `tests/analytics.test.ts`. *Cost:* when analytics is on, it starts only after Play, so pre-play bounce is measured only by search-engine data, not the beacon.
5. **Fast on a mid-range phone over 4G.** Budgets over features — enforced by Lighthouse ≥ 90 in CI, `npm run check:budgets`, a 60 KB font budget, and no third-party script before the first tap. *Cost:* no heavy recommendation feeds, frameworks, or chatty embeds.

*Enforcement citations:* `portal/src/layouts/Base.astro`, `portal/src/scripts/analytics.ts`, `portal/src/pages/privacy.astro`, `tools/headers.mjs`, `tools/budgets.mjs`, `tools/config.mjs`, `content/providers.json`, `Docs/SPEC.md §3/§9`, `.github/workflows/ci.yml`.

## Brand Voice
- **Plain and specific.** Short declarative sentences; says what happens. *Not:* hype, exclamation marks, marketing adjectives. Example: "Tap a sleeve and it plays."
- **Quietly confident, never cute for its own sake.** *Not:* jokes that hide the offer. Example: "Nothing starts on its own."
- **Phone-first brevity.** Every line must survive a 390px screen above the fold. *Not:* paragraphs of feature explanation on home. Example: "No account, no download, no autoplay."
- **Honest about limits.** Labels AI-composed tracks, states what analytics measures, states what a download page is. *Not:* "best", "studio quality", "unlimited". Example: "Tracks are AI-composed unless a page says otherwise."

**Tone by context:** Errors tell the reader what failed and what to do next ("This song didn't load. Check your connection, then tap Play."). Trust pages are plain prose. Launch/social copy stays factual and names the mood promise.

**Brand words:** mood, sleeve, tap, plays, free, no account.
**Never use:** unlimited, premium, streaming platform, sign up free, best-in-class.

## Proof Points
- 35 AI-composed tracks across 8 moods; 464 static pages including 9 locale prefixes and 3 trust pages.
- 1 tap from home to audio; `preload="none"`; no third-party script before first Play.
- Strict CSP, HSTS, PWA manifest/service worker, Lighthouse mobile ≥ 90 enforced in CI.
- Cloudflare Web Analytics: 39 views since 2026-12-19 (38 human, 1 bot), all from India, 33 self-referrals; this is internal/pre-launch traffic, not product-market evidence.
- No testimonials, press, or external links yet.

## Goals
**Primary business goal:** Build organic search and referral traffic to 10–100+ real human visitors/day, then prove ad-slot viability without hurting Lighthouse ≥ 90.
**Key conversion action:** Play tap (the first real Play on any page). Secondary: a second page view after Play (mood/track navigation), which shows the listener stayed.
**Current metrics (2026-12-30):** Cloudflare Web Analytics since 2026-12-19: 38 human / 1 bot page views, 100% India, 33 self-referrals, 4 direct, 1 from `piezosphere.com`; top path `/` (9 views). Analytics loads only after first Play, so these are post-Play page views, not total arrivals. Google Search Console data for the music host has not been collected in this session.

## Tracking Plan
| Event | Type | Properties | Trigger | Notes |
|---|---|---|---|---|
| `page_view` (GA4, off in prod) | Pageview | `page_location` (origin + path, query stripped) | First Play tap, then each `astro:page-load` | Only if `PUBLIC_GA_ID` is set. |
| Cloudflare RUM pageload | Pageview | URL, referrer host, country, device, bot flag | Beacon injected on first Play tap | Current live provider (`PUBLIC_CF_ANALYTICS_TOKEN`). Cookie-less. |
| Play (gate) | Activation proxy | — | First Play tap / embed facade click | There is no separate Play event; a visitor only appears in analytics after pressing Play. |

**Data hygiene:** use Cloudflare `bot = 0` for human counts; exclude self-referrals (`refererHost = music.piezosphere.com`) and internal India test traffic when judging growth. Because the beacon is Play-gated, use Google Search Console impressions/clicks for pre-play demand. Cloudflare bot filtering is built into the RUM dataset; 1 bot view was recorded since Dec 19.

## Learnings
- **2026-12-30 — Launch audit baseline.** Crawl/index surface is clean across all 464 built pages: titles, descriptions, canonicals, single H1, parseable JSON-LD, and internal links all pass a scripted check. Tracking verified end to end: Play tap injects the Cloudflare beacon, POST returns 204, and bot rows are separate. Growth bottleneck is discovery/backlinks, not technical SEO.
- **2026-12-30 — Home copy sharpened (CRO).** Hero changed from "Music to put on." to "Free music for your mood.", with a clearer subhead ("AI-composed instrumentals, sorted by how you feel...") and a specific CTA ("Play this track") across all 10 locales. Hypothesis: a cold visitor understands the free/no-login/mood offer in the first screen and taps Play more often. Success measure: Play-gated beacon page views from non-self referrers and GSC click-through on the brand/home query.
- **2026-12-30 — Growth lever chosen: directory submissions and launch listings.** Full pack in `.agents/directory-submissions.md`; external submissions await owner approval/accounts.
