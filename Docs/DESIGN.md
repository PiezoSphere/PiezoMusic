# DESIGN: Music portal

Base: the same visual family as the ancestor portal (cream paper, sun accent, heavy display type, pastel sticker cards, light/dark toggle, ALL-CAPS chips, numbered eyebrow). The music variation changes the objects (sleeves, discs, tape), the colour logic (one pastel per mood) and the signature moment (the spinning disc).

IMPORTANT — the ancestor is PochiGameNext, and it has already won (ADR-013). The token values in §2–§4 are the ancestor's *shipped* values, not proposals: `portal/src/styles/tokens.css` is the authority and this document restates it. ADR-013 also deleted three rules this document used to carry (a 3px hard drop shadow, a 2px `--ink` outline on card bodies, and a ±1.5° tilt alternating down a row); where the two disagree, the code and the ADR are right and this file is the stale artifact. Only the music-specific tokens (mood tints, `--vinyl`, `--disc-spin`, `--track-bg`) are new.

## 1. Principles
1. One memorable thing: the now-playing disc. Everything else stays quiet and consistent.
2. Cards are stickers, and on this site a sticker is a record sleeve.
3. Mood is the colour system. Each mood owns one pastel, used on its cards, chips and the now-playing screen.
4. Thumb first: the player lives at the bottom of the screen.
5. Structure carries information: the numbered eyebrow is the track's real position in its row.

## 2. Colour tokens (the ancestor's values)

Shared palette, verbatim from the ancestor (`tokens.css`):

| Token | Light | Dark | Use |
|---|---|---|---|
| `--paper` | `#FFF4E6` | `#17130F` | Page background |
| `--ink` | `#221B16` | `#FFF1E0` | Text, outlines |
| `--sun` | `#FFC84A` | `#FFC84A` | Accent, primary button, progress fill |
| `--sun-ink` | `#221B16` | `#221B16` | Text on `--sun` |
| `--card` | `#FFF9F0` | `#1F1A16` | Header pill, search field, mini-player, empty-state box |
| `--muted` | `#5A4A3A` | `#D8C6AF` | Secondary text |
| `--hairline` | `rgba(34,27,22,.18)` | `rgba(255,241,224,.22)` | Dividers only — it measures 1.44:1 and is not a UI boundary |
| `--focus` | `#221B16` | `#FFC84A` | The 3px focus ring |

**Mood is the colour system.** Eight light tints, one per mood:

| Mood | Light | Dark | | Mood | Light | Dark |
|---|---|---|---|---|---|---|
| `--mood-chill` | `#BFE0F5` | `#424647` | | `--mood-workout` | `#FFD0B8` | `#5D4C43` |
| `--mood-focus` | `#D9CCF5` | `#524B53` | | `--mood-festive` | `#F6B8A0` | `#4E3D34` |
| `--mood-happy` | `#FFE08A` | `#504630` | | `--mood-sleep` | `#BFE8D2` | `#4B534A` |
| `--mood-romantic` | `#F8C8D8` | `#4F4041` | | `--mood-sad` | `#C9D4E0` | `#575759` |

Rules:
- Text on a mood fill is always `--ink`: measured 9.93:1 at the worst light tint (`festive`) and 6.49:1 at the worst dark one (`sad`), so the rule clears 4.5:1 in both themes. (These are re-measured WCAG relative-luminance ratios; the earlier 13.17/7.59 pair came from a hand calculation that skipped the darker tints.)
- Dark tints are derived, not invented (ADR-014): 22% of the light tint over `#1F1A16`, then each mood's contribution scaled by the smallest factor that keeps it ≥9 per channel from every mood already accepted, because a flat 22% collapsed all eight into one grey band. A unit test re-checks the separation.
- The eight dark tints are still near-black greys, so in dark mode the mood also rides on an edge: a chip's border is drawn in the mood's **light** tint (`--mood-disc-*`). A mood's chip and its cover art are then the same colour in both themes.
- `--mood-disc-*` (the light tint, kept unthemed) is what the record label and the dark chip border use, and it is the one place a mood colour is allowed to be bright in dark mode.
- A record is black in both themes: `--vinyl #221B16` and `--vinyl-groove rgba(255,244,230,.4)` do not follow `--ink`. A `--ink` disc outline turned the record cream in dark mode.
- `--track-bg` is the scrubber's groove: `color-mix(in srgb, var(--ink) 55%, var(--paper))` in light (3.74:1) and 60% over `--card` in dark (6.32:1, measured the same way — the 6.77 this file used to claim was never true of those two mixes). `--hairline` was 1.44:1 and too faint for a control the reader is meant to grab.
- A mood colour never appears without its mood name next to it (chips, eyebrows, the now-playing stage). Light/dark persists in the browser only.

