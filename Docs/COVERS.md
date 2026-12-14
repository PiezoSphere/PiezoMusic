# Cover art direction

The 35 sleeves the player shows today are generated: `shared/cover.ts` draws a
400x400 SVG from the slug alone (DESIGN §4.5), mood tint ground, ink-outlined
shapes, one paper record. They are deterministic, weightless and on-brand, but
they are abstract - they say "chill" and say nothing about *Copper Kettle Hour*.

This file is the brief for replacing them with illustrated art. One image per
track, one shared style contract so 35 images still read as one family, and the
exact per-track scene so nothing has to be invented at generation time.

## Style contract (paste into every prompt)

> flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark

**Palette, per mood - the ground is the mood tint, everything else comes from
three colours.** Do not introduce hues outside this list; the mood tint is the
one thing that makes a cover belong to its mood page.

| Mood | Ground | Accent / line |
| :--- | :--- | :--- |
| chill | `#BFE0F5` pale sky blue | paper `#FFF4E6` · sun `#FFC84A` · ink `#221B16` |
| focus | `#D9CCF5` soft lilac | paper `#FFF4E6` · sun `#FFC84A` · ink `#221B16` |
| happy | `#FFE08A` butter yellow | paper `#FFF4E6` · sun `#FFC84A` · ink `#221B16` |
| romantic | `#F8C8D8` blush pink | paper `#FFF4E6` · sun `#FFC84A` · ink `#221B16` |
| sad | `#C9D4E0` cold grey blue | paper `#FFF4E6` · sun `#FFC84A` · ink `#221B16` |
| workout | `#FFD0B8` warm peach | paper `#FFF4E6` · sun `#FFC84A` · ink `#221B16` |
| festive | `#F6B8A0` coral terracotta | paper `#FFF4E6` · sun `#FFC84A` · ink `#221B16` |
| sleep | `#BFE8D2` mint green | paper `#FFF4E6` · sun `#FFC84A` · ink `#221B16` |

**Composition rules that come from the design system, not taste:**

- Square 1:1, subject inside a centred 80 % safe area - the card tilts ±1° and
  carries a 3px white border, so anything at the very edge gets clipped or framed
  off-centre.
- Three to five large shapes. The sleeve renders at 400 CSS px on a phone card,
  96 px in the player rail: detail finer than ~8px of a 1024px original is lost.
- No text, no letters, no numbers, no logos. The title is set in Archivo Black by
  the browser; text baked into the image would duplicate it, blur at small sizes,
  and be untranslatable.
- One `#FFC84A` sun/accent note per image at most. It is the brand's loud colour;
  two of them compete.

## Deliverables

- `covers/<slug>.webp`, 800x800, quality ~82, **<= 80 KB each**; keep the 1024 or
  2048 source PNGs on disk (not in git) for re-crops.
- Transparent or paper-coloured background is fine; the card supplies the mood
  tint behind it either way.
- Name the file exactly the track slug. The build maps slug -> `covers/<slug>.webp`
  and falls back to the generated SVG when a file is absent, so art can land one
  track at a time without breaking the build.
- `loading="lazy"` + explicit `width`/`height` are required on every one; the home
  grid must not pay for 35 images before the first paint (CLS <= 0.05, SPEC §4).

## The 35 tracks

### happy (butter yellow `#FFE08A`)

#### Bicycle Bell Parade

- slug: `bicycle-bell-parade` · 1:38 · bells, vibraphone, bouncy
- prompt: `A bicycle seen from the front-left with an oversized bell on the handlebar, ribbons streaming, concentric round sound rings radiating outward, small confetti flecks. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #FFE08A (butter yellow); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Confetti in the Kitchen

- slug: `confetti-in-the-kitchen` · 1:53 · pluck, harp, claps
- prompt: `A kitchen shelf caught mid-celebration: a burst of flat confetti shapes, a saucepan with its lid flying off, a handprint in flour on the counter. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #FFE08A (butter yellow); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Lemonade Stand

- slug: `lemonade-stand` · 1:41 · marimba, bells, bright
- prompt: `A cheerful lemonade stand with a pitcher and lemon half-slices, a striped awning, a big sun disc behind it, two empty glasses and a small stack of coins. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #FFE08A (butter yellow); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Paper Kite Morning

- slug: `paper-kite-morning` · 1:38 · morning, harp, melodic
- prompt: `One diamond kite high on a single string over low rooftops, a few flat clouds, a bright morning sun disc, birds as simple chevrons. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #FFE08A (butter yellow); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Sunday Bazaar

- slug: `sunday-bazaar` · 1:16 · bazaar, marimba, bright
- prompt: `A bazaar aisle in perspective: hanging lanterns, crates of round fruit, a striped cloth canopy, a scatter of small figures as simple flat silhouettes. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #FFE08A (butter yellow); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

### chill (pale sky blue `#BFE0F5`)

