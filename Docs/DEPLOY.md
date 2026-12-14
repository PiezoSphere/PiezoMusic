# DEPLOY — one-time setup

The site is a static directory (`portal/dist`) uploaded to Cloudflare Pages by
the `deploy` job in `.github/workflows/ci.yml`. Audio is not uploaded with it:
mp3s live in an R2 bucket served from its own origin, and the pages only carry
its URL.

Nothing below is needed to develop locally; `npm run build` works offline.

## 1. R2 bucket for audio

1. Cloudflare dashboard → R2 → create a bucket, e.g. `pochimusic-audio`.
2. Give it a public hostname (R2 → the bucket → Settings → Custom domain), e.g.
   `audio.<your-domain>`. The free `r2.dev` hostname is fine for a check deploy
   but is rate-limited and not for production.
3. Upload files flat: `<slug>.mp3` at the bucket root, matching
   `content/tracks/<slug>.json`. 128 kbps mp3, about 3 MB per 3 minutes
   (ADR-002).
4. No CORS rule is needed for plain `<audio src>` playback. Add one only if a
   future feature reads the bytes with `fetch`.

## 2. Pages project

1. Cloudflare dashboard → Workers & Pages → create a Pages project named
   `pochimusic-portal` (Direct Upload — no Git integration; CI uploads).
2. The project needs no build command and no output directory: CI uploads the
   already-built `portal/dist`.

## 3. GitHub secrets and variables

Repository → Settings → Secrets and variables.

Secrets (deploy only; the job skips itself when the token is absent):

| Name | What |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | API token with the *Cloudflare Pages: Edit* permission for this account |
| `CLOUDFLARE_ACCOUNT_ID` | account id from the dashboard URL |

Variables (also used by the check build, so a build without them is still
valid — it just points at loopback):

| Name | Example | Used for |
| --- | --- | --- |
| `PUBLIC_SITE_ORIGIN` | `https://pochimusic.com` | canonical URLs, `og:url` |
| `PUBLIC_AUDIO_ORIGIN` | `https://audio.pochimusic.com/audio` | `<audio src>` and Media Session |

`PUBLIC_AUDIO_ORIGIN` must be the origin **including** the `/audio` path prefix
if the bucket is served at a subpath; pages append `/<slug>.mp3` to it.

## 4. What CI does on `main`

The `build` job runs the static gates, then three jobs run off it: `lighthouse`,
`e2e`, and (on `main` only) `deploy`.

`build`:

1. `npm ci --ignore-scripts`
2. `npm run typecheck` (`tsc` + `astro check`) `&& npm run lint && npm test && npm run check:names && npm run check:embeds`
3. `npm run build`
4. `npm run check:budgets` (the tree that is about to ship)
5. upload `portal/dist` as a build artifact

`lighthouse` (SPEC §4): rebuild, then `npm run check:lighthouse`, which serves
`portal/dist` on 127.0.0.1:4382 with `tools/serve.mjs` and asserts
`lighthouserc.cjs`: performance >= 0.90, accessibility >= 0.95, LCP <= 2500 ms,
CLS <= 0.05 and TBT <= 200 ms are errors; best-practices and SEO >= 0.90 are
warnings. `.lighthouseci/` (HTML + JSON report per URL) is uploaded as an
artifact even when the job fails. `SKIP_LIGHTHOUSE=1` is the only skip, and it
prints a line.

`e2e`: `npx playwright install --with-deps chromium`, then `npm run test:e2e`
against `tools/serve.mjs` on 127.0.0.1:4381. Its global setup builds
`portal/dist` for that origin and writes silent 128 kbps mp3 stand-ins of the
catalog durations into the gitignored `portal/dist/audio/` (the runner image
ships ffmpeg), so the player specs decode, seek and survive a ClientRouter
navigation on real audio. On failure the Playwright report is uploaded.

`deploy`:

1. `npx --no-install wrangler pages deploy portal/dist --project-name pochimusic-portal`

The deploy job runs only on `main` and only when `CLOUDFLARE_API_TOKEN` exists,
so a fork or a PR never publishes.

## 5. First deploy check

```bash
npm run build && npm run check:budgets
npm run serve                       # http://127.0.0.1:4321
```

Then verify on the deployed URL: the home page renders three mood rails, a track
page plays, the mini-player appears after the first Play, navigation to another
page does not stop the audio (ADR-009; iPhone Safari may stop it), and
`/credits`, `/takedown`, `/privacy` load.

## 6. Rollback

Pages keeps every deployment. Cloudflare dashboard → the project → Deployments →
pick the previous one → *Rollback*. Nothing else has to change; the audio bucket
is versioned by filename, so an older build still points at files that exist.
