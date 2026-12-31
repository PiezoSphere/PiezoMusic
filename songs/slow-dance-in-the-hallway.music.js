// Slow Dance in the Hallway — romantic, C major, 84 bpm, 44 bars (126 s).
//
// The danceable one. An eleven-bar C-major cycle
// (Cmaj9–Am9–Fmaj9–G7sus4–Em7–Dm9–Fmaj9–G7b13–Cmaj9–Am7–G7sus4) carries a
// syncopated keys melody: off-beat entries, three-note appoggiatura replies and
// creeping neighbour tones. A lilting 3-3-3-3 harp arpeggio leans against the
// bar, soft grand chords hold the middle, a warm syncopated bass and long sub
// carry the floor, and soft kick, brushed rim, sixteenth shaker and bright ticks
// keep it moving. Brass swells under the peak and vibraphone answers from the
// far side of the hallway. Glass, aura and halo keep the top open above 6 kHz.
// Sections: 0-4 harp, grand and pad intro, 4-6 bass and sub enter, 6-11 soft kit joins,
// 11-22 theme A (keys lead, vibes from 16), 22-33 theme B peak with brass,
// 33-40 theme A reprise with full ensemble, 40-44 harp, grand, pad, aura and halo outro.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const lilt = (part, loosen, depth, seedOffset) =>
  part
    .swing(0.2, 4)
    .nudge(rand.seed(seedOffset).range(0, loosen))
    .accent(rand.seed(seedOffset + 0.47).range(1 - depth, 1));

const hallway = (part) =>
  part.roomsize(3.45).roomlp(4250).roomdim(1320).roompredelay(0.028);

const busComp = {
  threshold: -19.6,
  ratio: 2.85,
  attack: 0.015,
  release: 0.18,
  makeup: 3.55,
};
const master = { gain: 2.92, ceiling: -2.15, compressor: busComp };

// Eleven bars in C major: the hallway's turns.
const changes =
  "<Cmaj9 Am9 Fmaj9 G7sus4 Em7 Dm9 Fmaj9 G7b13 Cmaj9 Am7 G7sus4>";

// Harp: a lilting figure in groups of three, nine notes across the bar.
const harp = hallway(
  lilt(
    chord(changes)
      .voicing("rootless")
      .anchor("c5")
      .struct("[x x ~ x x ~ x x ~ x x ~]")
      .arp("0 2 1 3 2 1 3 2")
      .sound("harp")
      .gate(0.68)
      .release(0.36)
      .hpf(350)
      .lpf(10600)
      .velocity("1 .68 .84 .62 .88 .7 .8 .64")
      .gain(0.29),
    0.011,
    0.14,
    0.27,
  ),
)
  .delay(0.21)
  .delaysync(3 / 8)
  .delayfeedback(0.29)
  .room(0.4)
  .pan(0.46);

// Grand comp: soft legato chords in the middle, under the keys lead.
const grandComp = hallway(
  lilt(
    chord(changes)
      .voicing("rootless")
      .anchor("c4")
      .struct("<[x@2 ~ x x@2 ~ x] [x@2 ~@2 x@2 ~@2 x]>")
      .sound("grand")
      .gate(0.98)
      .release(0.5)
      .hpf(160)
      .lpf(5000)
      .velocity(".76 .9 .7 .84 .78 .88")
      .gain(0.25),
    0.012,
    0.17,
    0.59,
  ),
).room(0.34).pan(0.42);

// Pad: the hallway itself, full length.
const pad = hallway(
  chord(changes)
    .voicing("close")
    .anchor("c4")
    .sound("warmPad")
    .adsr(0.95, 0.9, 0.86, 1.9)
    .gate(1.06)
    .hpf(180)
    .lpf(2350)
    .chorus(0.21)
    .gain(0.14),
).room(0.46).pan(0.5);

// Brass: a warm swell through the peak and the reprise.
const brass = hallway(
  chord(changes)
    .voicing("close")
    .anchor("c4")
    .sound("brassChord")
    .adsr(1.2, 1, 0.85, 2.3)
    .gate(1.06)
    .hpf(220)
    .lpf(perlin.seed(5).range(1450, 2550))
    .gain(0.115),
).room(0.48).pan(0.52).during("22-40");

