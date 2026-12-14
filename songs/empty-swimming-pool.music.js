// Empty Swimming Pool — sad, A minor, 66 bpm, 26 bars (95 s).
//
// The sound of a pool in October: a grand playing one note at a time, a low pad that holds
// the room, a bell that marks the turn of each phrase, and nothing percussive at all. Long
// releases, a very long reverb, and a great deal of space between the notes.
// Sections: 0-6 grand and pad, 6-12 the low sub, 12-20 the bell phrases, 20-26 out.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(5.6).roomlp(3400).roomdim(900).roompredelay(0.05);
const comp = { threshold: -26, ratio: 1.9, attack: 0.05, release: 0.4, makeup: 3.4 };
const master = { gain: 3.05, ceiling: -2.6, compressor: comp };

// A minor, two bars a chord: the tonic never resolves anywhere, which is the point.
const changes = "<Am9!2 Fmaj9!2 Cmaj7!2 Em7!2>";

// Grand: one line, mostly single notes, lots of air. The melody is the harmony here.
const grand = hall(feel(
  note(`<[~ e5@3 a4@2] [~@3 a4@2 e4@2] [~ g4@3 c5@2] [~@3 b4@2 e4@2]>
  <[~ c5@2 b4 a4@2] [~@3 f4@2 a4@2] [~ e4@3 g4@2] [~@3 d4@2 b3@2]>`)
    .sound("grand").gate(1).release(1.1).hpf(180).lpf(6200)
    .velocity("1 .8 .9 .75").gain(0.38),
  0.018, 0.24, 0.31)).room(.55).pan(.48);

// Pad: the room, not a chord progression. Two voices, nothing in the middle.
const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(2, 1.4, 0.88, 3.4).gate(1.08).hpf(180).lpf(1900).gain(0.15),
).room(.6).pan(.52);

// Sub: one held note every two bars, the floor of the pool.
const sub = feel(
  chord(changes).rootNotes(2).struct("x@7 ~").sound("sub")
    .adsr(0.4, 1, 0.9, 1.6).gate(1).velocity(".8 1").gain(0.22),
  0.014, 0.16, 0.97).during("6-26");

// Bell: one note a bar in the middle section, high enough to hang over everything.
const bell = hall(feel(
  note(`<~ a5 ~ e6> <~ f5 ~ c6> <~ g5 ~ e6> <~ b5 ~ d5>`).during("12-26").sound("bell")
    .gate(.25).release(2.2).hpf(1200).lpf(11500)
    .velocity(".6 .75 .55 .7").gain(0.16),
  0.024, 0.3, 1.73)).delay(.3).delaysync(3 / 4).delayfeedback(.42).room(.56).pan(.64);

// A glass note once every six bars, at the corners: the only bright thing.
const glass = hall(feel(
  note("<~!5 a6> <~!5 e6>").during("14-26").sound("glass")
    .gate(.2).release(1.6).hpf(1700).lpf(13000).velocity(".4 .55").gain(0.1),
  0.026, 0.34, 2.19)).delay(.36).delaysync(3 / 4).delayfeedback(.46).room(.58).pan(.74);

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6300, 7400)).lpf(12700)
    .gain(perlin.seed(8).range(0.17, 0.26)),
  0.03, 0.32, 2.87).pan(sine.slow(26).range(.4, .6));

export default song(
  { title: "Empty Swimming Pool", bpm: 66, bars: 26, seed: 139, each: hall, master },
  {
    grand,
    pad,
    air,
    0.25: { sub },
    0.4: { bell },
    0.55: { glass },
  },
);
