// Letters in the Piano Bench — romantic, A flat major, 78 bpm, 40 bars (123 s).
//
// An intimate solo-grand-and-strings piece. A ten-bar Ab-major cycle
// (Abmaj9–Fm9–Dbmaj9–Eb7sus4–Bbm7–Cm7–Fm9–Dbmaj9–Eb7–Abmaj9) carries a lyrical
// piano melody built from appoggiaturas, neighbour-tone replies and rests; a high
// harp counter-melody answers from the right, warm pad and brass strings swell
// underneath, and a quarter-note walking bass with a long sub gives the floor.
// Gentle kit: soft kick, brushed rim, an eighth-note shaker and bright ticks.
// Sections: 0-4 solo grand prelude, 4-14 theme A (comp, pad, bass and sub enter;
// kit at 8, harp counter at 10), 14-24 theme B climax (brass, harp counter,
// glass, swell), 24-28 true no-kit break (grand, pad, bass, sub, aura and halo only),
// 28-38 final return of theme B with the full ensemble, 38-40 grand-and-pad
// outro with aura and halo.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const rubato = (part, nudge, vary, offset) =>
  part
    .swing(0.16, 4)
    .nudge(rand.seed(offset).range(0, nudge))
    .accent(rand.seed(offset + 0.41).range(1 - vary, 1));

const room = (part) =>
  part.roomsize(3.7).roomlp(4000).roomdim(1220).roompredelay(0.034);

const dynamics = {
  threshold: -20.5,
  ratio: 3.05,
  attack: 0.018,
  release: 0.22,
  makeup: 3.45,
};
const master = { gain: 2.86, ceiling: -2.25, compressor: dynamics };

// Ten bars in A flat major: the letters' harmonic cycle.
const changes =
  "<Abmaj9 Fm9 Dbmaj9 Eb7sus4 Bbm7 Cm7 Fm9 Dbmaj9 Eb7 Abmaj9>";

// Grand prelude: just the piano, a slow broken figure over the first four bars.
const prelude = room(
  rubato(
    chord(changes)
      .voicing("rootless")
      .anchor("c5")
      .struct("[x ~ x@2 x ~ x@2 ~]")
      .arp("0 2 1 3 2 1 2 3")
      .sound("grand")
      .gate(0.95)
      .release(0.6)
      .hpf(170)
      .lpf(5600)
      .velocity("1 .72 .86 .68 .9 .74 .82")
      .gain(0.34),
    0.01,
    0.13,
    0.23,
  ),
).room(0.34).pan(0.46).during("0-4");

// Grand comp: soft mid-register chords, late and uneven, under the melody.
const grandComp = room(
  rubato(
    chord(changes)
      .voicing("rootless")
      .anchor("c4")
      .struct("<[~ x@2 ~ x@2 ~ x@3] [x@2 ~ x@2 ~ x@2 x@2]>")
      .sound("grand")
      .gate(0.98)
      .release(0.5)
      .hpf(150)
      .lpf(4800)
      .velocity(".72 .88 .66 .8 .74 .84")
      .gain(0.24),
    0.012,
    0.16,
    0.37,
  ),
).room(0.32).pan(0.42).during("4-40");

// Theme A: ten bars of lyrical piano melody, chord index 0..9.
// Appoggiaturas (G->F, Bb->Ab), neighbour replies, rests and held notes.
const themeA = room(
  rubato(
    note(`<[ab5@2 c6@2 [db6 c6] bb5@2 ~]
      [~ ab5@2 [g5 f5] g5@2 c6@2]
      [~ db6@2 [c6 bb5] ab5@2 f5@2]
      [eb5@2 f5 [ab5 g5] f5@2 ~ eb5@2]
      [~ f5@2 [ab5 g5] f5 ~ eb5@2]
      [~ g5@2 [bb5 ab5] g5 ~ f5@2]
      [~ ab5@2 [c6 bb5] ab5 ~ g5@2]
      [~ f5 ab5@2 [c6 bb5] ab5 ~ eb5@2]
      [~ eb5@2 g5 [bb5 ab5] g5 ~ f5@2]
      [ab5@3 [bb5 ab5] g5@2 ~ eb5@2]>`)
      .during("4-14")
      .sound("grand")
      .gate(0.96)
      .release(0.36)
      .hpf(240)
      .lpf(7000)
      .velocity("1 .8 .95 .84 .98 .78 .92 .86 .96 .8")
      .gain(0.46),
    0.012,
    0.14,
    1.57,
  ),
)
  .delay(0.18)
  .delaysync(3 / 8)
  .delayfeedback(0.21)
  .room(0.38)
  .pan(0.58);

