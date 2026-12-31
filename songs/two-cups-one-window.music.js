// Two Cups One Window — romantic, B flat major, 76 bpm, 36 bars (114 s).
//
// An intimate morning that has not decided to start yet: a sparse vibraphone
// melody over a twelve-bar Bb-major cycle
// (Bbmaj7–Gm9–Ebmaj9–F7sus4–Dm9–Cm9–Ebmaj7–F7b13–Bbmaj9–Gm7–Cm9–F7sus4).
// Broken grand chords and a turning harp arpeggio sit under a warm pad; a
// soft sparse bass cell and a long sub breathe below; a brushed kit adds a
// quiet kick, rim, shaker and bright ticks. Glass, aura and halo carry the morning
// light above 6 kHz. The melody is held notes, rests and neighbour-tone
// replies with appoggiaturas, so it stays memorable without filling the bar.
// Sections: 0-4 grand, harp and pad intro, 4-12 theme A (vibes enter; bass,
// sub and kit at 8), 12-20 theme A variation, 20-24 true break (no kit, bass,
// sub or lead: grand, harp, pad, glass, aura and halo only), 24-34 theme B climax
// with brass and full ensemble, 34-36 grand, pad, aura and halo outro.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const morning = (part, loosen, depth, seedOffset) =>
  part
    .swing(0.07, 4)
    .nudge(rand.seed(seedOffset).range(0, loosen))
    .accent(rand.seed(seedOffset + 0.59).range(1 - depth, 1));

const window = (part) =>
  part.roomsize(3.85).roomlp(4150).roomdim(1280).roompredelay(0.03);

const comp = {
  threshold: -21,
  ratio: 2.72,
  attack: 0.021,
  release: 0.24,
  makeup: 3.5,
};
const master = { gain: 2.88, ceiling: -2.3, compressor: comp };

// Twelve bars in B flat major: the slow morning changes.
const changes =
  "<Bbmaj7 Gm9 Ebmaj9 F7sus4 Dm9 Cm9 Ebmaj7 F7b13 Bbmaj9 Gm7 Cm9 F7sus4>";

// Grand: slow broken chords, low and unhurried, a six-note figure a bar.
const grand = window(
  morning(
    chord(changes)
      .voicing("rootless")
      .anchor("c5")
      .struct("<[x ~ x x ~ x x x] [x x ~ x x ~ x x]>")
      .arp("0 2 1 3 2 1")
      .sound("grand")
      .gate(1)
      .release(0.55)
      .hpf(160)
      .lpf(5600)
      .velocity("1 .78 .9 .72 .86 .78")
      .gain(0.34),
    0.011,
    0.16,
    0.29,
  ),
).room(0.34).pan(0.44);

// Pad: warmth under the piano, full length.
const pad = window(
  chord(changes)
    .voicing("close")
    .anchor("c4")
    .sound("warmPad")
    .adsr(1.1, 0.95, 0.86, 2.1)
    .gate(1.06)
    .hpf(180)
    .lpf(2300)
    .chorus(0.2)
    .gain(0.14),
).room(0.46).pan(0.5);

// Brass: a distant swell only through the 24-34 climax.
const brass = window(
  chord(changes)
    .voicing("close")
    .anchor("c4")
    .sound("brassChord")
    .adsr(1.25, 1, 0.85, 2.3)
    .gate(1.06)
    .hpf(220)
    .lpf(perlin.seed(5).range(1350, 2400))
    .gain(0.105),
).room(0.48).pan(0.52).during("24-34");

// Harp arpeggio: a high turning figure, entering at bar 4.
const harp = window(
  morning(
    chord(changes)
      .voicing("rootless")
      .anchor("c6")
      .struct("<[x x ~ x x ~ x x] [x ~ x x ~ x x ~]>")
      .arp("0 2 3 1 2 3")
      .sound("harp")
      .gate(0.62)
      .release(0.34)
      .hpf(420)
      .lpf(10500)
      .velocity("1 .58 .74 .52 .88 .58")
      .gain(0.2),
    0.011,
    0.16,
    1.31,
  ),
)
  .delay(0.23)
  .delaysync(3 / 8)
  .delayfeedback(0.31)
  .room(0.42)
  .pan(0.62)
  .during("0-34");

