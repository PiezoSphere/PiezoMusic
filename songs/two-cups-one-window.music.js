// Two Cups One Window — romantic, F major, 80 bpm, 32 bars (96 s).
//
// A morning that does not need to start yet: keys in the middle of the keyboard, a harp
// arpeggio that keeps turning, a sub that only breathes, a rim brushed on the four. Warm and
// unhurried, with a vibraphone line arriving in the last third.
// Sections: 0-8 keys and sub, 8-16 harp and rim, 16-26 vibes, 26-32 everything.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.11, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(4.4).roomlp(3900).roomdim(1050).roompredelay(0.038);
const comp = { threshold: -23, ratio: 2.2, attack: 0.03, release: 0.28, makeup: 3.1 };
const master = { gain: 3.4, ceiling: -3.8, compressor: comp };

const changes = "<Fmaj7 Dm9 Bbmaj7 C7sus4>";

// Keys: two soft comps a bar, mid-register, deliberately plain.
const keys = hall(feel(
  chord(changes).voicing("rootless").anchor("c5").struct("<x@2 ~ x@2 ~>")
    .sound("keys").velocity(".8 .9").hpf(240).lpf(3600).gain(0.32),
  0.011, 0.16, 0.31)).room(.42).pan(.44);

// Pad: the warmth under the keys, one chord a bar.
const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(1.2, 1, 0.86, 2.2).gate(1.06).hpf(190).lpf(2300).chorus(0.2).gain(0.15),
).room(.5).pan(.54);

// Harp: the arpeggio. Six notes, up, and it never lands on the same beat twice.
const harp = hall(feel(
  chord(changes).voicing("rootless").anchor("c5").struct("<x x ~ x x ~ x ~>")
    .arp("0 2 3 1 2 3 1 2").sound("harp")
    .gate(.75).release(.5).hpf(360).lpf(11000)
    .velocity("1 .7 .85 .65 .9 .7").gain(0.3),
  0.01, 0.14, 1.31)).delay(.22).delaysync(3 / 8).delayfeedback(.3).room(.44).pan(.6);

// Sub: the cup on the table. One long note a bar.
const sub = feel(
  chord(changes).rootNotes(2).struct("x@6 ~").sound("sub")
    .adsr(0.18, 0.6, 0.9, 0.9).gate(1).velocity(".85 1").gain(0.24),
  0.012, 0.12, 0.97).duck(0.14, 0.34);

// Rim: one click on the four, brushed, nearly inaudible.
const rim = feel(
  sound("<~ ~ ~ rimclick>").velocity("~ ~ ~ .6").hpf(400).lpf(6400).gain(0.32),
  0.016, 0.22, 1.47).pan(.4).room(.3).during("8-30");

// Vibes: the melody line, three notes a bar, the brightest thing here.
const vibes = hall(feel(
  note(`<[~ a5 f5@2] [~@2 f5 d5@2] [~ d6 bb5@2] [~@2 c6 g5@2]>`).during("16-32")
    .sound("vibraphone").gate(.8).release(.6).hpf(320).lpf(10000)
    .velocity("1 .8 .9").gain(0.28),
  0.013, 0.18, 1.73)).delay(.24).delaysync(3 / 8).delayfeedback(.32).room(.48).pan(.64);

// Glass: a single high note at the corners, like a spoon on a cup.
const glass = hall(feel(
  note("<~!7 a6> <~!7 c7>").during("20-32").sound("glass")
    .gate(.2).release(1.5).hpf(1700).lpf(13500).velocity(".45 .6").gain(0.12),
  0.02, 0.26, 2.19)).delay(.34).delaysync(3 / 4).delayfeedback(.44).room(.52).pan(.72);

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6200, 7300)).lpf(12800)
    .gain(perlin.seed(8).range(0.145, 0.215)),
  0.03, 0.3, 2.87).pan(sine.slow(20).range(.4, .6));

export default song(
  { title: "Two Cups One Window", bpm: 80, bars: 32, seed: 127, each: hall, master },
  {
    keys,
    pad,
    sub,
    air,
    0.25: { harp, rim },
    0.4: { vibes },
    0.55: { glass },
  },
);