#### Copper Kettle Hour

- slug: `copper-kettle-hour` · 1:51 · lo-fi, keys, vinyl
- prompt: `A squat copper kettle on a windowsill at dusk, steam curling up into one loose spiral; one handmade ceramic mug beside it, a folded cloth. Warm interior against a cool sky. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #BFE0F5 (pale sky blue); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Dust on the Turntable

- slug: `dust-on-the-turntable` · 1:37 · lo-fi, vibraphone, crackle
- prompt: `Close crop of a record player: the platter and tonearm seen from slightly above, a vinyl record half out of its sleeve, dust motes floating in a single slanted beam of light. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #BFE0F5 (pale sky blue); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Ferry Lantern

- slug: `ferry-lantern` · 2:00 · kalimba, pluck, sub
- prompt: `A wooden pier post with a small hanging lantern glowing, still water with one long reflection, a tiny ferry silhouette far out on the horizon. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #BFE0F5 (pale sky blue); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Neon Tea House

- slug: `neon-tea-house` · 1:41 · house, night, glass
- prompt: `A small corner teahouse at night: a lit sign panel of abstract bars (no readable glyphs), a paper lantern, wet pavement with a broken reflection, one steam curl from a cup on the sill. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #BFE0F5 (pale sky blue); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Rain on the Coromandel

- slug: `rain-on-the-coromandel` · 2:00 · lofi, rain, swung
- prompt: `The corrugated edge of a roof with rain streaking off it in diagonal lines, soft hills layered behind, one open window with a curtain pulled aside. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #BFE0F5 (pale sky blue); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

### focus (soft lilac `#D9CCF5`)

#### Graph Paper Sky

- slug: `graph-paper-sky` · 1:55 · marimba, ostinato, pad
- prompt: `A horizon made of graph-paper grid; the grid squares lift off the ground and turn into flat square clouds floating up into the sky, one small sun disc. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #D9CCF5 (soft lilac); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Lamplight Index

- slug: `lamplight-index` · 1:50 · ostinato, pluck, pad
- prompt: `A desk corner: a stack of index cards with blank faces, a metal clip, an angled desk lamp, and the hard-edged triangle of lamplight it throws across the surface. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #D9CCF5 (soft lilac); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Long Division

- slug: `long-division` · 1:44 · vibraphone, modal, steady
- prompt: `Oversized vibraphone bars arranged like a staircase of steps, one hand placing a single round bead on a bar, thin resonator tubes hanging below. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #D9CCF5 (soft lilac); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Slow Current

- slug: `slow-current` · 2:55 · focus, pad, drone
- prompt: `A wide river bend seen from directly above, one long smooth curve of water, reeds and a few flat stones on the bank, a single tiny boat with a long wake. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #D9CCF5 (soft lilac); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Steady Hands

- slug: `steady-hands` · 1:55 · kalimba, ostinato, steady
- prompt: `Two hands hovering over a kalimba, tines as a row of equally spaced metal strips, one repeated dot pattern echoing the row across the background. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #D9CCF5 (soft lilac); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

### workout (warm peach `#FFD0B8`)

#### Cold Start Sprint

- slug: `cold-start-sprint` · 2:11 · driving, synth, first-run
- prompt: `Starting blocks on a track edge with one shoe toe on the line, a visible breath cloud, lane markings converging, cold early light. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #FFD0B8 (warm peach); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Hill Repeat

- slug: `hill-repeat` · 2:00 · house, bass, stabs
- prompt: `A runner silhouette climbing a switchback hill path drawn as stacked zigzag lines, a low sun disc behind the ridge, small distance markers. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #FFD0B8 (warm peach); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Iron and Static

- slug: `iron-and-static` · 2:14 · hard, synth, drive
- prompt: `A kettlebell and a barbell plate in the foreground, a gym wall behind them covered in a repeating pattern of short horizontal static dashes, one hard light edge. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #FFD0B8 (warm peach); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Shuttle Run

- slug: `shuttle-run` · 2:04 · four-on-the-floor, synth, run
- prompt: `A sports court seen from above with bold lane lines, three cone markers, one figure caught mid-turn with motion arcs, a ball as a single dot. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #FFD0B8 (warm peach); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

### romantic (blush pink `#F8C8D8`)

#### Letters in the Piano Bench

- slug: `letters-in-the-piano-bench` · 1:35 · piano, harp, warm
- prompt: `An open piano bench with a bundle of letters tied with string inside, sheet music half slipped out, one hand resting on the bench edge. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #F8C8D8 (blush pink); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Slow Dance in the Hallway

- slug: `slow-dance-in-the-hallway` · 1:38 · harp, piano, swing
- prompt: `Two figures in a close slow dance seen from behind in a narrow hallway, a coat rack with two coats, a warm light spill from a door at the far end. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #F8C8D8 (blush pink); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Two Cups One Window