// Theme A: sparse vibes melody, chord index 4..11 (bars 4-12).
// Rests first, then a three-note appoggiatura reply.
const themeA = window(
  morning(
    note(`<~
      ~
      ~
      ~
      [a5@4 ~ [bb5 a5] f5@3 ~]
      [g5@4 ~ [ab5 g5] eb5@3 ~]
      [bb5@4 ~ [c6 bb5] g5@3 ~]
      [a5@4 ~ [db6 c6] a5@3 ~]
      [bb5@4 ~ [c6 bb5] f5@3 ~]
      [g5@4 ~ [a5 g5] d5@3 ~]
      [eb5@4 ~ [f5 eb5] c5@3 ~]
      [f5@4 ~ [g5 f5] c5@3 ~]>`)
      .during("4-12")
      .sound("vibraphone")
      .gate(0.86)
      .release(0.52)
      .hpf(320)
      .lpf(10200)
      .velocity("1 .82 .94 .86 .98 .82")
      .gain(0.4),
    0.013,
    0.17,
    1.61,
  ),
)
  .delay(0.22)
  .delaysync(3 / 8)
  .delayfeedback(0.3)
  .room(0.42)
  .pan(0.56);

// Theme A variation: chord index 0..7 (bars 12-20), the same motif developed.
const themeA2 = window(
  morning(
    note(`<[f5@4 ~ [g5 f5] d5@3 ~]
      [d5@4 ~ [f5 d5] bb4@3 ~]
      [g5@4 ~ [a5 g5] eb5@3 ~]
      [f5@4 ~ [g5 f5] c5@3 ~]
      [a5@4 ~ [bb5 a5] f5@3 ~]
      [g5@4 ~ [ab5 g5] eb5@3 ~]
      [bb5@4 ~ [c6 bb5] g5@3 ~]
      [a5@4 ~ [db6 c6] a5@3 ~]
      ~
      ~
      ~
      ~>`)
      .during("12-20")
      .sound("vibraphone")
      .gate(0.86)
      .release(0.52)
      .hpf(320)
      .lpf(10200)
      .velocity("1 .82 .94 .86 .98 .82")
      .gain(0.4),
    0.013,
    0.17,
    1.67,
  ),
)
  .delay(0.22)
  .delaysync(3 / 8)
  .delayfeedback(0.3)
  .room(0.42)
  .pan(0.56);

// Theme B: the 24-34 climax plus its two-bar tag, chord index 0..9.
const themeB = window(
  morning(
    note(`<[bb5@3 ~ [c6 bb5] f5@4 ~]
      [d6@3 ~ [c6 bb5] g5@4 ~]
      [g5@3 ~ [bb5 g5] eb5@4 ~]
      [c6@3 ~ [bb5 a5] f5@4 ~]
      [a5@3 ~ [d6 a5] f5@4 ~]
      [g5@3 ~ [c6 g5] eb5@4 ~]
      [bb5@3 ~ [d6 bb5] g5@4 ~]
      [a5@3 ~ [db6 c6] a5@4 ~]
      [bb5@3 ~ [d6 bb5] f5@4 ~]
      [g5@3 ~ [bb5 g5] d6@4 ~]
      ~
      ~>`)
      .during("24-34")
      .sound("vibraphone")
      .gate(0.88)
      .release(0.5)
      .hpf(330)
      .lpf(10500)
      .velocity("1 .84 .96 .88 .99 .84")
      .gain(0.43),
    0.013,
    0.17,
    1.73,
  ),
)
  .delay(0.22)
  .delaysync(3 / 8)
  .delayfeedback(0.31)
  .room(0.44)
  .pan(0.56);

// Bass: sparse long-short cell, root only, breathing through the rests.
const bass = morning(
  chord(changes)
    .rootNotes(2)
    .struct("x@2 ~ x@2 x@2 ~")
    .sound("bass")
    .gate(0.8)
    .adsr(0.01, 0.22, 0.6, 0.1)
    .hpf(34)
    .lpf(perlin.seed(4).range(340, 500))
    .lpenv(1.3)
    .velocity("1 .84 .92 .8")
    .gain(0.33),
  0.008,
  0.11,
  0.89,
)
  .duck(0.27, 0.22)
  .during("4-20 24-34");

// Sub: one dotted root and one short answer a bar.
const sub = morning(
  chord(changes)
    .rootNotes(2)
    .struct("x@3 ~ x@3 ~")
    .sound("sub")
    .adsr(0.09, 0.52, 0.9, 0.75)
    .gate(1)
    .velocity(".9 1")
    .gain(0.14),
  0.01,
  0.12,
  0.97,
)
  .duck(0.16, 0.3)
  .during("4-20 24-34");

// Soft brushed kit: a gentle morning pulse, no kick in the 20-24 break.
const kick = morning(
  sound("kickSoft ~ ~ ~ ~ ~ ~ ~ kickSoft ~ kickSoft ~ ~ ~ ~ ~")
    .lpf(1800)
    .velocity("1 .72 .64")
    .gain(0.31),
  0.009,
  0.13,
  1.13,
).during("8-20 24-34");

