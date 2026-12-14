// Window Seat at Eleven — sleep, E flat major, 60 bpm, 26 bars (104 s).
//
// A night train: a pad like a moving room, a grand picking out one note every two bars, a
// narrow band of noise that is the window, and a sub that keeps the floor steady. No drums,
// no attack, and the reverb is longer than the bar.
// Sections: 0-8 pad and window, 8-16 the grand, 16-24 the pair together, 24-26 out.
import { chord, curve, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(6.1).roomlp(2700).roomdim(720).roompredelay(0.058);
const comp = { threshold: -28, ratio: 1.8, attack: 0.07, release: 0.5, makeup: 3.6 };
const master = { gain: 2.4, ceiling: -2.6, compressor: comp };

const changes = "<Ebmaj9!2 Cm9!2 Abmaj9!2 Bb6!2>";

const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("pad").unison(4)
    .detune(0.12).spread(.95).adsr(3, 1.8, 0.9, 4.5).gate(1.1).hpf(145)
    .lpf(curve([1000, 1500, 2100, 1700, 1200]).slow(6)).gain(0.18),
).room(.7).pan(.5);

const body = hall(
  chord(changes).voicing("close").anchor("c3").sound("warmPad")
    .adsr(2.8, 1.8, 0.9, 4.2).gate(1.1).hpf(135).lpf(1600).gain(0.13),
).room(.66).pan(.46);

const sub = feel(
  chord(changes).rootNotes(2).struct("x@15 ~").sound("sub")
    .adsr(1.2, 1.6, 0.9, 3).gate(1).velocity(".65 .78").gain(0.2),
  0.03, 0.2, 0.97).duck(0.05, 0.5);

// Grand: one note every two bars, played as softly as a grand allows.
const grand = hall(feel(
  note("<~!5 eb5> <~!5 bb4> <~!5 c5> <~!5 g4>").during("8-26").sound("grand")
    .gate(1).release(2.4).hpf(220).lpf(5600).velocity(".28 .4").gain(0.24),
  0.03, 0.36, 1.31)).room(.6).pan(.58);

const glass = hall(feel(
  note("<~!9 bb6> <~!9 eb6>").during("18-26").sound("glass")
    .gate(.18).release(2.8).hpf(1500).lpf(11800).velocity(".22 .3").gain(0.08),
  0.03, 0.4, 2.19)).delay(.36).delaysync(3 / 4).delayfeedback(.5).room(.66).pan(.72);

// The window: a narrow band of noise between 6 and 11 kHz, slowly moving.
const window = feel(
  sound("white*4").hpf(perlin.seed(7).range(6300, 7200)).lpf(11200)
    .gain(perlin.seed(8).range(0.22, 0.32)),
  0.04, 0.4, 2.87).pan(sine.slow(28).range(.44, .56));

export default song(
  { title: "Window Seat at Eleven", bpm: 60, bars: 26, seed: 223, each: hall, master },
  {
    pad,
    body,
    sub,
    window,
    0.35: { grand },
    0.6: { glass },
  },
);