- slug: `two-cups-one-window` · 1:36 · keys, harp, morning
- prompt: `Two cups side by side on a windowsill, one window frame dividing a bright morning light into two panes, a folded newspaper corner. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #F8C8D8 (blush pink); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Velvet Curtain

- slug: `velvet-curtain` · 1:33 · strings, pad, slow
- prompt: `A heavy velvet curtain pulled apart, one wide beam of light falling on an empty marked spot on a stage floor, a single rose on the boards. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #F8C8D8 (blush pink); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

### festive (coral terracotta `#F6B8A0`)

#### Ginger and Cinnamon

- slug: `ginger-and-cinnamon` · 1:38 · bells, snaps, pluck
- prompt: `A festive table corner from above: a shallow bowl of ginger and cinnamon sticks, star anise scattered, a small brass spoon, one folded cloth in a warm accent colour. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #F6B8A0 (coral terracotta); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Marigold Market

- slug: `marigold-market` · 1:43 · hand-drums, marimba, shaker
- prompt: `Marigold garlands hanging in three strands from a market stall frame, a hand passing a small coin across, stacked wooden crates, one lamp. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #F6B8A0 (coral terracotta); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Nine Lamps

- slug: `nine-lamps` · 1:32 · marimba, glass, syncopation
- prompt: `Nine small oil lamps in a neat row along a windowsill at dusk, flames as simple teardrops of a single accent colour, darkening sky behind, a light curtain edge. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #F6B8A0 (coral terracotta); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Rooftop Drums

- slug: `rooftop-drums` · 1:46 · hand-drums, bells, party
- prompt: `A rooftop at dusk: one hand drum in the foreground centre, a string of small round lights crossing the frame, low city silhouettes and one tall water tank behind. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #F6B8A0 (coral terracotta); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

### sleep (mint green `#BFE8D2`)

#### Harbour Fog

- slug: `harbour-fog` · 1:43 · pad, drone, choir
- prompt: `A harbour in thick fog: one boat mast and a mooring buoy emerging from layered grey bands, a rope going down into still water, a gull as a flat shape. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #BFE8D2 (mint green); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### The House Settles

- slug: `the-house-settles` · 1:38 · pad, drone, soft
- prompt: `A house interior at night seen as a simple cross-section: a lamp glowing in one room, a window with a thin moon sliver, a cat asleep on a chair, everything soft and still. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #BFE8D2 (mint green); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Weightless Blanket

- slug: `weightless-blanket` · 1:42 · pad, vibraphone, drift
- prompt: `A blanket lifting weightlessly above a bed, one pillow, a few small specks drifting upward, a moon visible through a round window. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #BFE8D2 (mint green); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Window Seat at Eleven

- slug: `window-seat-at-eleven` · 1:44 · pad, night-train, drift
- prompt: `A night train window seat: the seat and folded tray table, the window frame, and outside it streaking horizontal landscape lines and small distant lights. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #BFE8D2 (mint green); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

### sad (cold grey blue `#C9D4E0`)

#### Empty Swimming Pool

- slug: `empty-swimming-pool` · 1:35 · piano, sparse, reverb
- prompt: `An empty swimming pool seen from directly above: tiled walls, a still ladder, a diving board and one forgotten deck chair, a long shadow. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #C9D4E0 (cold grey blue); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Postcard Never Sent

- slug: `postcard-never-sent` · 1:37 · piano, harp, slow
- prompt: `A postcard face down on a table with a stamp half stuck and an unsent address area left blank (no writing), a pen cap beside it, a cup ring. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #C9D4E0 (cold grey blue); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### Snow on the Platform

- slug: `snow-on-the-platform` · 1:39 · piano, bells, winter
- prompt: `An empty train platform in snowfall: one bench under a canopy, a lamp with a small halo, tracks receding to a vanishing point, snow caps on the rails. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #C9D4E0 (cold grey blue); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

#### The Last Good Day

- slug: `the-last-good-day` · 1:34 · piano, vibraphone, memory
- prompt: `A quiet room with a wooden chair, and one warm square of afternoon light on the floor with dust floating in it, a plant casting a long shadow. flat vector illustration, screenprint / risograph poster style, 2-4 flat colour fills only, no gradients, no drop shadows, no 3D, no photorealism, uniform thick ink outline (#221B16) about 2.5% of the image width, generous empty ground, bold simple shapes readable at 400px, square 1:1 composition, subject inside the central 80% safe area, no text, no letters, no numbers, no logos, no watermark Ground colour #C9D4E0 (cold grey blue); all line work and mass in #221B16 ink; fills limited to #FFF4E6 paper and at most one #FFC84A accent.`

