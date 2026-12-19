# DEPLOY — one-time setup

The site is a static directory (`portal/dist`) uploaded to Cloudflare Pages by
the `deploy` job in `.github/workflows/ci.yml`. Audio is not uploaded with it:
mp3s live in an R2 bucket served from its own origin, and the pages only carry
its URL. The build requires Node >= 22.13 (`.nvmrc` pins 22.13).

Nothing below is needed to develop locally; `npm run build` works offline.

## 1. Audio hosting

Current production uses a separate Direct Upload Pages project,
`piezosphere-music-audio`, attached to `audio.piezosphere.com`, with the 35
rendered mp3s under `/audio/`. The site uploads only `portal/dist`; the audio
project is deployed separately with `wrangler pages deploy` from a folder that
contains those mp3s. A dedicated R2 bucket remains the longer-term option when
R2 is enabled:

1. Cloudflare dashboard → R2 → create a bucket, e.g. `piezosphere-audio`.
2. Give it a public hostname (R2 → the bucket → Settings → Custom domain), e.g.
   `audio.<your-domain>`. The free `r2.dev` hostname is fine for a check deploy
   but is rate-limited and not for production.
3. Upload files flat: `<slug>.mp3` at the bucket root, matching
   `content/tracks/<slug>.json`. 128 kbps mp3, about 3 MB per 3 minutes
   (ADR-002).
4. No CORS rule is needed for plain `<audio src>` playback. Add one only if a
   future feature reads the bytes with `fetch`.
