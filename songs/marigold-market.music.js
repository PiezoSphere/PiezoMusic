// Marigold Market — festive, D major, 112 bpm, 48 bars (103 s).
//
// Hand drums, a shaker that will not sit still, and a marimba hook that plays against the
// beat instead of on it. The pattern is Euclidean (five hits in sixteen), so the bar never
// quite lands where you expect. Bells arrive for the second half.
// Sections: 0-8 drums and shaker, 8-20 marimba hook, 20-32 bells, 32-44 everything with
// claps, 44-48 out on the drums.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.07, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(2.2).roomlp(5000).roomdim(1900).roompredelay(0.02);
const comp = { threshold: -19, ratio: 2.7, attack: 0.012, release: 0.15, makeup: 3.4 };
const master = { gain: 2.5, ceiling: -2.6, compressor: comp };

const changes = "<D6 Bm7 G6 A7>";

// Hand drums: a low tom on the pulse, a high one Euclidean, a conga-ish rim in the gaps.
const low = feel(
  stack(
    sound("tom(5,16) ~").velocity(".9 .75 .85").hpf(60).lpf(3400).gain(0.4),
    sound("bd ~ ~ bd ~").velocity("1 .8").lpf(2600).gain(0.26),
  ),
  0.006, 0.1, 1.21);
const high = feel(
  stack(
    sound("ht(7,16)").velocity(".7 .85 .65").hpf(140).lpf(7200).gain(0.3),
    sound("lt(3,8)").velocity(".6 .75").hpf(100).lpf(5200).gain(0.24),
  ),
  0.008, 0.12, 1.47).pan(.38).room(.2);
const shaker = feel(
  stack(
    sound("[shaker ~ shaker shaker ~ shaker ~ shaker]*1").velocity(".6 .85 .5 .78")
      .hpf(2900).lpf(15000).gain(0.32),
    sound("[hh:2 hh:4 ~ hh:1 ~ hh:3 ~]*1").velocity(".3 .46 .38").hpf(6600).lpf(15800).gain(0.32),
  ),
  0.01, 0.16, 1.61).pan(rand.seed(2.27).range(.58, .74)).room(.16);

// Marimba: the hook, syncopated, four bars long.
const marimba = hall(feel(
  note(`<[d5 ~ f#5 a5 ~ f#5 d5 ~] [b4 ~ d5 f#5 ~ d5 b4 ~]
  [g4 ~ b4 d5 ~ b4 g5 ~] [a4 ~ c#5 e5 ~ c#5 a5 ~]>`).during("8-48").sound("marimba")
    .gate(.6).release(.25).hpf(330).lpf(9800)
    .velocity("1 .85 .92 .8 .95 .85").gain(0.34),
  0.008, 0.12, 1.73)).delay(.18).delaysync(3 / 8).delayfeedback(.24).room(.28).pan(.52);

// Bells: short, high, and they double the hook's last note.
const bells = hall(feel(
  note("<~!5 d6 ~!2 a5> <~!5 f#5 ~!2 b5> <~!5 d6 ~!2 g5> <~!5 e5 ~!2 a5>").during("20-48")
    .sound("bell").gate(.3).release(.7).hpf(1300).lpf(14500)
    .velocity(".7 .9").gain(0.18),
  0.01, 0.16, 2.19)).delay(.22).delaysync(3 / 8).delayfeedback(.28).room(.32).pan(.7);

// Bass: root on one, fifth on the and-of-two, and a run into the next bar every fourth.
const bass = feel(
  chord(changes).rootNotes(2).struct("<x ~ ~ x ~ x ~ ~> <x ~ ~ x ~ x x ~>")
    .sound("bass").gate(.7).adsr(0.006, 0.15, 0.42, 0.06)
    .hpf(42).lpf(500).lpenv(1.6).velocity("1 .85 .9 .8").gain(0.3),
  0.005, 0.08, 0.97).duck(0.24, 0.13);

// Claps and rim: the crowd in the market, arriving last.
const claps = feel(
  stack(
    sound("~ ~ cp ~ ~ cp@2 ~ ~").velocity("~ .8 ~ .85").hpf(600).lpf(9500).gain(0.24),
    sound("<~ rim ~ rim>").velocity("~ .75 ~ .85").hpf(500).lpf(8600).gain(0.26),
  ),
  0.01, 0.16, 2.53).pan(.56).room(.24).during("32-46");

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6200, 7200)).lpf(15000)
    .gain(perlin.seed(8).range(0.055, 0.085)),
  0.02, 0.2, 2.87).pan(sine.slow(11).range(.4, .6));

export default song(
  { title: "Marigold Market", bpm: 112, bars: 48, seed: 181, each: hall, master },
  {
    low,
    high,
    shaker,
    bass,
    air,
    0.25: { marimba },
    0.4: { bells },
    0.55: { claps },
  },
);
