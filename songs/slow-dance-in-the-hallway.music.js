// Slow Dance in the Hallway — romantic, C major, 88 bpm, 36 bars (98 s).
//
// The one with a beat: a harp arpeggio in waltz time against a straight four, keys on the
// off-beats, a soft kick and a rim, and a grand melody that keeps returning to the same three
// notes. It is meant to be almost a dance, not quite one.
// Sections: 0-8 harp and keys, 8-18 the kick and the rim, 18-30 the melody, 30-36 out.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.13, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(4.1).roomlp(4100).roomdim(1200).roompredelay(0.034);
const comp = { threshold: -22, ratio: 2.3, attack: 0.025, release: 0.26, makeup: 3.2 };
const master = { gain: 3.3, ceiling: -2.6, compressor: comp };

const changes = "<Cmaj7 Am9 Fmaj9 G7sus4>";

// Harp: three notes on the beat, one off it. The lilt is the point.
const harp = hall(feel(
  chord(changes).voicing("rootless").anchor("c5").struct("<x@2 x@2 x@3 x>")
    .arp("0 1 2 3 2 1 3 2").sound("harp")
    .gate(.8).release(.45).hpf(360).lpf(10800)
    .velocity("1 .75 .9 .7").gain(0.32),
  0.011, 0.16, 0.31)).delay(.2).delaysync(3 / 8).delayfeedback(.28).room(.42).pan(.46);

// Keys: two comps, late, soft.
const keys = hall(feel(
  chord(changes).voicing("rootless").anchor("c4").struct("<x@2 ~ x@2>")
    .sound("keys").velocity(".75 .85").hpf(240).lpf(3400).gain(0.26),
  0.012, 0.18, 0.63)).room(.4).pan(.56);

// Pad: the hallway itself.
const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(0.9, 0.8, 0.85, 1.8).gate(1.05).hpf(190).lpf(2200).chorus(0.18).gain(0.14),
).room(.48).pan(.5);

// Bass: root on one, fifth on three, the simplest possible dance figure.
const bass = feel(
  chord(changes).rootNotes(2).struct("x@3 ~ x@3 ~").sound("bass")
    .gate(.9).adsr(0.008, 0.2, 0.55, 0.09).hpf(36).lpf(420).lpenv(1.2)
    .velocity("1 .85").gain(0.3),
  0.007, 0.1, 0.97).duck(0.28, 0.18);

// Kick and rim: one and three, two and four, both soft.
const kick = feel(
  stack(
    sound("kickSoft@3 ~ kickSoft@3 ~").lpf(1700).velocity("1 .7").gain(0.3),
    sound("[~ ~ ~ shaker ~ ~ ~ shaker]*1").velocity(".5 .66").hpf(2600).lpf(13200).gain(0.24),
  ),
  0.008, 0.12, 1.21).during("8-34");
const rim = feel(
  stack(
    sound("<~ rimclick ~ rimclick>").velocity("~ .8 ~ .72").hpf(400).lpf(6800).gain(0.4),
    sound("[hh:2 ~ hh:4 ~]*4").velocity(".26 .38").hpf(6100).lpf(15200).gain(0.3),
  ),
  0.014, 0.22, 1.47).pan(.44).room(.26).during("8-34");

// The melody: grand, three notes it keeps coming back to.
const tune = hall(feel(
  note(`<[~@2 e5 g5@2] [~@2 a5 g5 e5@2] [~@2 f5 a5@2] [~@2 g5 d5@2]>`)
    .during("18-34").sound("grand").gate(.95).release(.6).hpf(280).lpf(6600)
    .velocity("1 .85 .9 .8").gain(0.34),
  0.014, 0.18, 1.73)).delay(.22).delaysync(3 / 8).delayfeedback(.3).room(.46).pan(.62);

// A glass note at the turn, upstairs.
const glass = hall(feel(
  note("<~!4 g6> <~!4 e6> <~!4 a6>").during("22-36").sound("glass")
    .gate(.22).release(1.3).hpf(1650).lpf(13400).velocity(".5 .65").gain(0.13),
  0.02, 0.26, 2.19)).delay(.32).delaysync(3 / 4).delayfeedback(.42).room(.5).pan(.7);

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6200, 7300)).lpf(13000)
    .gain(perlin.seed(8).range(0.13, 0.19)),
  0.03, 0.3, 2.87).pan(sine.slow(18).range(.4, .6));

export default song(
  { title: "Slow Dance in the Hallway", bpm: 88, bars: 36, seed: 137, each: hall, master },
  {
    harp,
    keys,
    pad,
    bass,
    air,
    0.25: { kick },
    0.4: { rim, tune },
    0.55: { glass },
  },
);