// Theme B: the climax tune, higher and more flowing, same ten-bar alignment.
// Motifs answer the chord changes with 9th passing notes and 4-3 suspensions.
const themeB = room(
  rubato(
    note(`<[~ eb6@2 c6@2 [db6 c6] bb5@2 g5]
      [ab5@2 c6@2 [eb6 db6] c6 bb5@2]
      [ab5@2 db6@2 [c6 bb5] ab5 f5@2]
      [eb5@2 ab5@2 [f5 eb5] f5 g5@2 eb5]
      [f5@2 bb5@2 [c6 bb5] ab5 f5@2]
      [g5@2 c6@2 [d6 c6] bb5 g5@2]
      [ab5@2 c6@2 [db6 c6] bb5 ab5@2]
      [f5@2 ab5@2 [c6 bb5] ab5 f5@2]
      [eb5@2 g5@2 [bb5 ab5] g5 f5@2]
      [ab5@2 c6@2 [eb6 c6] bb5 g5@2]>`)
      .during("14-24")
      .sound("grand")
      .gate(0.97)
      .release(0.38)
      .hpf(250)
      .lpf(7200)
      .velocity("1 .82 .96 .86 .98 .82 .94 .88 .98 .84")
      .gain(0.5),
    0.012,
    0.15,
    1.61,
  ),
)
  .delay(0.19)
  .delaysync(3 / 8)
  .delayfeedback(0.23)
  .room(0.4)
  .pan(0.58);

// Break tune: four bars of quiet solo-piano thinking while the kit rests.
const breakTune = room(
  rubato(
    note(`<~
      ~
      ~
      ~
      [~ f5@2 ab5@2 bb5@2 ab5@2]
      [~ g5@2 bb5@2 c6@2 bb5@2]
      [~ ab5@2 c6@2 db6@2 c6@2]
      [~ f5@2 ab5@2 c6@2 ab5@2]
      ~
      ~>`)
      .during("24-28")
      .sound("grand")
      .gate(0.98)
      .release(0.65)
      .hpf(190)
      .lpf(5800)
      .velocity("1 .74 .88 .72 .84 .7")
      .gain(0.34),
    0.016,
    0.17,
    2.11,
  ),
).room(0.44).pan(0.5);

// Final return: theme B's contour coming back down to rest, ten bars.
const finalTune = room(
  rubato(
    note(`<[~ eb5@2 ab5@2 [bb5 ab5] g5@2]
      [~ ab5@2 c6@2 [db6 c6] bb5@2]
      [ab5@2 f5@2 [ab5 c6] bb5@2]
      [~ eb5@2 f5@2 [ab5 g5] f5@2]
      [f5@2 bb5@2 [c6 bb5] ab5@2]
      [g5@2 c6@2 [d6 c6] bb5@2]
      [ab5@2 c6@2 [db6 c6] bb5@2]
      [ab5@2 f5@2 [eb5 f5] ab5@2]
      [~ eb5@2 g5 [bb5 ab5] g5 ~ f5@2]
      [ab5@3 [c6 bb5] ab5@2 ~ g5@2]>`)
      .during("28-38")
      .sound("grand")
      .gate(0.97)
      .release(0.38)
      .hpf(240)
      .lpf(7000)
      .velocity("1 .82 .94 .86 .98 .82 .94 .88 .98 .86")
      .gain(0.47),
    0.012,
    0.15,
    1.73,
  ),
)
  .delay(0.18)
  .delaysync(3 / 8)
  .delayfeedback(0.22)
  .room(0.4)
  .pan(0.58);

// Outro: two bars of grand settling onto the tonic.
const outroTune = room(
  rubato(
    note(`<~
      ~
      ~
      ~
      ~
      ~
      ~
      ~
      [~ eb5@2 g5@2 bb5@2 g5@2]
      [ab5@3 ~ c5@2 eb5@2]>`)
      .during("38-40")
      .sound("grand")
      .gate(0.98)
      .release(0.8)
      .hpf(180)
      .lpf(5600)
      .velocity("1 .8 .86 .74 .8")
      .gain(0.34),
    0.016,
    0.16,
    2.23,
  ),
).room(0.46).pan(0.52);

