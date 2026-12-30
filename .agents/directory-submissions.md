# Directory Submissions & Launch Listings Pack

Chosen growth lever (2026-12-30): **directory submissions / launch listings**.
Why this over more pages or a new tool: the site already has 464 indexable pages,
clean metadata, JSON-LD and sitemaps; the binding constraint is discovery,
referrals and first backlinks. A new free tool would add build and maintenance
cost before the existing catalog has been seen. Submissions cost time, not code.

**Rule:** do not submit anywhere without PATRAO's approval. This file is a
ready-to-execute kit; it does not perform any external actions.

## Listing facts (keep every listing consistent)

- **Name:** PiezoSphere Music
- **URL:** https://music.piezosphere.com/
- **Tagline (max ~60):** Free music by mood. Tap a sleeve, it plays.
- **Short description (max ~160):** Free AI-composed instrumental music sorted by mood. Tap a sleeve and it plays in your browser. No account, no download, no autoplay.
- **Medium description (~300):** PiezoSphere Music is a free, no-login music site with 35 AI-composed instrumental tracks across eight moods: chill, focus, happy, romantic, sad, workout, festive and sleep. Tap a sleeve and the track plays in the page. Nothing autoplays, there is no signup or download, and no third-party player loads before you press Play. Works on phones over 4G and installs as a PWA.
- **Long description (~600):** PiezoSphere Music exists for the moment you just want music on. Instead of asking for an account or handing you a playlist to curate, it sorts 35 AI-composed instrumental tracks into eight moods and starts playing the moment you tap a sleeve. Playback continues through the mood's queue. The site is static and CDN-hosted, adds no third-party script before your first Play tap, keeps preferences on your device, and labels every track as AI-composed. No account, no download, no uploads, no comments. Nine extra UI locales are available under locale-prefixed URLs, with English-authoritative credits, privacy and takedown pages.
- **Categories:** Music, Audio, Entertainment, Free Stuff, Web Apps, PWA, AI (AI-generated music), Productivity (focus), Relaxation / Sleep.
- **Tags:** free music, mood music, instrumental, background music, focus music, sleep music, AI music, no login, no account, PWA.
- **Maker / owner:** PiezoSphere (solo project).
- **Pricing:** Free (ad-supported slot reserved; no ads switched on yet).
- **Logo / icon:** https://music.piezosphere.com/icons/icon-512.png
- **OG image:** https://music.piezosphere.com/og/site.png
- **PWA manifest:** https://music.piezosphere.com/manifest.webmanifest
- **Status pages:** `/credits/`, `/privacy/`, `/takedown/` (English-only).
- **Contact for listings:** rights@piezosphere.com (use only where a listing asks for an owner contact).
- **Tracking:** no UTM links. Cloudflare Web Analytics records `refererHost`, which is enough to attribute directory visits without adding query strings; it also keeps the privacy claim exact.

## Pre-flight (owner)

- [ ] Confirm `https://music.piezosphere.com/sitemap.xml` is submitted to Google Search Console and Bing Webmaster Tools for the music host.
- [ ] Check the live OG card once in a share debugger (Slack/Telegram/Facebook) before posting anywhere social.
- [ ] Decide whether Product Hunt / Hacker News / Reddit posts are wanted (they need a personal account and a launch-day reply plan).

## Tier 1 — high-intent, free, accept a URL (execute first)

| Directory | URL | What it asks for | Status |
|---|---|---|---|
| AlternativeTo | https://alternativeto.net/ | Add app/website listing; category + alternatives to Spotify/YouTube Music | TODO |
| SaaSHub | https://www.saashub.com/ | Submit product (free tier available) | TODO |
| There's An AI For That | https://theresanaiforthat.com/ | Submit AI tool; AI music category | TODO |
| Product Hunt | https://www.producthunt.com/ | Maker account; launch post + first comment | TODO (needs launch-day plan) |
| BetaList / indie directories | various | Short description + URL | TODO |
| Free tools directories (e.g. freestuff.dev-style lists) | various | Category "Music" / "Audio" | TODO |
| PWA directories (e.g. appsco.pe, pwa.directory-style lists) | various | Manifest + URL; good fit because the site ships a PWA | TODO |

## Tier 2 — music / mood discovery lists

| Target | Angle | Status |
|---|---|---|
| "study music / focus music" resource lists | Focus mood + no login + 35 tracks | TODO |
| "sleep sounds / sleep music" resource lists | Sleep mood + nothing autoplays | TODO |
| Free music directories and internet-radio/music-tools lists | Free, browser-only, PWA | TODO |
| AI music directories and newsletters | "AI-composed instrumental music by mood, no account" | TODO |
| Open-source / indie web directories | Static site, strict CSP, PWA, no tracking before Play | TODO |

## Tier 3 — short-form distribution (after Tier 1)

- Show the 5-second flow: open home, tap a sleeve, music plays. Post as a short screen recording on the platforms PATRAO already uses.
- Answer search/community questions about "study/focus music without ads or login" only where self-promotion is allowed; disclose it is your site.
- Do not mass-DM, buy links, or post the same text in multiple subreddits in one day.

## Copy blocks to reuse

**Launch post title options**
1. PiezoSphere Music — free music by mood, no account, no autoplay
2. I built a free music site that starts with one tap and never autoplays
3. Free AI-composed instrumentals sorted by mood, playable in the browser

**Maker comment (Product Hunt / Show HN style)**
> I built PiezoSphere Music because I wanted somewhere to just press play and get background music matched to what I'm doing, without an account or a playlist decision. It has 35 AI-composed instrumental tracks across eight moods (chill, focus, happy, romantic, sad, workout, festive, sleep). Tap a sleeve and it plays; nothing starts on its own and there is no signup or download. The site is static, ships a strict CSP, loads no third-party player before you press Play, and installs as a PWA. It is free and will stay free; one ad slot is reserved for when there is enough traffic. Feedback on the music, moods, and what to add next is welcome.

**One-liner for social bios**
> Free instrumental music by mood. Tap a sleeve, it plays. No account, no autoplay.

## After-submission checks

- [ ] Record each live listing URL and date in this file.
- [ ] Wait 7 days, then query Cloudflare Web Analytics for new `refererHost` values and non-India countries; do not count self-referrals.
- [ ] Check Google Search Console for new indexed pages and queries after 14 days.
- [ ] Only if listings produce real Play taps should we consider a second lever (free tool or more mood pages).
