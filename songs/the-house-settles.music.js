// The House Settles — sleep, F major, 54 bpm, 22 bars (98 s).
//
// The last twenty minutes before sleep: a low brass pad and a warm pad drifting against each
// other, a single bell every eight bars, and a sub. Everything is filtered low, and the only
// thing above 6 kHz is a quiet band of air, so it is soft rather than dull.
// Sections: 0-8 the two pads, 8-16 the sub and the bell, 16-22 out.
import { chord, curve, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(6.6).roomlp(2500).roomdim(680).roompredelay(0.062);
const comp = { threshold: -29, ratio: 1.7, attack: 0.09, release: 0.55, makeup: 3.8 };
const master = { gain: 2.45, ceiling: -2.6, compressor: comp };

const changes = "<Fmaj9!2 Dm9!2 Bbmaj9!2 C6!2>";

const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(3.4, 2, 0.9, 5).gate(1.1).hpf(140).lpf(curve([1000, 1600, 2000, 1500]).slow(6))
    .chorus(0.2).gain(0.17),
).room(.72).pan(.5);

// A brass pad an octave under it, filtered until it is only a colour.
const low = hall(
  chord(changes).voicing("close").anchor("f2").sound("brassChord")
    .adsr(3, 2, 0.88, 4.6).gate(1.1).hpf(70).lpf(900).gain(0.11),
).room(.7).pan(.42).during("4-22");

const sub = feel(
  chord(changes).rootNotes(2).struct("x@14 ~ x@1").sound("sub")
    .adsr(1.4, 1.8, 0.9, 3.2).gate(1).velocity(".6 .72").gain(0.19),
  0.03, 0.2, 0.97).duck(0.05, 0.55).during("8-22");

// A single held voice at the very top, only in the last third: something to notice once.
const top = hall(
  chord("<Fmaj9!8 ~ C6!2>").voicing("close").anchor("c6").sound("pad")
    .adsr(2.4, 1.6, 0.9, 3.6).gate(1.08).hpf(500).lpf(4200).gain(0.06),
).room(.6).pan(.58).during("14-22");

// Bell: one note every eight bars, very quiet and very long.
const bell = hall(feel(
  note("<~!7 f5> <~!10 c6>").during("8-22").sound("bell")
    .gate(.2).release(3).hpf(1100).lpf(9200).velocity(".3 .4").gain(0.11),
  0.03, 0.4, 1.31)).delay(.34).delaysync(3 / 4).delayfeedback(.48).room(.64).pan(.64);

// Air: the only thing above 6 kHz, and there is very little of it.
const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6300, 7400)).lpf(12000)
    .gain(perlin.seed(8).range(0.21, 0.32)),
  0.04, 0.4, 2.87).pan(sine.slow(32).range(.42, .58));

export default song(
  { title: "The House Settles", bpm: 54, bars: 22, seed: 227, each: hall, master },
  {
    pad,
    low,
    sub,
    air,
    0.35: { bell, top },
  },
);
