// Lemonade Stand — happy, C major, 124 bpm, 52 bars (101 s).
//
// A four-chord loop, a marimba hook built on the major pentatonic, a bell answer, and a kit
// that stays out of the way of both. The second half turns the hook over and puts the bell
// where the marimba was.
// Sections: 0-8 keys and shaker, 8-20 the hook, 20-32 the bell answer, 32-46 both, the hook
// an octave up, 46-52 out on the loop.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.06, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(1.9).roomlp(5200).roomdim(2200).roompredelay(0.018);
const comp = { threshold: -20, ratio: 2.6, attack: 0.012, release: 0.16, makeup: 3.4 };
const master = { gain: 3.1, ceiling: -2.6, compressor: comp };

// C major, one chord a bar: the oldest, sunniest loop there is.
const changes = "<C6 A7 Dm7 G7>";

// Keys: off-beat comps, bright and short.
const keys = hall(feel(
  chord(changes).voicing("close").anchor("c5").struct("<~ x@2 ~ x@2>")
    .sound("keys").velocity(".8 1").hpf(260).lpf(5200).gain(0.26),
  0.008, 0.12, 0.31)).room(.2).pan(.42);

// Pad: a thin bed so the hook has air under it.
const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("pad")
    .adsr(0.3, 0.5, 0.55, 0.7).gate(0.9).hpf(200).lpf(2600).gain(0.09),
).room(.3).pan(.5);

// Bass: root and fifth, walking into the next bar.
const bass = feel(
  chord(changes).rootNotes(2).struct("x ~ x x ~ x [~ x]")
    .sound("bass").gate(.8).adsr(0.006, 0.16, 0.45, 0.07)
    .hpf(40).lpf(500).lpenv(1.5).velocity("1 .8 .9 .85 .75").gain(0.3),
  0.005, 0.08, 0.97).duck(0.22, 0.14);

// The hook: marimba, major pentatonic, four bars long, and it fits the chord every time.
const hook = hall(feel(
  note(`<[c5 d5 e5 g5@2 e5 d5] [a4 c5 e5 a5@2 g5 e5] [d5 e5 f5 a5@2 g5 f5] [g5@2 f5 d5 b4@2 d5]>`)
    .during("8-52").sound("marimba").gate(.7).release(.28).hpf(320).lpf(9200)
    .velocity("1 .8 .9 .85 .8 .7").gain(0.34),
  0.009, 0.12, 1.31)).delay(.2).delaysync(3 / 8).delayfeedback(.26).room(.26).pan(.52);

// Bell: the same hook's answer, half a bar later and an octave up.
const bell = hall(feel(
  note(`<[~@4 g5 a5 g5] [~@4 e5 g5 e5] [~@4 a5 f5 d5] [~@4 d5 b4 g4]>`)
    .during("20-52").sound("bell").gate(.4).release(.9).hpf(1200).lpf(13500)
    .velocity(".8 .95 .8").gain(0.2),
  0.012, 0.16, 1.73)).delay(.24).delaysync(3 / 8).delayfeedback(.3).room(.34).pan(.66);

// Kit: kick on one and three, a soft snare on two and four, shaker eighths.
const kick = feel(
  sound("kick@3 ~ kick@2 ~").lpf(2400).velocity("1 .85").gain(0.42),
  0.006, 0.08, 1.21);
const snare = feel(
  stack(
    sound("<~ snareSoft ~ snareSoft>").velocity("~ .8 ~ .9").hpf(300).lpf(9000).gain(0.4),
    sound("~ cp ~ cp").velocity("~ .5 ~ .55").hpf(600).lpf(7000).gain(0.16),
  ),
  0.008, 0.12, 1.47).pan(.5).room(.2).during("8-52");
const shaker = feel(
  stack(
    sound("[shaker hh:1]*4").velocity(".55 .8 .5 .75").hpf(2800).lpf(14500).gain(0.3),
    sound("[hh:2 ~ hh:4 ~]*4").velocity(".3 .44").hpf(6400).lpf(15500).gain(0.34),
  ),
  0.01, 0.18, 1.61).pan(rand.seed(2.27).range(.58, .74)).room(.18).during("8-52");

// The hook an octave up in the last stretch: harps, so it reads as a different instrument.
const harp = hall(feel(
  note(`<c6 d6 e6 g6@2 e6 d6> <g5 a5 c6 e6@2 d6 c6>`).during("32-48")
    .sound("harp").gate(.6).release(.4).hpf(500).lpf(12000)
    .velocity(".6 .75 .65 .8 .7 .6").gain(0.2),
  0.011, 0.14, 2.19)).delay(.22).delaysync(3 / 8).delayfeedback(.24).room(.34).pan(.6);

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6000, 7000)).lpf(14200)
    .gain(perlin.seed(8).range(0.07, 0.105)),
  0.02, 0.24, 2.87).pan(sine.slow(16).range(.4, .6));

export default song(
  { title: "Lemonade Stand", bpm: 124, bars: 52, seed: 103, each: hall, master },
  {
    keys,
    pad,
    bass,
    air,
    0.25: { hook, kick },
    0.4: { snare, shaker },
    0.55: { bell, harp },
  },
);
