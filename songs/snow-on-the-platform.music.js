// Snow on the Platform — sad, D minor, 68 bpm, 28 bars (99 s).
//
// A station at night, nobody on it: a grand with the sustain pedal down, a single high bell
// every other bar, a pad that sounds like cold air, and a sub you feel rather than hear.
// The middle section is piano alone with the reverb doing the work.
// Sections: 0-8 grand and pad, 8-16 bell and sub, 16-24 the phrase twice, 24-28 out.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(5.9).roomlp(3200).roomdim(850).roompredelay(0.055);
const comp = { threshold: -26, ratio: 1.9, attack: 0.05, release: 0.42, makeup: 3.5 };
const master = { gain: 3.05, ceiling: -2.6, compressor: comp };

// D minor, one chord a bar, the last chord a suspension that never lifts.
const changes = "<Dm9 Bbmaj7 Gm9 A7sus4>";

const grand = hall(feel(
  chord(changes).voicing("rootless").anchor("c5").struct("<x@3 ~ x@2 x@3>")
    .arp("0 2 1 3").sound("grand").gate(1).release(1.2)
    .hpf(170).lpf(6000).velocity("1 .8 .85").gain(0.36),
  0.018, 0.24, 0.31)).room(.56).pan(.46);

const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(2.2, 1.6, 0.88, 3.6).gate(1.08).hpf(170).lpf(1800).gain(0.15),
).room(.62).pan(.54);

// The phrase: piano again, an octave up, arriving in the second half.
const phrase = hall(feel(
  note(`<[~@2 d5 f5@2] [~@2 f5 d5@2] [~@2 g5 bb5@2] [~@2 a5 e5@2]>`).during("16-28")
    .sound("grand").gate(1).release(1.4).hpf(240).lpf(6600)
    .velocity("1 .85 .9").gain(0.3),
  0.02, 0.26, 1.31)).room(.52).pan(.6);

const sub = feel(
  chord(changes).rootNotes(2).struct("x@7 ~").sound("sub")
    .adsr(0.5, 1.2, 0.9, 1.8).gate(1).velocity(".8 1").gain(0.22),
  0.014, 0.16, 0.97).during("8-28");

// Bell: one note every two bars, very high, very long.
const bell = hall(feel(
  note("<~!7 d6> <~!7 a5> <~!7 bb5> <~!7 f5>").during("8-28").sound("bell")
    .gate(.2).release(2.4).hpf(1250).lpf(11200)
    .velocity(".55 .7").gain(0.15),
  0.026, 0.32, 1.73)).delay(.32).delaysync(3 / 4).delayfeedback(.44).room(.58).pan(.68);

const glass = hall(feel(
  note("<~!9 f6> <~!9 d7>").during("18-28").sound("glass")
    .gate(.18).release(1.8).hpf(1750).lpf(12800).velocity(".38 .5").gain(0.1),
  0.028, 0.36, 2.19)).delay(.38).delaysync(3 / 4).delayfeedback(.48).room(.6).pan(.76);

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6300, 7500)).lpf(12600)
    .gain(perlin.seed(8).range(0.17, 0.245)),
  0.03, 0.32, 2.87).pan(sine.slow(28).range(.4, .6));

export default song(
  { title: "Snow on the Platform", bpm: 68, bars: 28, seed: 149, each: hall, master },
  {
    grand,
    pad,
    air,
    0.25: { sub, bell },
    0.4: { phrase },
    0.55: { glass },
  },
);
