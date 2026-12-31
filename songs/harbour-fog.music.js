// Harbour Fog — sleep, C major, 56 bpm, 32 bars (137.14 s).
//
// Fog over a sleeping harbour: a wide supersaw pad and a warm pad breathe through an
// eight-bar progression (Cmaj9 Am9 Fmaj9 G6 Em7 Am9 Dm9 G7sus4), a wordless "oo" choir
// holds a halo, a six-note harp arpeggio drifts up and down the voicing, and a grand
// piano plays an eight-bar fragment of rising three-note cells. Glass glints and a sparse
// FM chime halo answer in the distance, with no noise bed. No drums, no sharp attacks.
// Sections: 0-6 pad, warm body, sub, aura and halo; 6-13 choir halo (6-28), harp arpeggio
// (6-27) and glass glints (6-30) enter; 13-21 the grand piano's eight-bar fragment
// joins; 21-27 the piano is gone and choir, harp and glass hold the peak; 27-28 choir
// and glass remain; 28-30 glass thins; 30-32 pad, warm body, sub, aura and halo hold the loop.
import { chord, curve, note, perlin, rand, sine, song, sound } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.37).range(1 - v, 1));

const hall = (p) => p.roomsize(6.4).roomlp(3000).roomdim(820).roompredelay(0.07);
const comp = { threshold: -24, ratio: 3.2, attack: 0.028, release: 0.36, makeup: 4.2 };
const master = { gain: 2.75, ceiling: -3.0, compressor: comp };

const changes = "<Cmaj9 Am9 Fmaj9 G6 Em7 Am9 Dm9 G7sus4>";
const swell = curve([0.66, 0.9, 1, 0.92, 1, 0.86, 0.64]).slow(4);

// Pad: a wide supersaw chord, breathing slowly under a moving low-pass.
const pad = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("supersaw").unison(7)
    .detune(0.1).spread(1).adsr(2.8, 2, 0.9, 5).gate(1.08).hpf(210)
    .lpf(curve([1100, 1600, 2300, 1800, 1300]).slow(7)).gain(0.15),
).room(.68).pan(.5);

// Body: warm pad an octave below, the soft middle of the mix.
const body = hall(
  chord(changes).voicing("close").anchor("c3").sound("warmPad")
    .adsr(2.6, 1.8, 0.9, 4.4).gate(1.1).hpf(135).lpf(1500)
    .gain(swell.range(0.12, 0.18)),
).room(.64).pan(.46);

// Sub: the roots, long, low and never above a murmur.
const sub = feel(
  chord(changes).rootNotes(2).struct("x@9 ~ x@6").sound("sub")
    .adsr(1.3, 1.7, 0.9, 3.2).gate(1.15).velocity(".66 .78").gain(0.2),
  0.024, 0.18, 1.07).duck(0.05, 0.5);

// Choir halo: a held "oo" above the pad, no words, a room rather than a singer.
const choir = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("voxOo")
    .adsr(2.2, 1.8, 0.9, 4).gate(1.06).hpf(300).lpf(2600)
    .gain(curve([0.07, 0.1, 0.12, 0.085]).slow(8)),
).room(.72).pan(.57).during("6-28");

// Harp: a six-note flowing arpeggio that climbs the voicing and falls back.
const harp = hall(feel(
  chord(changes).voicing("rootless").anchor("e5")
    .arp("<[0 2 1 3 2 1] [1 3 2 0 3 2]>")
    .sound("harp").gate(.78).release(1.4).hpf(330).lpf(8600)
    .velocity("1 .78 .9 .82 .94 .72").gain(0.18),
  0.017, 0.22, 1.43)).delay(.22).delaysync(3 / 4).delayfeedback(.3)
  .room(.58).pan(.42).during("6-27");

// Piano: an eight-bar fragment, rising three-note cells over the first phrase of harmony.
const piano = hall(feel(
  note(`<[e5@2 g5@2 a5@3 ~@1] [c5@2 e5@2 ~@1 d5@3]
  [a4@2 ~@1 c5@2 f5@3] [g4@2 b4@2 d5@2 ~@2]
  [e5@1 g5@1 b5@3 ~@3] [a5@3 g5@2 e5@2 ~@1]
  [d5@2 f5@2 ~@1 e5@3] [d5@2 c5@2 g4@3 ~@1]>`)
    .during("13-21").sound("grand").gate(1).release(2.7)
    .hpf(230).lpf(7200).velocity(".42 .58 .48 .64").gain(0.26),
  0.022, 0.28, 2.11)).room(.62).pan(.6);

// Glass: high glints in a six-bar cycle, drifting across the stereo field with the delay.
const glass = hall(feel(
  note("<~ g6 ~ e6 ~ c6>").during("6-30").sound("glass")
    .gate(.18).release(2.9).hpf(1600).lpf(12600)
    .velocity(".3 .38 .34 .42").gain(0.085),
  0.026, 0.36, 2.57)).delay(.34).delaysync(3 / 4).delayfeedback(.5)
  .room(.68).pan(.68);

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(6).range(1100, 1900)).chorus(0.28)
  .gain(0.045).room(.5).pan(.56);

const halo = chord(changes).voicing("rootless").anchor("c6")
  .struct("<[~ x ~ ~ x ~ ~ ~] [~ ~ x ~ ~ x ~ ~]>").arp("0 2 1 3")
  .sound("sine").fm(1.7).fmh(3.01).fmattack(0.002).fmdecay(0.42).fmsustain(0.12)
  .adsr(0.009, 0.85, 0.06, 1.7).hpf(1700).lpf(perlin.seed(9).range(8000, 11000))
  .velocity(".62 .84 .7 .9").gain(0.06)
  .delay(0.3).delaysync(3 / 4).delayfeedback(0.36).room(.54).pan(.64);

const synth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[~ x@2 ~ x@3 ~ x@2 ~] [x@3 ~ x@2 ~ x@2 ~]>").arp("1 0 2 3 2 1 3 2 0 1 2 3 1 2 0 1")
  .sound("sine").fm(1.15).fmh(2).fmattack(0.004).fmdecay(0.7).fmsustain(0.18)
  .adsr(0.03, 1.1, 0.16, 1.8).hpf(300)
  .lpf(perlin.seed(94).range(2800, 5200))
  .gate(0.95).release(0.8).velocity(".86 1 .8 .94").gain(0.095)
  .delay(0.28).delaysync(3 / 4).delayfeedback(0.34).room(0.58).pan(0.56)
  .during("6-30");

const strings = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(4).detune(0.08).spread(0.8)
  .adsr(1.2, 0.9, 0.86, 1.8).gate(1.05).hpf(320)
  .lpf(perlin.seed(95).range(1400, 2600)).chorus(0.26)
  .gain(0.06).room(0.5).pan(0.52).during("6-28");

export default song(
  { title: "Harbour Fog", bpm: 56, bars: 32, seed: 199, each: hall, master },
  { synth, strings, aura, halo, pad, body, sub, 0.3: { choir, harp, glass }, 0.55: { piano } },
);
