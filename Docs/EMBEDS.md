# Embeds

How a third-party track gets onto this site, and why the mechanism is so
suspicious of itself. Authority: `Docs/SPEC.md` §6 and §8, `Docs/DECISIONS.md`
ADR-011, `Docs/DESIGN.md` §5.

An embed exists so the catalog is not limited to what Walzer can render. It is
also the one place where a page loads code and cookies from somebody else, and the
one place where "can we legally put an ad next to this" stops being our decision.
The mechanism is therefore built around two rules: **nothing third-party happens
before a tap**, and **no provider ships without a dated terms check**.

## What may never be embedded

From SPEC §8, unchanged by any provider's terms:

- uploaded or ripped commercial songs, whoever uploaded them;
- Creative Commons tracks marked non-commercial (`-NC`), because the site runs ads;
- anything whose provider is not in `content/providers.json`, or whose
  `adsAllowed` is not `true`;
- a provider whose terms page was last read more than 365 days ago.

If a provider's terms say "no ads beside the player", that provider is out, even if
its player is technically embeddable. Mixcloud is currently in that bucket. A
provider we have not read at all is `"unverified"`, which is also a no.

## Step by step: adding an embed track

1. **Check the provider's terms yourself**, on a page you can cite. The question is
   not "does an embed player exist" (most have one) but "may this player sit on a
   page that shows ads". Record the answer in `content/providers.json`:

   ```json
   {
     "id": "provider-id",
     "name": "Provider Name",
     "termsUrl": "https://provider.example/terms",
     "checkedOn": "2026-12-14",
     "adsAllowed": "unverified",
     "notes": "What you read, what it says about ads, what is still unclear, and that the owner must confirm before use."
   }
   ```

   `adsAllowed` is `true`, `false` or `"unverified"` — nothing else. `"unverified"`
   is the honest default and the gate treats it as a failure the moment a track
   uses it. `id` is a lowercase slug, because a track references the provider by
   id, not by display name.

2. **Write the track** in `content/tracks/<slug>.json` with `kind: "embed"` and no
   `audio`, no `songSource`:

   ```json
   {
     "id": "pm-0006",
     "slug": "borrowed-light",
     "title": "Borrowed Light",
     "mood": "chill",
     "language": "en",
     "tags": ["ambient"],
     "durationSec": 240,
     "kind": "embed",
     "embed": {
       "provider": "provider-id",
       "url": "https://provider.example/embed/track/123"
     },
     "license": {
       "type": "embedded under the provider's terms; see content/providers.json",
       "sourceUrl": "https://provider.example/terms",
       "checkedOn": "2026-12-14"
     },
     "aiLabel": false,
     "createdOn": "2026-12-14"
   }
   ```

   Rules the schema enforces: `embed.url` must be `https` (an http player is mixed
   content on the https site and would ship as a facade that never loads), the
   provider must be an id (`^[a-z0-9][a-z0-9-]{1,31}$`), and an embed track may
   carry neither `audio` nor `songSource`. `aiLabel` is `false` for a track
   somebody else made — the chip is a claim about who composed it.

3. **Run the gates.** `npm run check:embeds` refuses the track unless the provider
   exists, is `adsAllowed: true`, and was checked within 365 days. It is wired into
   CI after `check:names`, so the track cannot land before the ledger row does.

4. **Build and look.** The track page renders `EmbedFacade` instead of the
   transport. The picture is the sleeve; the Play button says "Play" and its
   accessible name is "Play <title> on <Provider>". Nothing is downloaded from the
   provider until that button is tapped.

## Why the facade exists

- **Cost.** A third-party iframe is somebody else's JavaScript, fonts, images and
  cookies, usually several hundred KB, and it lands before anybody asked to play
  anything. The Lighthouse >= 90 gate (SPEC §4) does not survive a few of those on
  one page.
- **Privacy.** SPEC §9: no third-party script before the first tap on Play. A
  facade makes that literal, not aspirational — the initial HTML of a track page
  contains no `<iframe>` at all (`tests/embeds.test.ts` asserts it), and the URL
  sits in a `data-url` attribute until the tap.
- **Consent.** Tapping Play is the reader choosing to load that provider, so the
  cookies and requests that follow are the result of a deliberate action.
- **Failure.** If the player never loads, the status line says so in the DESIGN §8
  voice and the Play button comes back, so a retry is one tap away.

`portal/src/components/EmbedFacade.astro` renders the shell; `portal/src/scripts/embed.ts`
creates the iframe on tap with `loading="lazy"`, a `title` naming the track and the
provider, `referrerpolicy="strict-origin-when-cross-origin"` and a narrow `allow`
list (`autoplay; encrypted-media; fullscreen; picture-in-picture`). There is no
`sandbox`: providers need scripts and their own storage, and a sandbox that allows
both is not a boundary. The boundary is the tap and the server-rendered HTML.

Motion: the facade has no animation of its own. The spinning disc belongs to the
persistent player's now-playing screen; an embed track never mounts it, and every
transition in the design system is disabled under `prefers-reduced-motion` by
`portal/src/styles/base.css`.

## Known limits

- **No playback state.** The persistent player (`ADR-009`) knows nothing about
  embeds, on purpose: an embed plays inside the iframe, so the mini-player does not
  appear and lock-screen controls do not apply. Related rails still work for both
  kinds, and an embed card in a rail says "Open" instead of playing in place.
- **No duration check.** `durationSec` is author-supplied; nothing probes the
  provider. Keep it honest, it is shown in the metadata and used by related rails.
- **The ledger is only as good as its last read.** 365 days is a staleness gate,
  not a promise that a provider has not changed its terms since yesterday.
- **Provider changes are the owner's call.** If every provider ends up
  `"unverified"`, that is a decision about the site's risk, not a bug in the gate.