## 3. Type

The scale is the ancestor's eight steps (ADR-036), adopted whole because it is the one place the two portals were both wrong: this document's 40/24/16/12 was a four-step wardrobe for a seven-role page.

| Step | 390 | 768 | 1280 | Line-height | Weight | Tracking | Family | Roles here |
|---|---|---|---|---|---|---|---|---|
| `--type-display-1` | 40 | 69 | 112 | 1.02 | 400 | −0.03em | Archivo Black | not used in v1 (home h1 is step 2) |
| `--type-display-2` | 32 | 53.8 | 64 | 1.02 | 400 | −0.03em | Archivo Black | page h1, the track title |
| `--type-display-3` | 24 | 30.7 | 36 | 1.1 | 400 | −0.02em | Archivo Black | section h2 (rail headings, "Related") |
| `--type-numeral` | 32 | 32 | 48 | 1.05 | 400 | −0.02em | Archivo Black | spare (no score on this portal) |
| `--type-heading` | 20 | 20 | 20 | 1.35 | 600 | −0.01em | Inter | prose h2 |
| `--type-body` | 16 | 16 | 16 | 1.5–1.6 | 400 | 0 | Inter | ledes, prose, buttons, sleeves' titles |
| `--type-meta` | 14 | 14 | 14 | 1.3 | 600 | 0 | Inter | hint line, scrubber clock, footer links |
| `--type-label` | 12 | 12 | 12 | 1.2 | 700 | 0.08em UPPER | Inter | eyebrow, chips, ad label, footer legal |
| `--type-label-mini` | 11 | 11 | 11 | 1.2 | 700 | 0.06em UPPER | Inter | pill chips and pill badges (sleeve duration, ad label), the mini-player's mood line |

Rules that travel with it:
- **Archivo Black is display-only, always 400, and never set below 24px.** It never carries a text role. No synthesised bold: `font-synthesis: none`.
- **The track title is step 2, not a section heading.** A track's own name must be the largest thing on its page: it is ≥1.33× the section h2 at every width (32 vs 24 at 360, 53.8 vs 30.7 at 768, 64 vs 36 at 1280).
- **Measure is a token in `em`, never `ch`**: `--measure-prose: 30em`, `--measure-hint: 28em`. In these faces `ch` is the advance of "0", so a `ch` measure silently renders 20–25% longer lines than the number claims.
- **Weight is meaning**: 400 body and display, 600 meta and headings, 700 labels, titles and buttons. Nothing above 700 ships.
- **ALL CAPS belongs to chips and the eyebrow** (via `text-transform`) on the English root, never to sentence case in a `<p>`. Localized routes use natural-case labels/prose; the shipped locale CSS disables uppercase for non-English locales (ADR-023).
- Nothing in the reading column falls below the `--type-label` step: a 17px lede and an 11px footer sentence were both off this scale.
- No new regional script webfont in Phase 1 (ADR-023): English root keeps the existing self-hosted subsets, non-Latin locales use system font fallback (raw font budget 60 KB, already about 49 KB; no new webfonts), and localized pages display the localized language name from `languageName` rather than an ALL-CAPS code. `titleLocal` stays optional in the schema and remains unrendered — there is no local-title line under a track title, and track titles/tags stay untranslated. Trust/legal pages stay English-only in Phase 1.

## 4. Shape and surface

- Radii: `--radius-card: 20px` (sleeves, cards, empty states), `--radius-thumb: 14px` (the sleeve art inside a card), `--radius-stage: 24px` (the now-playing stage), `--radius-pill: 999px` (header bar, buttons, chips, scrubber).
- **No box shadows and no gradients anywhere.** Depth is not faked: the only "lift" is 2px of `translateY` on a hovered card, and only under `(pointer: fine)`.
- **No ink outline on a card body.** A sticker is flat colour on paper: the sleeve art carries the ancestor's 3px **white** edge instead, and the two pills sit on top of it with a 2px ink outline of their own.
- Outlines that do exist: 2px `--ink` on the header pill, buttons, chips, the search field, the stage-close button, the empty-state box, the ad slot (dashed) and the mini-player's top edge. `--hairline` is a divider (1.44:1), never a box boundary.
- **Tilt is ±1° and comes from the card's position, not from a hash**: adjacent cards lean opposite ways (`index % 2`: −1° / +1°), and there is no 0° class, because a card on 0° is a card where the device has disappeared. A card straightens and lifts 2px on hover/focus. Never animated.
- Focus: 3px `--focus` at 2px offset on everything focusable; tap targets ≥44px.
- The disc is the one object that gets detail: 3px groove edge, two groove rings, a mood-tinted label, a spindle hole and one off-centre pressing mark (the mark is what makes the rotation visible).

