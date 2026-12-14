# DESIGN: Music portal

Base: the same visual family as PochiGames (cream paper, yellow accent, heavy bold type, pastel sticker cards, light/dark toggle, ALL-CAPS chips, numbered eyebrow). The music variation changes the objects (sleeves, discs, tape), the colour logic (one pastel per mood) and the signature moment (the spinning disc).

IMPORTANT: token values below are PROPOSED from the PochiGames look. If PochiGames' DESIGN.md differs, its values win for every shared token (cream, yellow, ink, radius, border, shadow, type family). Only the music-specific tokens are new.

## 1. Principles
1. One memorable thing: the now-playing disc. Everything else stays quiet and consistent.
2. Cards are stickers, and on this site a sticker is a record sleeve.
3. Mood is the colour system. Each mood owns one pastel, used on its cards, chips and the now-playing screen.
4. Thumb first: the player lives at the bottom of the screen.
5. Structure carries information: the numbered eyebrow is the track's real position in its row.

## 2. Colour tokens (proposed)
| Token | Light | Dark | Use |
|---|---|---|---|
| `--paper` | #FFF4DC | #1D1A16 | Page background |
| `--ink` | #1F1B16 | #FFF4DC | Text, outlines |
| `--yellow` | #FFC72C | #FFC72C | Accent, progress bar, primary button |
| `--surface` | #FFFFFF | #2A2621 | Player bar, sheets |
| `--mood-chill` | #BFE0F5 | #35566B | Sky |
| `--mood-focus` | #D9CCF5 | #4A3F73 | Lilac |
| `--mood-happy` | #FFE08A | #7A5F12 | Butter |
| `--mood-romantic` | #F8C8D8 | #7A3550 | Rose |
| `--mood-sad` | #C9D4E0 | #3B4756 | Slate |
| `--mood-workout` | #FFD0B8 | #7A3F22 | Peach |
| `--mood-festive` | #F6B8A0 | #7A3225 | Coral |
| `--mood-sleep` | #BFE8D2 | #2F5A47 | Mint |

Rules: text on a mood fill is always `--ink` (check contrast >= 4.5:1 in both themes). A mood colour never appears without its mood name next to it. Light/dark toggle persists in the browser only.

## 3. Type
- Display and UI: the same heavy family PochiGames uses. Body: the same body family.
- Regional script: Noto Sans for the second language, bold weight for display, self-hosted and subset, `font-display: swap`, line-height 1.5 (scripts need more air). **Not in v1**: the launch language is English (ADR-017), so no regional face ships and English is set in the UI families above. This is the shape a second language would take.
- Scale (mobile): display 40/44, title 24/28, body 16/24, chip 12/16 (ALL-CAPS, +4% tracking). Max line length 60 characters.
- ALL-CAPS only for chips and the eyebrow, as in PochiGames. Everything else is sentence case.

## 4. Shape and surface
- Radius: 16px sleeves, 8px small controls, pill chips.
- Outline: 2px `--ink` on every sticker.
- Shadow: one hard offset (3px 3px 0 `--ink`), no soft shadows.
- Sleeves tilt by a fixed -1.5 / +1.5 degrees alternating along a row (static, never animated).

## 5. Components
- Sleeve card: square cover in the mood pastel with a seeded pattern (generated SVG, no image files), eyebrow `CHILL / 01` (mood / position in this row), title, duration chip. Tap plays. No hover-only affordances.
- Mood chip: pill, mood pastel, ALL-CAPS label — English in v1 (ADR-017); a second launch language would put its script here with the English key as a hidden accessible name.
- Rail: horizontal scroll, snap, 12px peek of the next card so scrolling is obvious.
- Mini-player (sticky, bottom, 64px): sleeve thumbnail, title, Play/Pause, Next, a thick `--yellow` progress bar on its top edge. Tap the body to open the full screen.
- Now-playing screen: large sleeve with a vinyl disc partly behind it. While playing, the disc rotates slowly (transform only). Paused: still. Below: title, mood chip, scrubber, Play/Pause, Previous, Next, Fullscreen. "Related songs" rail underneath.
- Equalizer: four bars on the playing card and in the mini-player, animated with transform only, static when paused or when reduced motion is on.
- Ad slot: a quiet bordered rectangle labelled with a small "Ad" chip, fixed reserved height, only below the related rail, never above the fold.
- Embed facade: the sleeve with a Play button; the iframe loads only after the tap.
- Search results: the rail area is replaced by a plain list of rows (title, then mood and duration), one link per track. Arrow keys highlight a row with the sun fill, `Enter` opens it, `Esc` returns to the rails. No new visual language: same chips, same ink, same flat fills.

## 6. Layout (mobile first, 360 px baseline)
```
HOME                          TRACK
+------------------------+    +------------------------+
| LOGO        [Aa] [moon]|    | <            [Aa][moon]|
| [ Search songs...    ] |    |   +----------+         |
| MOODS  (chips, scroll) |    |   |  sleeve  |)) disc  |
| CHILL                  |    |   +----------+         |
| [sl][sl][sl]>          |    | Title (local script)   |
| FOCUS                  |    | [CHILL]  3:12          |
| [sl][sl][sl]>          |    | ====o----------        |
| ...                    |    | [<<] [ PLAY ] [>>] [FS]|
|                        |    | Related                |
| [ mini-player        ] |    | [sl][sl][sl]>          |
+------------------------+    | [ad slot, reserved]    |
                              | [ mini-player        ] |
                              +------------------------+
```
Alignment: left aligned text, centred only for the now-playing sleeve and transport controls. Desktop: same single column up to 720 px, then a two-column home grid. No separate desktop design in v1.

## 7. Motion
- Allowed: the disc spin and equalizer bars (answer the Play tap), the mini-player sliding up once on first play, the progress bar.
- Not allowed: entrance animations on sections, hover transitions on every card, parallax, autoplaying anything.
- `prefers-reduced-motion`: disc and bars stay still, mini-player appears without sliding.

## 8. Voice and copy
Plain verbs, active voice, sentence case. Buttons say what happens: "Play", "Next", "Fullscreen", "Close". Tracks made by agents show a small "AI-composed" chip. Errors say what failed and what to do: "This song didn't load. Check your connection, then tap Play." Empty search: "No songs match that. Try a mood instead."

## 9. Quality floor
- Tap targets >= 44 px. Visible focus ring (3px `--yellow` with `--ink` outline).
- Contrast >= 4.5:1 for text in both themes. Lock-screen metadata (title, mood, cover) set through Media Session.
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
