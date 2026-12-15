# TODO — must be done before launch

Ordered by what breaks if it ships. Each item names the file that carries it, so
a later reader can check the claim instead of trusting this list.

## Blocking

1. **A real contact address.** `PUBLIC_CONTACT_EMAIL` is a repository variable
   read by `tools/config.mjs` and printed on `/takedown`, `/privacy` and
   `/credits`. Until it is set, every build prints
   `WARNING contact email is the placeholder hello@pochimusic.example` and the
   pages show the reserved `.example` address, which cannot receive mail. A
   takedown promise with a dead inbox is worse than no promise, so this is the
   first item. Set the variable (Docs/DEPLOY.md §3b), rebuild, and confirm the
   warning is gone.

2. **A real site origin.** `PUBLIC_SITE_ORIGIN` must be the final domain before
   the sitemap is submitted: canonical URLs, `og:url`, `robots.txt`, every URL in
   `sitemap.xml` and all JSON-LD are built from it (ADR-008, Docs/DEPLOY.md §3).

3. **Audio on R2.** `PUBLIC_AUDIO_ORIGIN` must point at the bucket origin; the
   local default is loopback, which no reader outside the machine can play, and
   the generated CSP `media-src` names that origin (Docs/DEPLOY.md §1).

4. **Decide on analytics.** Analytics is off unless `PUBLIC_GA_ID` is a real GA4
   id (ADR-019). Choose deliberately, then check `/privacy`: the page describes
   whichever build shipped, so a GA build must not go live with a privacy page
   that still says "no analytics".

## Should be done before launch

5. **Submit the sitemap** to Search Console once the domain is final
   (SPEC §12 M5), and check `robots.txt` is reachable at the apex.

6. **Verify the shipped headers at the edge** with `curl -I` (Docs/DEPLOY.md §5).
   The file is generated, but only the CDN can prove it is applied: a host that
   ignores `_headers` would leave the CSP unenforced and nothing in this repo
   would notice.

7. **Read one takedown request end to end.** `/takedown` promises an answer within
   48 hours and the file removed from the media bucket, not just unpublished. The
   process is a person with a bucket; nothing automates it yet.

8. **Provider ledger rows.** Every row in `content/providers.json` is currently
   `unverified` or `false`, so no embed track can ship (`npm run check:embeds`
   enforces it). That is correct, not broken — but a "playable embeds" launch needs
   the owner to read each provider's terms and set `adsAllowed` (ADR-011).

   The embed path is therefore **shipped but unexercised**: 0 providers are
   `adsAllowed: true` and 0 tracks are `kind: "embed"`, so `EmbedFacade.astro`,
   `portal/src/scripts/embed.ts`, the ledger gate and the `frame-src` half of the
   generated CSP have never run against a real provider in a real page. Nothing
   about that path can be validated end to end until one row is cleared, so treat
   the first cleared provider as a feature launch of its own (tap → iframe, cookie
   copy, CSP origin, keyboard path), not as a config flip.

## Later / not blocking

9. The Open Graph cards carry no text (ADR-020). If shares need the track title
   drawn on the image, that is the point to add a font rasteriser — and to weigh
   it against the 8 KB per card that a text-free card costs today.

10. `og:image` previews are untested against real crawlers. Fetch one card per
    page kind through a share debugger (Facebook, LinkedIn, Slack) before relying
    on the preview, because each client caches aggressively.