## 5. Components
- Sleeve card: square cover in the mood pastel — an illustrated `covers/<slug>.webp` when that track has one (ADR-021), otherwise a seeded composition generated at build time (SVG; 194 distinct shape sequences per 1000 slugs) — the card plate in the same mood colour, eyebrow = the position in its row (`01`, `02`, …), title, duration chip. Both sources are square, 3px white edge (one `--sleeve-edge` token, white in both themes) and reach the mood from the same token as the card, so an illustrated sleeve and a generated one are interchangeable on a rail. The mood is printed in the eyebrow only where the mood is genuinely new information: the mixed-mood Related rail on a track page (`HAPPY / 02`). Inside a mood rail or a mood grid the section heading already says it. Tap plays. No hover-only affordances.
- Mood chip: pill, mood pastel, mood name always next to its colour. English root keeps the ALL-CAPS labels from `shared/tracks.ts`; Phase 1 localized routes print natural-case localized labels from `shared/i18n/moods.ts` (locale CSS disables uppercase for non-English locales), never a mood colour without its name (ADR-023). The chip visual language now lives in the desktop mood sidebar rather than a horizontal home row.
- Rail: horizontal scroll, snap, 12px peek of the next card so scrolling is obvious.
- Mini-player (sticky, bottom, 64px): sleeve thumbnail, title, Play/Pause, Next, a thick `--sun` progress bar on its top edge, over a `--track-bg` groove so the unfilled part is still visible at >= 3:1. Tap the body to open the full screen.
- Now-playing screen: sleeve on the left, a larger vinyl disc overlapping its right edge (the disc is 62% of the stage, inset 4% from the stage edge, with the sleeve 53%; 66–69% of the disc face stays visible and the whole label clears the sleeve). While playing, the disc turns at 33⅓ rpm — one turn in 4 s (`--disc-spin`), transform only, `linear`, so the off-centre mark can be seen moving. Paused: still, and the angle is kept. Below: title, mood chip, scrubber, Play/Pause, Previous, Next, Fullscreen. "Related songs" rail underneath.
- Equalizer: four bars on the playing card and in the mini-player, animated with transform only, static when paused or when reduced motion is on.
- Ad slot: a quiet dashed bordered rectangle labelled with a small "Ad" chip and (while reserved) a muted note, a fixed reserved height (`height`, not `min-height`, so a filled slot clips instead of moving the page), one on every page below the content it belongs to - the rails on home, the grid on a mood page, the related rail on a track page, the prose on the trust pages and the empty-state box on the 404 - and never above the fold. It is markup only: no request, no script.
- Embed facade: the sleeve with a Play button; the iframe loads only after the tap.
- Navigation shell: persistent desktop mood sidebar (≥1024) with all-moods link, populated mood links (possibly pips/arrows and tinted chips, 44px targets) and Browse/Settings links; mobile bottom tab bar with Home, Browse, Search (`/?focus=search`) and Settings; breadcrumbs (Home > Mood > Track) on mood/track pages; server-rendered language switcher (`<details>`, no JS needed, preserves equivalent path/query/hash and shows the English-only notice on trust pages).
- PWA install metadata: manifest, 192/512/maskable/apple-touch icons and root service worker. Offline navigation falls back locale-aware to the cached `/<prefix>/` home shell then `/`; the shell's CSS/JS/fonts are precached so offline pages remain styled and the theme toggle works.
- Search results: the rail area is replaced by a plain list of rows (title, then mood and duration), one link per track. Arrow keys highlight a row with the sun fill, `Enter` opens it, `Esc` returns to the rails. No new visual language: same chips, same ink, same flat fills.

