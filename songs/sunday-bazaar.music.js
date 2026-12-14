// Sunday Bazaar — happy, A mixolydian, 126 bpm, 40 bars (76.2 s).
//
// A market street at ten in the morning: a kalimba hook over a swung pluck pattern, toms
// and hand claps, and a bell that answers from the next stall.
// Sections: 0-4 kalimba and shaker, 4-12 bass and pluck, 12-24 the hook, 24-32 the
// percussion, 32-40 the last round and out.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.14, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) =>
  p.roomsize(2.0).roomlp(4600).roomdim(1300).roompredelay(0.018);
const comp = { threshold: -17, ratio: 2, attack: 0.02, release: 0.16, makeup: 2 };
const master = { gain: 2.7, ceiling: -2, compressor: comp };

// A7 F#m7 Bm7 E7, one a bar, ten times round: bright, no minor-key weight.
const changes = "<A7 F#m7 Bm7 E7>";
const hook = "12-32";

// Kalimba: the hook, five notes up and three down, then the same an octave lower.
const kalimba = hall(
  feel(stack(
    note(`<[e5@2 a5@2 b5 c6@3] [b5@3 a5 e5@2 f#5 g#5]
      [a5@3 f#5 c#5@2 f#5 a5] [a5@2 b5 a5 e5@4]>`).during(hook),
    note(`<[a4@2 c#5@2 e5 f#5@3] [e5@3 c#5 a4@2 b4 c#5]
      [f#5@3 e5 b4@2 d5 e5] [e5@2 f#5 e5 b4@4]>`).during("32-40"),
  ).sound("kalimba").gate(0.85).release(0.35).hpf(380).lpf(7200)
    .velocity("1 .8 .9 .75").gain(0.42),
  0.008, 0.14, 0.19)).delay(.2).delaysync(3 / 8).delayfeedback(.3).room(.32).pan(.6);

// A warm pad under it all: the shade between the stalls, filling the low mids.
const pad = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("warmPad")
    .adsr(0.5, 0.45, 0.7, 0.9).gate(1.05).hpf(260).lpf(2000).velocity(".8").gain(0.16),
).room(.4).pan(.5).during("4-40");

// Pluck: the chord over the sixteenths, swung hard, the pulse of the street.
const pluck = hall(
  feel(chord(changes).voicing("rootless").anchor("a5").arp("<[0 1 2 3 2 3 1 2]*2>")
    .sound("pluck").gate(0.5).release(0.12).hpf(600)
    .lpf(perlin.seed(6).range(2400, 5200)).velocity("[1 .5 .7 .55 .9 .5 .65 .6]*2")
    .gain(0.26),
  0.007, 0.12, 0.79)).delay(.22).delaysync(3 / 16).delayfeedback(.32).room(.26).pan(.36);

// Bass: root, fifth, octave — a walking market bass, always on the beat.
const bass = feel(
  chord(changes).rootNotes(2).struct("x ~ x x ~ x ~ x")
    .sound("bass").gate(.85).adsr(0.005, 0.13, 0.45, 0.06).hpf(36).lpf(560).lpenv(1.7)
    .velocity("1 .8 .9 .7 .85 .75").gain(0.4),
  0.006, 0.1, 0.97).duck(.3, 0.14).during("4-40");

// Percussion: a soft kick, hand clap on two and four, toms answering the hook, shaker.
const kick = feel(
  sound("kickSoft@2 kickSoft ~ <kickSoft@2 [kickSoft ~ ~ kickSoft]>").lpf(2800)
    .velocity("1 .8").gain(0.42),
  0.007, 0.1, 1.21).during("24-40");
const clap = feel(
  stack(
    sound("~ ~ ~ cp").velocity("~ ~ ~ .9").hpf(320).gain(0.3),
    sound("~ ~ ~ rim").late(0.004).hpf(1400).gain(0.16),
  ),
  0.01, 0.16, 1.43).room(.3).during("24-40");
const toms = feel(
  sound("<~!3 [~ ht mt]>").velocity("~ .8 1").hpf(80).lpf(4200).gain(0.28),
  0.012, 0.2, 1.61).pan(.62).room(.4).during("16-40");
const shaker = feel(
  sound("[~ shaker]*4").velocity(".55 .9 .6 1").hpf(2100).lpf(11000).gain(0.42),
  0.013, 0.24, 1.83).pan(rand.seed(2.19).range(.58, .72)).room(.16).during("0-40");

// Bell: an answer from the far side of the street, only in the last section.
const bell = feel(
  note("<~ e6 ~ a5> <~ c#6 ~ f#6>").sound("bell").gate(0.35).release(1.4)
    .hpf(1000).lpf(9500).velocity(".7 .9 .6 .85").gain(0.18),
  0.02, 0.24, 2.29).delay(.3).delaysync(3 / 8).delayfeedback(.42).room(.42).pan(.72)
  .during("32-40");

export default song(
  { title: "Sunday Bazaar", bpm: 126, bars: 40, seed: 14, each: hall, master },
  { kalimba, pluck, shaker, bass, pad, toms, 0.3: { kick, clap }, 0.45: { bell } },
);