const rim = morning(
  sound("~ ~ ~ ~ rimclick ~ ~ rimclick ~ ~ ~ ~ rimclick ~ ~ ~")
    .velocity("~ ~ ~ ~ .84 ~ ~ .72 ~ ~ ~ ~ .76 ~ ~ ~")
    .hpf(420)
    .lpf(6800)
    .gain(0.42),
  0.013,
  0.19,
  1.47,
)
  .pan(0.44)
  .room(0.22)
  .during("8-20 24-34");

const shaker = morning(
  stack(
    sound("shaker ~ ~ shaker ~ shaker ~ ~ shaker ~ shaker ~ shaker ~ ~")
      .velocity(".52 .7 .54 .68 .5 .72 .48 .66")
      .hpf(2500)
      .lpf(13400)
      .gain(0.33),
    sound("<[~ hh:4 ~ hh:2 ~ hh:3 ~ hh:1] [~ hh:1 ~ hh:4 ~ hh:2 ~ hh:3]>")
      .velocity("~ .42 ~ .38 ~ .44 ~ .36 ~ .4 ~ .42 ~ .38")
      .hpf(6500)
      .lpf(15600)
      .gain(0.34),
  ),
  0.018,
  0.24,
  1.61,
)
  .pan(rand.seed(2.07).range(0.58, 0.74))
  .room(0.24)
  .during("8-20 24-34");

// Glass: a spoon on a cup in the corners, from bar 16 through the climax.
const glass = window(
  morning(
    note(`<~ a6 ~ f6> <~ d6 ~ bb5> <~ bb6 ~ f6> <~ c6 ~ a5>
      <~ d6 ~ a5> <~ bb6 ~ f6> <~ eb6 ~ c6> <~ a6 ~ f6>`)
      .during("16-34")
      .sound("glass")
      .gate(0.35)
      .release(0.9)
      .hpf(1500)
      .lpf(13000)
      .velocity(".55 .7 .5 .65")
      .gain(0.14),
    0.02,
    0.26,
    2.43,
  ),
)
  .delay(0.3)
  .delaysync(3 / 4)
  .delayfeedback(0.4)
  .room(0.48)
  .pan(0.72);

// A slow cymbal swell into the climax.
const swell = sound("~ cymbalSwell")
  .hpf(1300)
  .gain(0.075)
  .room(0.55)
  .pan(0.6)
  .during("23-24");

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(8).range(1200, 2300)).chorus(0.28)
  .gain(0.05).room(.5).pan(.56);

const halo = chord(changes).voicing("rootless").anchor("c6")
  .struct("<[~ x ~ ~ x ~ ~ ~] [~ ~ x ~ ~ x ~ ~]>").arp("0 2 1 3")
  .sound("sine").fm(1.7).fmh(3.01).fmattack(0.002).fmdecay(0.42).fmsustain(0.12)
  .adsr(0.009, 0.85, 0.06, 1.7).hpf(1700).lpf(perlin.seed(11).range(8000, 11000))
  .velocity(".62 .84 .7 .9").gain(0.06)
  .delay(0.3).delaysync(3 / 4).delayfeedback(0.36).room(.54).pan(.64);

const synth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[~ x@2 ~ x@3 ~ x@2 ~] [x@3 ~ x@2 ~ x@2 ~]>").arp("1 2 3 2 0 1 2 3 2 1 0 2 1 2 3 2")
  .sound("warmPad").adsr(0.22, 0.45, 0.78, 0.85).gate(1.02)
  .hpf(340).lpf(perlin.seed(248).range(1900, 3400))
  .chorus(0.26).vib(4.8, 0.06)
  .velocity("1 .84 .92 .8").gain(0.115).room(0.48).pan(0.44)
  .during("4-34");

const strings = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(4).detune(0.08).spread(0.8)
  .adsr(1.2, 0.9, 0.86, 1.8).gate(1.05).hpf(320)
  .lpf(perlin.seed(249).range(1400, 2600)).chorus(0.26)
  .gain(0.07).room(0.5).pan(0.52).during("12-34");

export default song(
  { title: "Two Cups One Window", bpm: 76, bars: 36, seed: 349, each: window, master },
  {
    synth,
    strings,
    aura,
    halo,
    grand,
    pad,
    harp,
    0.25: { bass, sub, kick, rim, shaker },
    0.4: { themeA, themeA2, themeB, brass, glass, swell },
  },
);
