// Graph Paper Sky — focus, B minor, 104 bpm, 50 bars (115 s).
//
// For a long task with a visible end: a marimba figure in sixteenths, a pad that never
// resolves, a rim keeping half-time, and a glass note that marks every eighth bar. The
// second half adds a second figure a third above, which is all the variation this needs.
// Sections: 0-10 pad and rim, 10-24 the figure, 24-38 the third above, 38-48 the full
// stack, 48-50 out.
import { chord, curve, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(3.2).roomlp(3900).roomdim(1200).roompredelay(0.03);
const comp = { threshold: -22, ratio: 2.2, attack: 0.03, release: 0.22, makeup: 3 };
const master = { gain: 3.4, ceiling: -2.6, compressor: comp };

// B minor, two bars a chord: a slow descent that never quite lands on the tonic.
const changes = "<Bm9!2 Gmaj9!2 Em9!2 F#7sus4!2>";
const opening = curve([1300, 2000, 3000, 2600, 1700, 1500]).slow(11);

const pad = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("supersaw").unison(6)
    .detune(0.15).spread(.95).adsr(1.8, 1.1, 0.9, 2.6).gate(1.06).hpf(240)
    .lpf(opening).phaser(0.06, 0.3, 1000, 600).gain(0.17),
).room(.5).pan(.52);

const body = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(1.2, 1, 0.88, 2).gate(1.06).hpf(180).lpf(2050).gain(0.12),
).room(.42).pan(.46).during("10-50");

// The figure: sixteen marimba notes a bar, four of them accented.
const figure = hall(feel(
  note("<[b4 d5 f#5 b5 f#5 d5 b4 f#4 d4 f#4 b4 d5 b4 f#4 d4 b3]>")
    .sound("marimba").gate(.55).release(.2).hpf(340)
    .lpf(perlin.seed(3).range(5200, 8000))
    .velocity("1 .45 .6 .5 .8 .45 .6 .5 .9 .45 .6 .5 .8 .45 .6 .5").gain(0.3),
  0.007, 0.1, 1.31)).delay(.18).delaysync(1 / 8).delayfeedback(.22).room(.28).pan(.44);

// The third above: the same figure a little to the right and a little later.
const third = hall(feel(
  note("<[~ d5 ~ f#5 ~ d5 ~ f#4 ~ d4 ~ f#4 ~ d5 ~ f#4 ~ d4]>").during("24-48")
    .sound("marimba").gate(.5).release(.2).hpf(420).lpf(7800)
    .velocity(".7 .85 .7 .9").gain(0.22),
  0.01, 0.14, 1.73)).delay(.24).delaysync(3 / 8).delayfeedback(.28).room(.4).pan(.64);

// Bass: the root, twice a bar, under the kick.
const bass = feel(
  chord(changes).rootNotes(2).struct("x@3 ~ x@2 x").sound("bass")
    .gate(.85).adsr(0.009, 0.22, 0.5, 0.09).hpf(36).lpf(400).lpenv(1.2)
    .velocity("1 .85 .92 .8").gain(0.29),
  0.006, 0.1, 0.97).duck(0.3, 0.16);

// Rim on three, shaker eighths, one hat tick far up.
const rim = feel(
  stack(
    sound("<~ ~ rim ~>").velocity(".85").hpf(420).lpf(7000).gain(0.44),
    sound("[shaker ~]*4").velocity(".55 .7 .5 .72").hpf(2700).lpf(13500).gain(0.3),
    sound("[hh:2 ~ hh:4 ~]*2").velocity(".3 .42").hpf(6200).lpf(15200).gain(0.32),
  ),
  0.012, 0.2, 1.47).pan(rand.seed(2.07).range(.4, .54)).room(.22).during("10-48");

// Glass: one note every eighth bar, the brightest marker in the piece.
const glass = hall(feel(
  note("<f#6!7 a5!7> <d6!7 ~> <b5!7 d6!7>").during("18-48").sound("glass")
    .gate(.3).release(1.2).hpf(1500).lpf(13000)
    .velocity(".55 .7").gain(0.17),
  0.02, 0.24, 2.19)).delay(.32).delaysync(3 / 4).delayfeedback(.42).room(.5).pan(.68);

// A soft kick on one, so the sixteenths have something to sit on.
const kick = feel(
  sound("kickSoft@4 kickSoft@4").lpf(1900).velocity("1 .76").gain(0.28),
  0.008, 0.1, 1.21).during("24-48");

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6200, 7300)).lpf(12800)
    .gain(perlin.seed(8).range(0.115, 0.17)),
  0.03, 0.3, 2.87).pan(sine.slow(28).range(.38, .62));

export default song(
  { title: "Graph Paper Sky", bpm: 104, bars: 50, seed: 89, each: hall, master },
  {
    pad,
    figure,
    bass,
    air,
    0.25: { body, rim, kick },
    0.4: { third },
    0.55: { glass },
  },
);
