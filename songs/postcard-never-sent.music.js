// Postcard Never Sent — sad, B minor, 72 bpm, 29 bars (97 s).
//
// Written but never posted: a grand playing a slow two-bar phrase, a harp that answers with
// the same shape higher and quieter, and a sub that only arrives for the last third. The
// reverb is long enough that the phrase keeps sounding after the piano has stopped.
// Sections: 0-8 grand and pad, 8-16 the harp answer, 16-26 the sub and the phrase together,
// 26-29 out on the pad.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(5.7).roomlp(3300).roomdim(880).roompredelay(0.052);
const comp = { threshold: -26, ratio: 1.9, attack: 0.05, release: 0.4, makeup: 3.5 };
const master = { gain: 3.05, ceiling: -2.6, compressor: comp };

const changes = "<Bm9 Gmaj7!2 Dmaj9 A7sus4>";

const grand = hall(feel(
  note(`<[~ f#4 b3@2] [~@2 d4 f#4@2] [~@2 b4 f#4@2] [~@2 a4 e4@2]>`)
    .sound("grand").gate(1).release(1.25).hpf(180).lpf(6200)
    .velocity("1 .82 .9").gain(0.37),
  0.02, 0.26, 0.31)).room(.55).pan(.46);

const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(1.9, 1.4, 0.88, 3.2).gate(1.08).hpf(178).lpf(1820).gain(0.16),
).room(.6).pan(.54);

// Harp: the same shape as the piano, an octave up and half a bar behind.
const harp = hall(feel(
  note(`<[~ f#5 b4@2] [~@2 d5 f#5@2] [~@2 b5 f#5@2] [~@2 a5 e5@2]>`).during("8-27")
    .sound("harp").gate(.85).release(1).hpf(340).lpf(10800)
    .velocity(".85 1 .9").gain(0.28),
  0.022, 0.28, 1.31)).delay(.3).delaysync(3 / 8).delayfeedback(.4).room(.54).pan(.62);

const sub = feel(
  chord(changes).rootNotes(2).struct("x@7 ~").sound("sub")
    .adsr(0.5, 1.2, 0.9, 1.8).gate(1).velocity(".8 1").gain(0.21),
  0.016, 0.18, 0.97).during("16-29");

const bell = hall(feel(
  note("<~!9 f#5> <~!9 b5>").during("18-29").sound("bell")
    .gate(.2).release(2.2).hpf(1280).lpf(11300).velocity(".45 .6").gain(0.12),
  0.026, 0.32, 1.73)).delay(.34).delaysync(3 / 4).delayfeedback(.46).room(.58).pan(.7);

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6300, 7450)).lpf(12600)
    .gain(perlin.seed(8).range(0.19, 0.28)),
  0.03, 0.32, 2.87).pan(sine.slow(26).range(.4, .6));

export default song(
  { title: "Postcard Never Sent", bpm: 72, bars: 29, seed: 157, each: hall, master },
  {
    grand,
    pad,
    air,
    0.25: { harp },
    0.4: { sub, bell },
  },
);
