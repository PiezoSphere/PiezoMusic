// Nine Lamps — festive, C mixolydian, 104 bpm, 40 bars (92 s).
//
// Nine small lights on a wall: a marimba pattern in sevens, a low hand drum, a shaker that
// carries the top, and a glass figure that keeps answering. Mixolydian, so the loop has a
// flat seventh and sounds like it is smiling rather than resolving.
// Sections: 0-8 drums and shaker, 8-18 the sevens, 18-28 glass answers, 28-38 everything,
// 38-40 out.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.1, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(2.1).roomlp(5100).roomdim(1950).roompredelay(0.019);
const comp = { threshold: -19, ratio: 2.7, attack: 0.012, release: 0.15, makeup: 3.3 };
const master = { gain: 3, ceiling: -2.6, compressor: comp };

const changes = "<C6 Am7 F6 Bb7>";

// Marimba: a seven-in-sixteen figure, so every bar is a rotation of the one before.
const marimba = hall(feel(
  note(`<c5(7,16) eb5(7,16) g5(7,16) bb5(7,16)>`).during("8-40")
    .sound("marimba").gate(.55).release(.22).hpf(330).lpf(9400)
    .velocity("1 .8 .9 .85 .95 .8").gain(0.32),
  0.008, 0.12, 1.31)).delay(.18).delaysync(3 / 8).delayfeedback(.24).room(.28).pan(.5);

// Glass: the answer, two octaves up, on the last third of each bar.
const glass = hall(feel(
  note(`<[~@3 c6 g5] [~@3 a5 e5] [~@3 f6 c6] [~@3 d6 bb5]>`).during("18-40")
    .sound("glass").gate(.35).release(.7).hpf(1500).lpf(14500)
    .velocity(".75 .9 .8 .95").gain(0.2),
  0.012, 0.18, 1.73)).delay(.24).delaysync(3 / 8).delayfeedback(.32).room(.36).pan(.68);

// Low drum: a pulse and a syncopation, nothing more.
const low = feel(
  stack(
    sound("bd ~ ~ bd ~ bd ~ ~").velocity("1 .8 .85").lpf(2600).gain(0.34),
    sound("tom(3,16)").velocity(".7 .85").hpf(60).lpf(3600).gain(0.26),
  ),
  0.006, 0.1, 1.21);
const high = feel(
  sound("ht(5,16)").velocity(".65 .8 .6").hpf(150).lpf(7600).gain(0.28),
  0.008, 0.12, 1.47).pan(.36).room(.18);

const shaker = feel(
  stack(
    sound("[shaker ~ shaker shaker ~ shaker shaker ~]*1").velocity(".6 .82 .5 .78")
      .hpf(2900).lpf(15000).gain(0.32),
    sound("[hh:2 ~ hh:4 ~ hh:3 ~ hh:1 ~]*1").velocity(".3 .44 .36 .48").hpf(6600)
      .lpf(15800).gain(0.32),
  ),
  0.01, 0.16, 1.61).pan(rand.seed(2.61).range(.58, .74)).room(.16);

const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(0.5, 0.6, 0.75, 0.9).gate(1).hpf(200).lpf(2400).gain(0.1),
).room(.3).pan(.52);

const bass = feel(
  chord(changes).rootNotes(2).struct("x ~ x ~ x x ~ x")
    .sound("bass").gate(.7).adsr(0.006, 0.15, 0.45, 0.06)
    .hpf(42).lpf(500).lpenv(1.5).velocity("1 .84 .92 .8").gain(0.3),
  0.005, 0.08, 0.97).duck(0.24, 0.13);

const claps = feel(
  sound("<~ ~ cp ~ ~ ~ cp ~>").velocity("~ .8 ~ .85").hpf(600).lpf(9600).gain(0.26),
  0.01, 0.16, 2.19).pan(.56).room(.22).during("28-38");

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6200, 7300)).lpf(15000)
    .gain(perlin.seed(8).range(0.055, 0.085)),
  0.02, 0.2, 2.87).pan(sine.slow(13).range(.4, .6));

export default song(
  { title: "Nine Lamps", bpm: 104, bars: 40, seed: 197, each: hall, master },
  {
    low,
    high,
    shaker,
    pad,
    air,
    0.25: { marimba, bass },
    0.4: { glass },
    0.55: { claps },
  },
);
