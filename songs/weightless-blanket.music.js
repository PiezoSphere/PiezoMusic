// Weightless Blanket — sleep, D major, 52 bpm, 22 bars (102 s).
//
// The slowest thing here: a supersaw pad that takes four bars to appear, a sub that barely
// moves, a vibraphone playing three long notes an octave apart, and nothing percussive. The
// glass note at the end is the only event in the last eight bars.
// Sections: 0-8 pad and sub, 8-16 the vibes, 16-22 pad and glass.
import { chord, curve, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(6.8).roomlp(2400).roomdim(650).roompredelay(0.065);
const comp = { threshold: -29, ratio: 1.7, attack: 0.09, release: 0.55, makeup: 3.8 };
const master = { gain: 2.5, ceiling: -2.6, compressor: comp };

const changes = "<Dmaj9!2 Bm9!2 Gmaj9!2 A6!2>";

const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("supersaw").unison(8)
    .detune(0.1).spread(1).adsr(3.6, 2.2, 0.9, 5.5).gate(1.1).hpf(140)
    .lpf(curve([800, 1300, 1900, 1400, 1000]).slow(7)).chorus(0.25).gain(0.16),
).room(.72).pan(.5);

const body = hall(
  chord(changes).voicing("close").anchor("c3").sound("warmPad")
    .adsr(3.2, 2, 0.9, 4.8).gate(1.1).hpf(130).lpf(1400).gain(0.13),
).room(.68).pan(.44);

const sub = feel(
  chord(changes).rootNotes(2).struct("x@14 ~ x@1").sound("sub")
    .adsr(1.4, 1.8, 0.9, 3.4).gate(1).velocity(".65 .75").gain(0.19),
  0.03, 0.2, 0.97).duck(0.05, 0.55);

// Vibes: three notes, each held for most of a bar, an octave above the pad.
const vibes = hall(feel(
  note(`<[~ f#5@5 a5@3] [~@3 d5@5 f#5@2] [~ b4@5 d5@3] [~@3 e5@5 a4@2]>`)
    .during("8-22").sound("vibraphone").gate(1).release(2)
    .hpf(280).lpf(7800).velocity(".5 .68 .44 .6").gain(0.22),
  0.026, 0.32, 1.31)).delay(.32).delaysync(3 / 4).delayfeedback(.46).room(.62).pan(.6);

const glass = hall(feel(
  note("<~!9 a6> <~!9 d7>").during("16-22").sound("glass")
    .gate(.18).release(3).hpf(1450).lpf(11500).velocity(".24 .3").gain(0.08),
  0.03, 0.4, 2.19)).delay(.36).delaysync(3 / 4).delayfeedback(.52).room(.68).pan(.72);

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6300, 7500)).lpf(12200)
    .gain(perlin.seed(8).range(0.2, 0.28)),
  0.04, 0.4, 2.87).pan(sine.slow(34).range(.42, .58));

export default song(
  { title: "Weightless Blanket", bpm: 52, bars: 22, seed: 211, each: hall, master },
  {
    pad,
    body,
    sub,
    air,
    0.35: { vibes },
    0.6: { glass },
  },
);