// Pad: warm strings, entering with the theme.
const pad = room(
  chord(changes)
    .voicing("close")
    .anchor("c4")
    .sound("warmPad")
    .adsr(1.25, 1, 0.86, 2.2)
    .gate(1.06)
    .hpf(170)
    .lpf(2250)
    .chorus(0.19)
    .gain(0.17),
)
  .room(0.46)
  .pan(0.5)
  .during("4-40");

// Brass: a slow string-like swell in the two theme B passes only.
const brass = room(
  chord(changes)
    .voicing("close")
    .anchor("c4")
    .sound("brassChord")
    .adsr(1.35, 1.1, 0.85, 2.5)
    .gate(1.06)
    .hpf(220)
    .lpf(perlin.seed(5).range(1550, 2650))
    .gain(0.12),
)
  .room(0.48)
  .pan(0.52)
  .during("14-24 28-38");

// Harp counter-melody: high answers in the gaps, a ten-bar phrase.
const harpCounter = room(
  rubato(
    note(`<[~ ~ eb6 c6 ~ ~ ab5 ~]
      [~ ~ ab5 c6 ~ ~ f5 ~]
      [~ ~ f5 ab5 ~ ~ db6 ~]
      [~ ~ eb6 db6 ~ ~ bb5 ~]
      [~ ~ f5 bb5 ~ ~ db6 ~]
      [~ ~ eb6 c6 ~ ~ g5 ~]
      [~ ~ ab5 c6 ~ ~ eb6 ~]
      [~ ~ db6 ab5 ~ ~ f5 ~]
      [~ ~ bb5 g5 ~ ~ eb6 ~]
      [~ ~ c6 eb6 ~ ~ ab5 ~]>`)
      .during("10-24 28-38")
      .sound("harp")
      .gate(0.8)
      .release(0.55)
      .hpf(420)
      .lpf(11000)
      .velocity(".8 .95 .7 .86 .76 .92")
      .gain(0.23),
    0.014,
    0.18,
    2.19,
  ),
)
  .delay(0.27)
  .delaysync(3 / 8)
  .delayfeedback(0.35)
  .room(0.44)
  .pan(0.68);

// Walking bass: four quarter-note steps a bar, root-fifth-third-fifth.
const bass = rubato(
  note(`<[ab2@2 eb3@2 c3@2 eb2@2]
    [f2@2 c3@2 ab2@2 c3@2]
    [db2@2 ab2@2 f2@2 ab2@2]
    [eb2@2 bb2@2 g2@2 bb2@2]
    [bb2@2 f3@2 db3@2 f2@2]
    [c2@2 g2@2 eb2@2 g2@2]
    [f2@2 c3@2 ab2@2 c3@2]
    [db2@2 ab2@2 f2@2 ab2@2]
    [eb2@2 bb2@2 db3@2 bb2@2]
    [ab2@2 eb3@2 c3@2 eb2@2]>`)
    .sound("bass")
    .gate(0.82)
    .adsr(0.008, 0.19, 0.56, 0.09)
    .hpf(34)
    .lpf(perlin.seed(4).range(370, 520))
    .lpenv(1.45)
    .velocity("1 .84 .92 .86 .94 .88")
    .gain(0.33),
  0.007,
  0.1,
  0.93,
)
  .duck(0.26, 0.21)
  .during("4-38");

// Sub: the floor of the bench, one long root a bar.
const sub = rubato(
  chord(changes)
    .rootNotes(2)
    .struct("x@3 ~ x@1")
    .sound("sub")
    .adsr(0.1, 0.5, 0.9, 0.85)
    .gate(1)
    .velocity(".9 1")
    .gain(0.15),
  0.01,
  0.12,
  0.97,
)
  .duck(0.17, 0.29)
  .during("4-38");

// Gentle kit: heartbeat kick, brushed rim, an eighth shaker and bright ticks.
// None of these tracks sound in the 24-28 break.
const kick = rubato(
  sound("<[kickSoft ~ ~ ~ kickSoft ~ ~ ~] [kickSoft ~ ~ kickSoft ~ ~ kickSoft ~]>")
    .lpf(1850)
    .velocity("1 .78 .7")
    .gain(0.33),
  0.008,
  0.12,
  1.19,
).during("8-24 28-38");

