// Postcard Never Sent — sad, B minor, 72 bpm, 36 bars (120.0 s).
//
// A postcard written and never posted: the grand rolls six-note waltz-like broken chords
// (three pairs to the bar), the concert harp carries the wistful recurring falling motif,
// and the vibraphone answers high above it. A warm pad is the paper, a subtle bass lilt and
// a soft brush kit keep time, and the three bars before the reprise drop every drum. The
// twelve-bar progression turns Bm9, G6, D/F#, A7sus4, Em9, F#7sus4, a passing C#m7b5 and
// F#7, then comes around three times (36 bars).
// Sections: 0-12 prelude and stanza A (waltz grand arpeggios, pad, aura/halo; the harp motif
// enters at 4); 12-30 full waltz (vibes counter, subtle bass and brush enter at 12);
// 30-33 no-drums break (grand, pad, harp, vibes; no bass or percussion); 33-36 reprise and
// tail (bass and brush return).
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(4.9).roomlp(3700).roomdim(1000).roompredelay(0.045);
const comp = { threshold: -22, ratio: 2.5, attack: 0.03, release: 0.3, makeup: 3.3 };
const master = { gain: 3.05, ceiling: -2.6, compressor: comp };

// B minor, twelve bars: i, VI, III, VIIsus4, iv, Vsus4, i, bVI, iv, iiø, Vsus4, V.
const changes =
  "<Bm9 G6 D/F# A7sus4 Em9 F#7sus4 Bm9 Gmaj7 Em9 C#m7b5 F#7sus4 F#7>";

// Grand: six rolling notes a bar in three pairs, a lilting waltz inside four-four.
const grandArp = hall(feel(
  chord(changes).voicing("rootless").anchor("c5").struct("[x x x x x x]")
    .arp("0 2 1 3 2 1").sound("grand").gate(.88).release(.6)
    .hpf(170).lpf(6200).velocity("1 .74 .88 .78 .92 .76").gain(0.26),
  0.014, 0.2, 0.31)).room(.52).pan(.44);

// Harp: the recurring twelve-bar postcard melody; bars 4 and 8 carry the falling sigh motif.
const harp = hall(feel(
  note(`<[f#5@2 b5 c#6 b5 a5] [g5@2 b5 d6 b5 a5]
  [f#5@2 a5 b5 a5 g5] [e5@2 a5 b5 a5 g5]
  [b5 a5 g5 f#5 e5@2] [c#5@2 f#5 g5 f#5 e5]
  [d5@2 f#5 b5 a5 f#5] [b4@2 d5 g5 b5 a5]
  [e5 g5 b5 a5 g5@2] [c#5@2 e5 g5 f#5 e5]
  [f#5@2 b5 c#6 b5 a5] [e5 c#5 a4 c#5 f#4@2]>`)
    .sound("harp").gate(.92).release(.9).hpf(260).lpf(10500)
    .velocity("1 .78 .9 .72 .94 .8 .86 .74").gain(0.32),
  0.016, 0.23, 1.31)).delay(.26).delaysync(3 / 8).delayfeedback(.34)
  .room(.54).pan(.56).during("4-36");

// Pad: the card and the light on it, warm and slow behind everything.
const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(1.5, 1.15, 0.88, 2.5).gate(1.06).hpf(180).lpf(2150)
    .chorus(0.2).gain(0.16),
).room(.6).pan(.5);

// Vibes: a sparse high four-bar counter, two notes at a time above the harp.
const vibes = hall(feel(
  note(`<[~ f#6@2 ~ d6@2] [~ b5@2 ~ e6@2]
  [~ a6@2 ~ f#6@2] [~ d6@2 ~ a5@2]>`)
    .sound("vibraphone").gate(.9).release(1.7).hpf(320).lpf(10400)
    .velocity(".78 1 .86 .72").gain(0.22),
  0.021, 0.27, 1.73)).delay(.28).delaysync(3 / 8).delayfeedback(.38)
  .room(.54).pan(.64).during("12-36");

// Subtle bass: a three-note waltz lilt, never busy, silent in the break.
const bass = feel(
  chord(changes).rootNotes(2).struct("x ~ x ~ ~ x").sound("bass")
    .gate(.66).adsr(0.01, 0.22, 0.55, 0.1).hpf(38).lpf(510).lpenv(1.2)
    .velocity("1 .84 .92").gain(0.19),
  0.01, 0.13, 0.97).duck(0.3, 0.18).during("12-30 33-36");

// Three soft brush hits a bar: a waltz kick, an offbeat shaker and a rare rim.
const pulse = feel(
  stack(
    sound("<kickSoft ~ ~ ~ kickSoft ~>").velocity(".78 .62").lpf(1700).gain(0.25),
    sound("<~ shaker ~ shaker ~ shaker>").velocity(".38 .46 .42")
      .hpf(3900).lpf(14200).gain(0.13),
    sound("<[~ ~ rimclick ~ ~ ~] [~ ~ ~ ~ ~ ~]>").velocity(".46")
      .hpf(850).lpf(7200).gain(0.19),
  ),
  0.011, 0.14, 1.47).pan(.48).room(.26).during("12-30 33-36");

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
  .hpf(340).lpf(perlin.seed(171).range(1900, 3400))
  .chorus(0.26).vib(4.8, 0.06)
  .velocity("1 .84 .92 .8").gain(0.115).room(0.48).pan(0.44)
  .during("4-36");

const strings = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(4).detune(0.08).spread(0.8)
  .adsr(1.2, 0.9, 0.86, 1.8).gate(1.05).hpf(320)
  .lpf(perlin.seed(172).range(1400, 2600)).chorus(0.26)
  .gain(0.07).room(0.5).pan(0.52).during("12-36");

export default song(
  { title: "Postcard Never Sent", bpm: 72, bars: 36, seed: 157, each: hall, master },
  {
    synth,
    strings,
    aura,
    halo,
    grandArp,
    pad,
    0.25: { bass, vibes },
    0.4: { harp, pulse },
  },
);