// Theme A: syncopated keys melody, eleven bars in chord order.
// Each phrase enters off the beat; appoggiaturas resolve by step.
const themeA = hallway(
  lilt(
    note(`<[~ e5 g5@3 ~ [a5 g5] e5@2]
      [~ e5 a5@3 ~ [b5 a5] e5@2]
      [~ f5 a5@3 ~ [c6 b5] a5@2]
      [~ d5 g5@3 ~ [a5 g5] f5@2]
      [~ b4 e5@3 ~ [g5 f#5] e5@2]
      [~ d5 f5@3 ~ [a5 g5] f5@2]
      [~ f5 a5@3 ~ [c6 b5] a5@2]
      [~ d5 g5@3 ~ [ab5 g5] f5@2]
      [~ e5 g5@3 ~ [a5 g5] e5@2]
      [~ c5 e5@3 ~ [g5 f5] e5@2]
      [~ d5 g5@3 ~ [a5 g5] f5@2]>`)
      .during("11-22 33-40")
      .sound("keys")
      .gate(0.92)
      .release(0.32)
      .hpf(280)
      .lpf(8200)
      .chorus(0.14)
      .velocity("1 .82 .94 .86 .98 .82 .94 .88 .96 .84")
      .gain(0.38),
    0.013,
    0.16,
    1.61,
  ),
)
  .delay(0.2)
  .delaysync(3 / 8)
  .delayfeedback(0.24)
  .room(0.38)
  .pan(0.6);

// Theme B: the peak tune, higher and more urgent, still syncopated.
const themeB = hallway(
  lilt(
    note(`<[g5@3 ~ c6 [d6 c6] ~ b5@2]
      [a5@3 ~ c6 [d6 c6] ~ b5@2]
      [a5@3 ~ c6 [d6 c6] ~ g5@2]
      [g5@3 ~ d6 [c6 b5] ~ c6@2]
      [b5@3 ~ e6 [d6 c6] ~ b5@2]
      [a5@3 ~ d6 [e6 d6] ~ c6@2]
      [a5@3 ~ c6 [d6 c6] ~ a5@2]
      [g5@3 ~ b5 [c6 bb5] ~ g5@2]
      [e5@3 ~ g5 [b5 a5] ~ g5@2]
      [c5@3 ~ e5 [g5 f5] ~ e5@2]
      [d5@3 ~ g5 [c6 b5] ~ g5@2]>`)
      .during("22-33")
      .sound("keys")
      .gate(0.92)
      .release(0.32)
      .hpf(290)
      .lpf(8500)
      .chorus(0.16)
      .velocity("1 .84 .96 .88 .99 .84 .95 .88 .97 .85")
      .gain(0.41),
    0.013,
    0.16,
    1.73,
  ),
)
  .delay(0.2)
  .delaysync(3 / 8)
  .delayfeedback(0.26)
  .room(0.4)
  .pan(0.6);

