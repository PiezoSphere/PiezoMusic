// Confetti in the Kitchen — happy, D major, 128 bpm, 60 bars (113 s).
//
// A party in a small room: a plucked hook in sixteenths, a bell line on top, hand claps, and
// a bass that never sits still. The middle section drops the kit and lets the harp carry it,
// which is what makes the last section feel like it lifts.
// Sections: 0-10 pluck and shaker, 10-24 the hook, 24-32 harp break, 32-52 everything plus
// bells, 52-60 out.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.04, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(1.8).roomlp(5400).roomdim(2400).roompredelay(0.016);
const comp = { threshold: -19, ratio: 2.8, attack: 0.011, release: 0.15, makeup: 3.5 };
const master = { gain: 3.05, ceiling: -2.6, compressor: comp };

const changes = "<D6 Bm7 G6 A7>";

// Pluck: the hook. Sixteenths, mostly on the top three strings of the chord.
const pluck = hall(feel(
  chord(changes).voicing("close").anchor("c5").struct("[x x ~ x x x ~ x x x ~ x x ~ x x]")
    .arp("2 3 1 0 1 3 2 1").sound("pluck")
    .gate(.45).release(.16).hpf(400)
    .lpf(perlin.seed(3).range(5200, 8600)).velocity("1 .7 .85 .65 .9 .7").gain(0.26),
  0.006, 0.1, 1.31)).delay(.18).delaysync(3 / 8).delayfeedback(.24).room(.26).pan(.44);

// Bell: a three-note line that lands on the last eighth of each bar.
const bell = hall(feel(
  note(`<[~@3 f#5 a5 d6] [~@3 d5 f#5 b5] [~@3 b5 d6 g6] [~@3 e5 a5 c#6]>`).during("32-58")
    .sound("bell").gate(.35).release(.8).hpf(1250).lpf(14000)
    .velocity(".8 .95 .85").gain(0.2),
  0.008, 0.14, 1.73)).delay(.24).delaysync(3 / 8).delayfeedback(.3).room(.32).pan(.66);

// Harp: the break. Arpeggios, up and down, no kit under them.
const harp = hall(feel(
  note(`<[d5 f#5 a5 d6 a5 f#5 a5 d6] [b4 d5 f#5 b5 f#5 d5 f#5 b5]
    [g4 b4 d5 g5 d5 b4 d5 g5] [a4 c#5 e5 a5 e5 c#5 e5 a5]>`)
    .during("24-34").sound("harp").gate(.6).release(.3).hpf(420).lpf(11000)
    .velocity("1 .7 .85 .7 .95 .7 .85 .7").gain(0.3),
  0.009, 0.12, 2.19)).delay(.2).delaysync(3 / 8).delayfeedback(.26).room(.36).pan(.56);

// Keys: chord stabs on the off-beats, short and bright.
const keys = hall(feel(
  chord(changes).voicing("close").anchor("c5").struct("<~ x@2 ~ x@2>")
    .sound("keys").velocity(".75 .95").hpf(280).lpf(5600).gain(0.22),
  0.008, 0.12, 0.31)).room(.2).pan(.38);

const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("pad")
    .adsr(0.2, 0.4, 0.5, 0.5).gate(0.9).hpf(210).lpf(2500).gain(0.08),
).room(.26).pan(.52);

// Bass: syncopated, and it never plays the same figure twice in a row.
const bass = feel(
  chord(changes).rootNotes(2).struct("<x ~ x [~ x] x x ~> <x x ~ x [x ~] ~ x>")
    .sound("bass").gate(.7).adsr(0.005, 0.13, 0.42, 0.06)
    .hpf(42).lpf(540).lpenv(1.7).velocity("1 .8 .9 .85 .75 .8").gain(0.3),
  0.005, 0.08, 0.97).duck(0.24, 0.12);

const kick = feel(
  sound("kick@3 ~ kick@2 ~").lpf(2600).velocity("1 .88").gain(0.42),
  0.006, 0.08, 1.21).during("10-24 34-58");
const snare = feel(
  stack(
    sound("<~ snareSoft ~ snareSoft>").velocity("~ .85 ~ .95").hpf(320).lpf(9500).gain(0.4),
    sound("~ cp ~ cp").velocity("~ .55 ~ .6").hpf(650).lpf(7200).gain(0.18),
  ),
  0.008, 0.12, 1.47).pan(.52).room(.2).during("10-24 34-58");
const shaker = feel(
  stack(
    sound("[shaker hh:1]*4").velocity(".55 .8 .5 .78").hpf(2900).lpf(14800).gain(0.3),
    sound("[hh:3 ~ hh:4 ~]*4").velocity(".3 .46").hpf(6500).lpf(15500).gain(0.34),
  ),
  0.01, 0.18, 1.61).pan(rand.seed(2.27).range(.58, .74)).room(.18);
const clap = feel(
  sound("<~ cp@2 ~ cp@3>").velocity("~ .75 ~ .8").hpf(750).lpf(9500).gain(0.24),
  0.01, 0.16, 1.83).pan(.58).room(.24).during("34-54");

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6000, 7100)).lpf(14400)
    .gain(perlin.seed(8).range(0.06, 0.095)),
  0.02, 0.24, 2.87).pan(sine.slow(12).range(.4, .6));

export default song(
  { title: "Confetti in the Kitchen", bpm: 128, bars: 60, seed: 109, each: hall, master },
  {
    pluck,
    keys,
    pad,
    bass,
    air,
    shaker,
    0.25: { kick },
    0.4: { snare, clap },
    0.55: { bell, harp },
  },
);