5. Confirm byte-Range requests answer `206 Partial Content` on the public host
   (the player's scrubber/seeking depends on it).

## 2. Pages project

1. Cloudflare dashboard → Workers & Pages → create a Pages project named
   `piezosphere-music` (Direct Upload — no Git integration; CI uploads).
2. The project needs no build command and no output directory: CI uploads the
   already-built `portal/dist`.
3. Confirm the project uses the generated `portal/dist/_headers` file (Cloudflare
   Pages reads it from the uploaded tree automatically); no dashboard header
   rules are needed.

## 3. GitHub secrets and variables

Repository → Settings → Secrets and variables.

Secrets (deploy only; the job skips itself when the token is absent):

| Name | What |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | API token with the *Cloudflare Pages: Edit* permission for this account |
| `CLOUDFLARE_ACCOUNT_ID` | account id from the dashboard URL |

Variables (also used by the check build, so a build without them is still
valid locally — it just points at loopback and warns):

| Name | Example | Used for |
| --- | --- | --- |
| `PUBLIC_SITE_ORIGIN` | `https://music.piezosphere.com` | canonical URLs, `og:url`, `robots.txt`, `sitemap.xml`, JSON-LD |
| `PUBLIC_AUDIO_ORIGIN` | `https://audio.piezosphere.com/audio` | `<audio src>`, Media Session, the CSP `media-src` origin |
| `PUBLIC_GA_ID` | `G-XXXXXXXXXX` | Google Analytics 4 — leave unset to ship no GA4 |
| `PUBLIC_CF_ANALYTICS_TOKEN` | 32-hex site token | Cloudflare Web Analytics — leave unset to ship no Cloudflare beacon |
| `PUBLIC_CONTACT_EMAIL` | `rights@piezosphere.com` | the address on `/takedown`, `/privacy` and `/credits`; deploy guard fails while placeholder/unset |

`PUBLIC_AUDIO_ORIGIN` must be the origin **including** the `/audio` path prefix
if the bucket is served at a subpath; pages append `/<slug>.mp3` to it, while the
generated CSP keeps only the origin (`tools/headers.mjs`).

### 3a. Analytics (optional, off by default)

Two providers are supported and each is decided at build time by its own
variable; the shipped CSP follows the enabled flags. Nothing is fetched from
either provider before the reader presses Play (SPEC §9).

**Google Analytics 4** (`PUBLIC_GA_ID`):

1. In GA4, create a **Web** data stream for the site origin and copy the
   measurement id (`G-…`).
2. Repository → Settings → Secrets and variables → **Variables** → new variable
   `PUBLIC_GA_ID` with that id. `UA-…` and `GTM-…` ids are rejected: they are not
   GA4 measurement ids, and a build with one emits no analytics and prints
   `WARNING PUBLIC_GA_ID is set but is not a GA4 measurement id`.
3. Re-run the deploy job. Then:

| Build | What ships |
| --- | --- |
| `PUBLIC_GA_ID` unset or malformed | no script tag, no `data-analytics` attribute, no gtag.js, no cookie, and `script-src 'self'` with no Google host anywhere in the CSP |
| `PUBLIC_GA_ID` = `G-…` | one **local** loader module per page (≈300 B gzipped, fetches nothing on load); gtag.js is injected on the first real Play tap, one `page_view` then, and one per later navigation |

Both opt-outs are honoured before anything is requested: the browser's Do Not
Track flag, and `localStorage['pm'].analytics === false`. Only `page_location` is
sent — no user id, no track title, no listening history; `/privacy` states this in
the same words the code enforces (including the `/?q=` search-link exception and
that `/search.json` is fetched on search focus/type).

**Cloudflare Web Analytics** (`PUBLIC_CF_ANALYTICS_TOKEN`): copy the 32-hex
`token` from the Cloudflare Web Analytics beacon snippet (or Dashboard → Web
Analytics → your site → Manual setup), add it as a repository Variable, and
re-run deploy. The loader injects `https://static.cloudflareinsights.com/beacon.min.js`
with `data-cf-beacon='{"token":"…"}'` only after the first Play, so the beacon
reports the current page and later ClientRouter navigations through Cloudflare's
SPA tracking. The CSP allows `https://static.cloudflareinsights.com` in
`script-src` and `https://cloudflareinsights.com` in `connect-src` only when the
token validates. Do Not Track and `localStorage['pm'].analytics === false`
suppress it entirely. Cloudflare Web Analytics is cookieless and its beacon does
not use cookies or localStorage.

`npm run build` prints one line per resolved value, so the deploy log says which
providers shipped: `config: analytics on (G-…, Cloudflare Web Analytics)`,
`config: analytics on (Cloudflare Web Analytics)`, or `config: analytics off`.

### 3b. Contact address

`PUBLIC_CONTACT_EMAIL` is the only address on the trust pages. While it is unset
the build uses `hello@piezosphere.example` (the RFC 2606 reserved TLD, so mail can
never arrive) and prints
`WARNING contact email is the placeholder …` — the normal build **warns and does
not fail**, so a check build works. The deploy guard
(`node tools/budgets.mjs --deploy`) **does fail** when the email is unset or a
placeholder, so a deploy cannot ship a dead inbox. Set the variable before
deploying (tracked in `Docs/TODO.md`).

### 3c. Cloudflare Pages environment variables

The `_headers` file is generated by the build (`tools/headers.mjs`, wired as
`postbuild`), and `postbuild` also stamps the service-worker cache version with
`tools/sw.mjs`, so Pages needs no header/worker configuration of its own. If you
ever build on Pages instead of uploading `portal/dist` from CI, set the same four
`PUBLIC_*` variables under Workers & Pages → `piezosphere-music` → Settings →
Environment variables → Production, because the generated policy is only as good
as the build inputs.

## 4. What CI does on `main`

The `build` job runs the static gates; `lighthouse` and `e2e` run off it; on
`main` only, `deploy` runs after all three.

`build`:

1. checkout + Node 22 setup (`package.json` requires `>=22.13`; `.nvmrc` pins
   22.13) and `npm ci --ignore-scripts`
2. install ffmpeg when missing (needed by the music/loudness suite)
3. `npm run typecheck` (`tsc` + `astro check`) `&& npm run lint && npm run check:names && npm run check:embeds && npm run check:covers`
4. `npm run build` — `prebuild` emits the theme boot script and copies Walzer's
   notices and licence into the public tree; `postbuild` prints the resolved
   config, writes `portal/dist/_headers`, and stamps `portal/dist/sw.js` with a
   build-specific cache version
5. `npm test` (build-dependent gates read `portal/dist`, so the suite runs after
   the build rather than silently skipping on a clean checkout)
6. `npm run check:budgets` (the tree that is about to ship; it also fails if
   `_headers`, `robots.txt`, `sitemap.xml` or the Open Graph card is missing, if a
   built page has no `Cache-Control` rule, if a security header is missing, or if
   a page has no canonical/og:title)
7. upload `portal/dist` as a build artifact

`lighthouse` (SPEC §4): rebuild, then `npm run check:lighthouse`, which serves
`portal/dist` on 127.0.0.1:4382 with `tools/serve.mjs` (applying the generated
global CSP/security headers) and asserts `lighthouserc.cjs`: performance >= 0.90,
accessibility >= 0.95, LCP <= 2500 ms, CLS <= 0.05 and TBT <= 200 ms are errors;
best-practices and SEO >= 0.90 are warnings. `.lighthouseci/` (HTML + JSON report
per URL) is uploaded as an artifact even when the job fails. `SKIP_LIGHTHOUSE=1`
is the only skip, and it prints a line.

`e2e`: `npx playwright install --with-deps chromium`, then `npm run test:e2e`
against `tools/serve.mjs` on 127.0.0.1:4381. Its global setup builds
`portal/dist` for that origin and writes silent 128 kbps mp3 stand-ins of the
catalog durations into the gitignored `portal/dist/audio/` (the runner image
ships ffmpeg), so the player specs decode, seek and survive a ClientRouter
navigation on real audio. The suite includes the PWA specs (offline shell,
cached CSS/JS, localized offline fallback, audio Range 206, JSON not cached) and
the analytics-on pass. On failure the Playwright report is uploaded.

`deploy` (runs only on `main` and only when the Cloudflare secrets exist):

1. checkout + Node 22 setup + `npm ci --ignore-scripts`
2. rebuild the deploy tree with the production `PUBLIC_*` variables (the build
   artifact from the check job must not be what ships)
3. `npm run check:budgets` against the deploy tree
4. if either Cloudflare secret is missing, print the skip line and exit 0
5. `node tools/budgets.mjs --deploy` — rejects non-https/loopback origins, a
   placeholder/unset contact email, and any built file still mentioning a loopback
   host
6. `npx --no-install wrangler pages deploy portal/dist --project-name piezosphere-music`

After the deploy job succeeds, verify the upload actually landed (new deployment
in `wrangler pages deployment list --project-name piezosphere-music` or the
Cloudflare dashboard, then fetch the deployed URL). A green deploy step without
this check does not prove the edge serves the new tree.

## 5. First deploy check

```bash
npm run build && npm run check:budgets
npm run serve                       # http://127.0.0.1:4321
```

Then verify on the deployed URL: the home page renders the hero Play song,
search, mood rails, desktop sidebar / mobile bottom tabs, a track page plays from
R2, the mini-player appears after the first Play, navigation to another page does
not stop the audio (ADR-009; iPhone Safari may stop it), localized routes (e.g.
`/hi/`, `/ar/`) render with `lang`/`dir`, and `/credits`, `/takedown`, `/privacy`
load. The local preview applies the generated global CSP/security headers, so
browser console CSP violations should already be zero before deploy.

PWA/offline:

```bash
# /sw.js must revalidate and carry the stamped cache version (not a placeholder)
curl -sI https://<domain>/sw.js | grep -i -E 'cache-control|content-type'
curl -s  https://<domain>/sw.js | grep -E "CACHE_VERSION"
# manifest + icons
curl -sI https://<domain>/manifest.webmanifest | grep -i -E 'content-type|cache-control'
curl -sI https://<domain>/icons/icon-192.png | grep -i -E 'content-type|content-length'
```

In a browser: load `/`, let the worker activate, go offline, reload `/` (styled
and theme toggle works), then navigate to an unvisited localized route such as
`/hi/settings/` and confirm it falls back to the `hi` home shell.

Headers and crawler files, straight from the edge:

```bash
curl -sI https://<domain>/ | grep -i -E 'content-security-policy|strict-transport-security|cache-control|permissions-policy|referrer-policy|x-content-type-options'
curl -sI https://<domain>/fonts/inter-var-subset.woff2 | grep -i cache-control   # day revalidate, not immutable
curl -sI https://<domain>/_headers | grep -i cache-control                      # no-store
curl -s  https://<domain>/robots.txt
curl -s  https://<domain>/sitemap.xml | head
curl -sI https://<domain>/og/track-<slug>.png | grep -i content-type            # image/png
```

Confirm HSTS (`max-age=31536000; includeSubDomains`), the strict CSP (no
`unsafe-inline`), and that `/fonts/*` revalidates daily rather than immutable.
Submit `https://<domain>/sitemap.xml` to Search Console once the domain is final
(SPEC §12 M5).

## 6. Rollback

Pages keeps every deployment. Cloudflare dashboard → the project → Deployments →
pick the previous one → *Rollback*. Nothing else has to change; the audio bucket
is versioned by filename, so an older build still points at files that exist.
The previous deployment's service worker/cache version is its own
`piezosphere-shell-*` cache; the older tree's `sw.js` will reclaim and prune newer
caches when it activates.