// Vibraphone counter: high answers with their own rests, eleven bars.
const vibesCounter = hallway(
  lilt(
    note(`<[~ ~ g5 a5 ~ ~ e6 ~]
      [~ ~ e6 c6 ~ ~ a5 ~]
      [~ ~ a5 c6 ~ ~ f6 ~]
      [~ ~ d6 c6 ~ ~ g5 ~]
      [~ ~ b5 e6 ~ ~ d6 ~]
      [~ ~ a5 f6 ~ ~ d6 ~]
      [~ ~ c6 a5 ~ ~ f6 ~]
      [~ ~ d6 eb6 ~ ~ bb5 ~]
      [~ ~ e6 g5 ~ ~ c6 ~]
      [~ ~ e6 c6 ~ ~ a5 ~]
      [~ ~ d6 c6 ~ ~ g5 ~]>`)
      .during("16-40")
      .sound("vibraphone")
      .gate(0.78)
      .release(0.52)
      .hpf(500)
      .lpf(10500)
      .velocity(".8 .95 .7 .85 .78 .92")
      .gain(0.22),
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

// Bass: a warm syncopated cell, root–fifth–octave–third, one bar per chord.
const bass = lilt(
  note(`<[c2 ~ c2 g2 c3 ~ e3 g2]
    [a2 ~ a2 e3 a3 ~ c3 e3]
    [f2 ~ f2 c3 f3 ~ a2 c3]
    [g2 ~ g2 d3 g3 ~ c3 d3]
    [e2 ~ e2 b2 e3 ~ g2 b2]
    [d2 ~ d2 a2 d3 ~ f2 a2]
    [f2 ~ f2 c3 f3 ~ a2 c3]
    [g2 ~ g2 d3 g3 ~ eb3 d3]
    [c2 ~ c2 g2 c3 ~ e3 g2]
    [a2 ~ a2 e3 a3 ~ c3 e3]
    [g2 ~ g2 d3 g3 ~ c3 d3]>`)
    .sound("bass")
    .gate(0.76)
    .adsr(0.008, 0.17, 0.55, 0.08)
    .hpf(34)
    .lpf(perlin.seed(4).range(360, 530))
    .lpenv(1.4)
    .velocity("1 .82 .9 .84 .92 .86")
    .gain(0.32),
  0.007,
  0.1,
  0.91,
)
  .duck(0.31, 0.18)
  .during("4-40");

// Sub: two breathing half-note roots a bar.
const sub = lilt(
  chord(changes)
    .rootNotes(2)
    .struct("x@2 ~ x@2 ~")
    .sound("sub")
    .adsr(0.08, 0.5, 0.9, 0.7)
    .gate(1)
    .velocity(".9 1")
    .gain(0.14),
  0.01,
  0.12,
  0.93,
)
  .duck(0.17, 0.28)
  .during("4-40");

// Soft kit: a dotted, dancy kick, brushed rim, sixteenth shaker and bright ticks.
const kick = lilt(
  sound("kickSoft ~ ~ kickSoft ~ ~ kickSoft ~ ~ kickSoft ~ ~ kickSoft ~ kickSoft ~")
    .lpf(1900)
    .velocity("1 .82 1 .86 1 .8 .78")
    .gain(0.35),
  0.008,
  0.12,
  1.17,
).during("6-40");

const rim = lilt(
  sound("~ ~ ~ ~ rimclick ~ ~ ~ ~ ~ ~ ~ rimclick ~ rimclick ~")
    .velocity("~ ~ ~ ~ .88 ~ ~ ~ ~ ~ ~ ~ .8 ~ .7 ~")
    .hpf(420)
    .lpf(7200)
    .gain(0.4),
  0.012,
  0.18,
  1.39,
)
  .pan(0.44)
  .room(0.22)
  .during("6-40");

const shaker = lilt(
  stack(
    sound("shaker*16")
      .velocity(".56 .8 .5 .74 .6 .82 .52 .76 .58 .8 .5 .74 .6 .84 .54 .76")
      .hpf(2500)
      .lpf(13600)
      .gain(0.3),
    sound("<[~ hh:4 ~ hh:2 ~ hh:3 ~ hh:1] [~ hh:1 ~ hh:4 ~ hh:2 ~ hh:3]>")
      .velocity("~ .5 ~ .42 ~ .48 ~ .44 ~ .46 ~ .4 ~ .5 ~ .42")
      .hpf(6500)
      .lpf(15600)
      .gain(0.36),
  ),
  0.017,
  0.22,
  1.53,
)
  .pan(rand.seed(2.61).range(0.58, 0.74))
  .room(0.24)
  .during("6-40");

// Glass: high sparkles in the corners, from the peak onward.
const glass = hallway(
  lilt(
    note(`<~ g6 ~ e6> <~ c6 ~ a5> <~ a6 ~ f6> <~ d6 ~ b5>
      <~ b6 ~ g6> <~ f6 ~ d6> <~ a6 ~ f6> <~ d6 ~ b5>`)
      .during("22-40")
      .sound("glass")
      .gate(0.35)
      .release(0.9)
      .hpf(1450)
      .lpf(13000)
      .velocity(".55 .7 .5 .65")
      .gain(0.14),
    0.02,
    0.26,
    2.43,
  ),
)
  .delay(0.31)
  .delaysync(3 / 4)
  .delayfeedback(0.4)
  .room(0.48)
  .pan(0.72);

// A cymbal swell into the peak and the reprise.
const swell = sound("~ cymbalSwell")
  .hpf(1300)
  .gain(0.075)
  .room(0.55)
  .pan(0.6)
  .during("21-22 32-33");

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
  .hpf(340).lpf(perlin.seed(206).range(1900, 3400))
  .chorus(0.26).vib(4.8, 0.06)
  .velocity("1 .84 .92 .8").gain(0.115).room(0.48).pan(0.44)
  .during("4-40");

const strings = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(4).detune(0.08).spread(0.8)
  .adsr(1.2, 0.9, 0.86, 1.8).gate(1.05).hpf(320)
  .lpf(perlin.seed(207).range(1400, 2600)).chorus(0.26)
  .gain(0.07).room(0.5).pan(0.52).during("11-40");

export default song(
  { title: "Slow Dance in the Hallway", bpm: 84, bars: 44, seed: 337, each: hallway, master },
  {
    synth,
    strings,
    aura,
    halo,
    harp,
    pad,
    grandComp,
    shaker,
    0.25: { bass, sub, kick, rim },
    0.4: { themeA, brass, vibesCounter, glass, swell },
    0.55: { themeB },
  },
);