const rim = rubato(
  sound("<[~ ~ rimclick ~ ~ ~ rimclick ~] [~ ~ rimclick ~ ~ ~ rimclick rimclick]>")
    .velocity("~ ~ .86 ~ ~ ~ .78 .68")
    .hpf(400)
    .lpf(7200)
    .gain(0.45),
  0.012,
  0.18,
  1.43,
)
  .pan(0.44)
  .room(0.22)
  .during("8-24 28-38");

const shaker = rubato(
  stack(
    sound("[shaker ~ shaker ~ shaker ~ shaker ~ shaker ~ shaker ~ shaker ~ shaker ~]")
      .velocity(".55 .78 .5 .74 .58 .8 .52 .76")
      .hpf(2500)
      .lpf(13500)
      .gain(0.33),
    sound("<[hh:4 ~ hh:2 ~ hh:3 ~ hh:1 ~] [hh:1 ~ hh:4 ~ hh:2 ~ hh:3 ~]>")
      .velocity(".32 .46 .34 .48 .3 .44 .36 .5")
      .hpf(6400)
      .lpf(15600)
      .gain(0.39),
  ),
  0.018,
  0.24,
  1.57,
)
  .pan(rand.seed(2.27).range(0.58, 0.74))
  .room(0.24)
  .during("8-24 28-38");

// Glass: a far sparkle in the corners of the climax passes.
const glass = room(
  rubato(
    note(`<~ eb6 ~ ab6> <~ c6 ~ f6> <~ db6 ~ ab5> <~ bb5 ~ eb6>
      <~ f6 ~ bb6> <~ eb6 ~ g5> <~ ab5 ~ db6> <~ bb5 ~ eb6>`)
      .during("14-24 28-38")
      .sound("glass")
      .gate(0.35)
      .release(0.9)
      .hpf(1500)
      .lpf(13000)
      .velocity(".55 .7 .5 .65")
      .gain(0.14),
    0.02,
    0.26,
    2.47,
  ),
)
  .delay(0.32)
  .delaysync(3 / 4)
  .delayfeedback(0.42)
  .room(0.48)
  .pan(0.72);

// A slow cymbal swell into each theme B pass.
const swell = sound("~ cymbalSwell")
  .hpf(1300)
  .gain(0.075)
  .room(0.55)
  .pan(0.6)
  .during("13-14 27-28");

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(7).range(1200, 2300)).chorus(0.28)
  .gain(0.05).room(.5).pan(.56);

const halo = chord(changes).voicing("rootless").anchor("c6")
  .struct("<[~ x ~ ~ x ~ ~ ~] [~ ~ x ~ ~ x ~ ~]>").arp("0 2 1 3")
  .sound("sine").fm(1.7).fmh(3.01).fmattack(0.002).fmdecay(0.42).fmsustain(0.12)
  .adsr(0.009, 0.85, 0.06, 1.7).hpf(1700).lpf(perlin.seed(10).range(8000, 11000))
  .velocity(".62 .84 .7 .9").gain(0.06)
  .delay(0.3).delaysync(3 / 4).delayfeedback(0.36).room(.54).pan(.64);

const synth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[x@2 ~ x@2 ~ x@3 ~] [~ x@3 ~ x@2 x@2 ~]>").arp("2 3 2 1 0 1 2 3 2 1 0 1 2 1 3 2")
  .sound("warmPad").adsr(0.22, 0.45, 0.78, 0.85).gate(1.02)
  .hpf(340).lpf(perlin.seed(129).range(1900, 3400))
  .chorus(0.26).vib(4.8, 0.06)
  .velocity("1 .84 .92 .8").gain(0.115).room(0.48).pan(0.44)
  .during("4-38");

const strings = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(4).detune(0.08).spread(0.8)
  .adsr(1.2, 0.9, 0.86, 1.8).gate(1.05).hpf(320)
  .lpf(perlin.seed(130).range(1400, 2600)).chorus(0.26)
  .gain(0.07).room(0.5).pan(0.52).during("14-38");

export default song(
  { title: "Letters in the Piano Bench", bpm: 78, bars: 40, seed: 311, each: room, master },
  {
    synth,
    strings,
    aura,
    halo,
    prelude,
    pad,
    grandComp,
    shaker,
    0.25: { bass, sub, themeA, kick, rim },
    0.4: { themeB, brass, harpCounter, glass, swell },
    0.55: { breakTune, finalTune, outroTune },
  },
);
