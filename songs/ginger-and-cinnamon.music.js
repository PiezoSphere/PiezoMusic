// Ginger and Cinnamon — festive, G major, 108 bpm, 44 bars (98 s).
//
// A kitchen at the end of the year: a plucked hook in a bouncing rhythm, a shaker and a snap
// keeping time, a warm bass, and tubular bells landing on the corners. The break is snaps and
// bells only, which is the joke.
// Sections: 0-8 pluck and shaker, 8-20 bass and snaps, 20-30 the bells, 30-40 everything with
// the marimba doubling, 40-44 out.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.09, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(2.4).roomlp(4800).roomdim(1750).roompredelay(0.022);
const comp = { threshold: -20, ratio: 2.6, attack: 0.014, release: 0.16, makeup: 3.2 };
const master = { gain: 3.6, ceiling: -3.4, compressor: comp };

const changes = "<G6 Em7 C6 D7>";

// Pluck: the hook, and it is a rhythm as much as a melody.
const pluck = hall(feel(
  chord(changes).voicing("rootless").anchor("c5").struct("<[x ~ x x ~ x x ~] [x ~ x ~ x x ~ x]>")
    .arp("2 3 1 2 0 1 3 2").sound("pluck")
    .gate(.5).release(.18).hpf(450).lpf(8800)
    .velocity("1 .8 .92 .78 .95").gain(0.28),
  0.007, 0.1, 1.31)).delay(.18).delaysync(3 / 8).delayfeedback(.24).room(.26).pan(.44);

// Keys: the chord, short, on the second half of the bar.
const keys = hall(feel(
  chord(changes).voicing("close").anchor("c5").struct("<~@2 x@2 ~ x@2>")
    .sound("keys").velocity(".8 1").hpf(280).lpf(5600).gain(0.22),
  0.008, 0.12, 0.63)).room(.2).pan(.38).during("8-44");

const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(0.4, 0.5, 0.7, 0.8).gate(1).hpf(200).lpf(2300).gain(0.1),
).room(.3).pan(.52);

const bass = feel(
  chord(changes).rootNotes(2).struct("x ~ x x ~ x ~ x")
    .sound("bass").gate(.7).adsr(0.006, 0.15, 0.45, 0.06)
    .hpf(42).lpf(500).lpenv(1.5).velocity("1 .84 .92 .8").gain(0.3),
  0.005, 0.08, 0.97).duck(0.22, 0.12);

// Snaps and shaker: the percussion, both of them hand-made.
const snaps = feel(
  stack(
    sound("<~ ~ snap ~ ~ snap ~ snap>").velocity("~ .85 ~ .8 ~ .9").hpf(900)
      .lpf(10500).gain(0.3),
    sound("[shaker shaker ~ shaker shaker ~ shaker ~]*1").velocity(".55 .8 .5 .72")
      .hpf(2900).lpf(14800).gain(0.3),
  ),
  0.01, 0.16, 1.47).pan(rand.seed(2.07).range(.5, .66)).room(.2).during("8-44");

const tick = feel(
  sound("[hh:4 ~ hh:2 ~ hh:1 ~ hh:4 ~]*1").velocity(".3 .44 .34 .5")
    .hpf(6600).lpf(15700).gain(0.32),
  0.014, 0.22, 1.83).pan(rand.seed(2.43).range(.6, .76)).room(.16).during("20-44");

// Tubular bells: the corners, four bars apart, the loudest bright thing in the mix.
const bells = feel(
  note("<~!3 g5> <~!3 d6> <~!3 b5> <~!3 e6>").during("20-44").sound("tubularBells")
    .gate(.6).release(1.6).hpf(900).lpf(15000).velocity(".75 .9").gain(0.2),
  0.016, 0.24, 2.19).room(.42).pan(.7);

// Marimba: doubles the hook an octave down in the last stretch.
const marimba = hall(feel(
  chord(changes).voicing("close").anchor("c4").struct("<[x ~ x x ~ x x ~] [x ~ x ~ x x ~ x]>")
    .arp("2 3 1 2 0 1 3 2").sound("marimba")
    .gate(.55).release(.2).hpf(300).lpf(8400)
    .velocity(".8 1 .85").gain(0.24),
  0.009, 0.12, 2.53)).room(.3).pan(.58).during("30-42");

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6200, 7200)).lpf(14900)
    .gain(perlin.seed(8).range(0.055, 0.085)),
  0.02, 0.2, 2.87).pan(sine.slow(12).range(.4, .6));

export default song(
  { title: "Ginger and Cinnamon", bpm: 108, bars: 44, seed: 193, each: hall, master },
  {
    pluck,
    pad,
    snaps,
    air,
    0.25: { bass, keys },
    0.4: { bells, tick },
    0.55: { marimba },
  },
);
