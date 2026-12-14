// The Last Good Day — sad, E minor, 64 bpm, 25 bars (94 s).
//
// A remembered afternoon, not a bad one: a grand playing a four-note figure that keeps
// resolving to the third, a warm pad underneath, a vibraphone that doubles the figure an
// octave up in the second half. No drums, and the reverb is longer than the notes.
// Sections: 0-6 grand and pad, 6-14 the figure, 14-22 the vibes double it, 22-25 out.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(5.4).roomlp(3500).roomdim(900).roompredelay(0.048);
const comp = { threshold: -25, ratio: 2, attack: 0.045, release: 0.38, makeup: 3.4 };
const master = { gain: 3.05, ceiling: -2.6, compressor: comp };

// E minor, two chords a bar: a rocking minor, which is what memory sounds like.
const changes = "<Em9 Cmaj7!2 Am9 B7sus4>";

const grand = hall(feel(
  note(`<[~ b4 e4@2] [~@2 g4 b4@2] [~@2 e5 b4@2] [~@2 d5 f#4@2]>`)
    .sound("grand").gate(1).release(1.3).hpf(180).lpf(6400)
    .velocity("1 .85 .9").gain(0.38),
  0.02, 0.26, 0.31)).room(.56).pan(.46);

const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(1.8, 1.4, 0.88, 3.2).gate(1.08).hpf(180).lpf(1850).gain(0.16),
).room(.6).pan(.54);

const sub = feel(
  chord(changes).rootNotes(2).struct("x@7 ~").sound("sub")
    .adsr(0.4, 1, 0.9, 1.6).gate(1).velocity(".8 1").gain(0.2),
  0.016, 0.18, 0.97).during("6-25");

// The vibes double, an octave up, so the last section is bright as well as sad.
const vibes = hall(feel(
  note(`<[~ b5 e5@2] [~@2 g5 b5@2] [~@2 e6 b5@2] [~@2 d6 f#5@2]>`).during("14-24")
    .sound("vibraphone").gate(.85).release(.9).hpf(320).lpf(9600)
    .velocity(".85 1 .9").gain(0.26),
  0.022, 0.28, 1.31)).delay(.28).delaysync(3 / 8).delayfeedback(.4).room(.54).pan(.62);

const bell = hall(feel(
  note("<~!7 b5> <~!7 e6>").during("18-25").sound("bell")
    .gate(.2).release(2).hpf(1300).lpf(11400).velocity(".5 .65").gain(0.13),
  0.026, 0.32, 1.73)).delay(.32).delaysync(3 / 4).delayfeedback(.44).room(.56).pan(.7);

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6300, 7400)).lpf(12700)
    .gain(perlin.seed(8).range(0.18, 0.27)),
  0.03, 0.32, 2.87).pan(sine.slow(24).range(.4, .6));

export default song(
  { title: "The Last Good Day", bpm: 64, bars: 25, seed: 151, each: hall, master },
  {
    grand,
    pad,
    air,
    0.25: { sub },
    0.4: { vibes },
    0.55: { bell },
  },
);