## 6. Layout (mobile first, 360 px baseline)
```
HOME (mobile)                 TRACK (mobile)
+------------------------+    +------------------------+
| LOGO      [lang] [moon]|    | <       [lang] [moon]|
| Eyebrow                |    | Home / Mood / Title    |
| Home h1                |    |   +----------+         |
| [sleeve] Featured      |    |   |  sleeve  |)) disc  |
|   Play song             |    |   +----------+         |
| [ Search songs...    ] |    | Title                  |
| CHILL                  |    | [CHILL]  3:12          |
| [sl][sl][sl]>          |    | Instrumental, in ...   |
| FOCUS                  |    | ====o----------        |
| [sl][sl][sl]>          |    | [<<] [ PLAY ] [>>] [FS]|
| ...                    |    | Related                |
| [ mini-player        ] |    | [sl][sl][sl]>          |
| [Home][Browse][Q][Set] |    | [ad slot, reserved]    |
+------------------------+    | [ mini-player        ] |
                              | [Home][Browse][Q][Set] |
                              +------------------------+
```
The home page has no horizontal mood-chip row: mood navigation lives in the desktop sidebar, the mobile bottom tabs, and the `/browse/` directory. The language switcher sits in the header; breadcrumbs sit above mood/track content.

Alignment: left aligned text, centred only for the now-playing column and its transport controls.

Desktop (≥1024) — the two-column rule this section always promised, now shipped:
- A **persistent left mood sidebar** shows the all-music total, every populated mood (tinted sidebar chips with counts, current page marked) and Browse/Settings links; the mobile bottom tab bar is hidden.
- Home is a **two-column grid of mood rails**. A full-width rail holding one or two sleeves left 58–63% of the row empty; half-width rails with cards that grow to fill them leave less than one card of dead space.
- A **related rail is four columns** of equal width, so the row fills the 1200px wrap exactly (no dead space at 1280).
- The **header pill stops at 720px** and centres; the **scrubber stops at 520–560px** and shares the transport's centre axis, instead of spanning the whole page.
- The **track page is one centred column** at every width (420px under 1024, 520px above it): the title's left edge is the stage's left edge, so a title can never left-align against a centred stage.
- The rails keep their mobile behaviour below 1024: horizontal scroll with a 12px peek.

## 7. Motion
- Allowed: the disc spin and equalizer bars (answer the Play tap), the mini-player sliding up once on first play, the progress bar.
- Not allowed: entrance animations on sections, hover transitions on every card, parallax, autoplaying anything.
- `prefers-reduced-motion`: disc and bars stay still, mini-player appears without sliding.

## 8. Voice and copy
Plain verbs, active voice, sentence case. Buttons say what happens: "Play", "Next", "Fullscreen", "Close".

Copy shapes that were fixed and must not come back:
- The track hint is one sentence: `Instrumental, in English. Tagged lofi, rain and swung.` (embed: `Plays in an embedded player, in English. Tagged …`). The language is an English name from a small code→name map, never the raw tag in caps. No `tags:` field names, no `·` separators, no ALL-CAPS language codes, and no third duration — the duration is already a chip above it.
- Ledes are sentences, not templates, and the home lede avoids catalog counts so it does not age as tracks are added: `2 tracks. Chill is one of eight moods; pick another any time.` and `Music sorted by how you feel, not by who made it. Tap a sleeve and it plays on this page. Nothing starts on its own.`
- A list inside a sentence is written as one: `a, b and c` (never `a, b, c`). Tracks made by agents show a small "AI-composed" chip. Errors say what failed and what to do: "This song didn't load. Check your connection, then tap Play." Empty search: "No songs match that. Try a mood instead."

## 9. Quality floor
- Tap targets >= 44 px. Visible focus ring: 3px `--focus` at 2px offset (`--ink` in light, `--sun` in dark).
- Contrast >= 4.5:1 for text in both themes, and >= 3:1 for UI boundaries (the scrubber track is the one that used to fail). Lock-screen metadata (title, mood, cover) set through Media Session.
- No layout shift from the ad slot, fonts or covers.

## 10. Never do
- No autoplay, no interstitials, no sticky video ads, no sound effects on UI taps.
- No fullscreen takeover without a tap.
- No stock photos of musicians or fake artist names on agent-composed tracks.
- No mood colour without its mood name.
- No decorative gradients or soft grey shadows.

## 11. Variations to test later (not in v1)
- A local-only "stickers collected" shelf (favourites kept in the browser, no login).
- A calm-to-energetic slider on the now-playing screen if the live intensity mode is built.
