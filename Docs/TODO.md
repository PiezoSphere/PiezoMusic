# TODO — must be done before launch

Ordered by what breaks if it ships. Each item names the file that carries it, so
a later reader can check the claim instead of trusting this list.

## Blocking

1. **A real contact address.** `PUBLIC_CONTACT_EMAIL` is a repository variable
   read by `tools/config.mjs` and printed on `/takedown`, `/privacy` and
   `/credits`. Until it is set, every normal build prints
   `WARNING contact email is the placeholder hello@piezosphere.example` and the
   pages show the reserved `.example` address, which cannot receive mail.
   `node tools/budgets.mjs --deploy` now **fails** on an unset/placeholder
   address, so a deploy cannot silently ship a dead inbox. A takedown promise
   with a dead inbox is worse than no promise, so this is the first item. Set
   the variable (Docs/DEPLOY.md §3b), rebuild, and confirm the warning is gone.

2. **A real site origin.** `PUBLIC_SITE_ORIGIN` must be the final domain before
   the sitemap is submitted: canonical URLs, `og:url`, `robots.txt`, every URL in
   `sitemap.xml` and all JSON-LD are built from it (ADR-008, Docs/DEPLOY.md §3).

3. **Audio on R2.** `PUBLIC_AUDIO_ORIGIN` must point at the bucket origin and the
   catalog's mp3s must actually be uploaded flat as `<slug>.mp3` to that bucket
   (Docs/DEPLOY.md §1). The local default is loopback, which no reader outside
   the machine can play, and the generated CSP `media-src` names that origin.

4. **Decide on analytics.** Analytics is off unless `PUBLIC_GA_ID` is a real GA4
   id (ADR-019). Choose deliberately, then check `/privacy`: the page describes
   whichever build shipped (including `/search.json` fetch and the `/?q=` search
   link exception), so a GA build must not go live with a privacy page that still
   says "no analytics".

5. **Cloudflare secrets and deploy verification.** `CLOUDFLARE_API_TOKEN` and
   `CLOUDFLARE_ACCOUNT_ID` must be configured in GitHub (Docs/DEPLOY.md §3), and
   the deploy job must be observed on `main`: its build, `check:budgets`, deploy
   guard and `wrangler pages deploy` steps must all pass. Confirm the uploaded
   deployment serves the same tree/revision and that `_headers` landed at the
   edge (see item 7).

6. **Commit the full working tree.** The portal/PWA/i18n pass leaves many new
   files untracked/modified (`portal/src/views/`, `portal/src/pages/[locale]/`,
   `portal/public/sw.js`, manifest/icons, `shared/i18n/`, new tests/docs,
   `tools/sw.mjs`, etc.). Do not deploy from an uncommitted tree: review
   `git status`, commit only the portal lane's files, and verify the deploy
   build comes from that commit. Do not commit music-lane paths from this lane.

## Should be done before launch

7. **Verify the shipped headers at the edge** with `curl -I` (Docs/DEPLOY.md §5).
   The generated `_headers` file carries strict CSP, HSTS
   (`max-age=31536000; includeSubDomains`), `X-Content-Type-Options`,
   `Referrer-Policy`, `Permissions-Policy`, day-revalidating `/fonts/*`,
   must-revalidate `/sw.js` and `/manifest.webmanifest`. The file is generated
   and the local preview applies the global block, but only the CDN can prove it
   is applied at the edge; a host that ignores `_headers` would leave CSP/HSTS
   unenforced and nothing in this repo would notice.

8. **Run a deploy/PWA/CDN smoke check.** From the deployed domain: home, a
   localized home (e.g. `/hi/`), `/browse/`, `/settings/`, a track page
   playing from R2, `/credits`, `/takedown`, `/privacy`; verify `/sw.js` is
   served with `must-revalidate` and a stamped non-placeholder cache version,
   `/manifest.webmanifest` and icons return 200, offline navigation falls back to
   the locale shell, and `/audio/*` Range requests still answer 206 from R2.

9. **Read one takedown request end to end.** `/takedown` promises an answer within
   48 hours and the file removed from the media bucket, not just unpublished. The
   process is a person with a bucket; nothing automates it yet. Run a drill
   before launch.

10. **Submit the sitemap** to Search Console once the domain is final
    (SPEC §12 M5), and check `robots.txt` is reachable at the apex. The sitemap
    now includes every localized indexable page (trust pages listed once).

11. **OG/social previews.** Fetch one card per page kind through a share debugger
    (Facebook, LinkedIn, Slack) before relying on previews; each client caches
    aggressively. Cards carry no text (ADR-020); if shares need the title drawn
    on the image, that is a separate font-rasteriser decision.

12. **Provider ledger rows.** Every row in `content/providers.json` is currently
    `unverified` or `false`, so no embed track can ship (`npm run check:embeds`
    enforces it). That is correct, not broken — but a "playable embeds" launch
    needs the owner to read each provider's terms and set `adsAllowed` (ADR-011).

    The embed path is therefore **shipped but unexercised**: 0 providers are
    `adsAllowed: true` and 0 tracks are `kind: "embed"`, so `EmbedFacade.astro`,
    `portal/src/scripts/embed.ts`, the ledger gate and the `frame-src` half of the
    generated CSP have never run against a real provider in a real page. Nothing
    about that path can be validated end to end until one row is cleared, so treat
    the first cleared provider as a feature launch of its own (tap → iframe, cookie
    copy, CSP origin, keyboard path), not as a config flip.

## Later / not blocking

13. **Native-speaker review of Phase 1 translations.** The nine non-English
    dictionaries in `shared/i18n/messages/` and mood copy in `shared/i18n/moods.ts`
    are agent-authored drafts with full key/placeholder parity; they have NOT been
    reviewed by native speakers. Portal integration (wave 2) is now shipped:
    localized routes/views, language switcher, RTL, localized metadata/hreflang,
    sitemap entries and runtime payload. Review home, browse, mood, track/player,
    embed, settings and footer copy per locale before claiming a locale is
    reviewed or announcing localization. Fix wording in the dictionaries first;
    the rendering already follows them.

14. **Translate trust/legal pages only with review.** `/credits/`, `/privacy/`
    and `/takedown/` stay English-authoritative in Phase 1 (ADR-023), with a
    visible localized English-only notice on localized pages and in the language
    switcher. Translating licence, privacy or takedown promises is a legal-review
    item, not just copy; keep the English-only notice until that review exists.

15. **Font budget for regional scripts.** Non-Latin locales currently rely on
    system font fallback (no new webfonts) because the raw font budget is 60 KB
    and the existing subsets are about 49 KB (ADR-023). If platform fallback is
    judged visually insufficient for Arabic, Bengali, Devanagari, Chinese or
    Urdu, the font budget and subsetting plan must be revisited deliberately.

## Cross-lane handoff — music lane (do not edit in portal lane)

- `vendor/walzer/src/core/javascript-parser.js` is required at runtime and is
  present locally, but it is matched by `vendor/walzer/.gitignore` and therefore
  untracked/ignored in this working tree. A clean clone/checkout of the music
  lane's vendor copy cannot rely on it until the music lane decides whether to
  track it or generate/restore it and removes/adjusts the ignore rule. The
  portal lane did not edit `vendor/`.
- CI has no vendor/licence gate for that file or for the vendored tree's licence
  completeness. The music lane owns adding the appropriate vendor/licence check
  (and confirming `THIRD_PARTY_NOTICES.txt` / `LICENSE` stay in sync) before
  launch; the portal lane only consumes the notices copy and does not modify
  `vendor/`, `songs/`, `tools/music/` or `audio-out/`.
