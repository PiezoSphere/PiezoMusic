// Bicycle Bell Parade — happy, G major, 118 bpm, 48 bars (98 s).
//
// A bells-first track: a two-bar vibraphone riff that hops, a glass echo that answers it, a
// bouncing bass, and a kit that is mostly shaker and rim. Built for a phone speaker, so the
// top end is the melody and not a decoration.
// Sections: 0-8 bass and shaker, 8-18 the riff, 18-28 glass answers, 28-42 everything with a
// clap, 42-48 out.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.05, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(2.1).roomlp(5000).roomdim(2000).roompredelay(0.02);
const comp = { threshold: -20, ratio: 2.5, attack: 0.014, release: 0.17, makeup: 3.3 };
const master = { gain: 3.1, ceiling: -2.6, compressor: comp };

const changes = "<G6 Em7 C6 D7>";
const riff = "8-48";

// The riff: vibes, four notes a bar, bouncing between the third and the fifth.
const vibes = hall(feel(
  note(`<[b5 g5 d5 g5 b5 g5 d6 b5] [e5 g5 b5 g5 e6 b5 g5 e5] [c6 g5 e5 g5 c6 e5 g5 c6]
  [d6 a5 f#5 a5 d6 f#5 a5 d6]>`).during(riff).sound("vibraphone").gate(.55).release(.35)
    .hpf(360).lpf(11000).velocity("1 .7 .85 .7 .95 .7 .85 .7").gain(0.3),
  0.008, 0.12, 1.31)).delay(.2).delaysync(3 / 8).delayfeedback(.28).room(.3).pan(.48);

// Glass: an echo of the riff's top note, off to the right.
const echo = hall(feel(
  note("<~ g6 ~ d6 ~ b5 ~ d6> <~ b5 ~ g5 ~ e5 ~ g5>").during("18-46").sound("glass")
    .gate(.35).release(.6).hpf(1500).lpf(14000)
    .velocity(".55 .7 .5 .65").gain(0.18),
  0.012, 0.18, 1.73)).delay(.3).delaysync(3 / 8).delayfeedback(.36).room(.42).pan(.7);

// Keys: short off-beat stabs, the chord under the riff.
const keys = hall(feel(
  chord(changes).voicing("close").anchor("c5").struct("<~ x ~ x>")
    .sound("keys").velocity(".7 .9").hpf(300).lpf(5400).gain(0.24),
  0.009, 0.12, 0.31)).room(.2).pan(.4);

// Pad: a light bed, barely audible, keeping the low mids together.
const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("pad")
    .adsr(0.25, 0.4, 0.5, 0.6).gate(0.9).hpf(210).lpf(2400).gain(0.08),
).room(.28).pan(.52);

// Bass: a bouncing root-fifth-sixth walk.
const bass = feel(
  chord(changes).rootNotes(2).struct("x ~ x x ~ x x ~")
    .sound("bass").gate(.75).adsr(0.006, 0.14, 0.45, 0.06)
    .hpf(42).lpf(520).lpenv(1.6).velocity("1 .82 .9 .8").gain(0.3),
  0.005, 0.08, 0.97).duck(0.2, 0.12);

// Kit: kick on one and three, rim on two and four, shaker eighths, a clap late.
const kick = feel(
  sound("kick@3 ~ kick@2 ~").lpf(2500).velocity("1 .85").gain(0.4),
  0.006, 0.08, 1.21);
const rim = feel(
  sound("<~ rim ~ rim>").velocity("~ .85 ~ .95").hpf(420).lpf(8200).gain(0.34),
  0.007, 0.12, 1.47).pan(.42).room(.18);
const shaker = feel(
  stack(
    sound("[shaker hh:1]*4").velocity(".55 .8 .5 .75").hpf(2900).lpf(14500).gain(0.3),
    sound("[hh:2 ~ hh:4 ~]*4").velocity(".3 .44").hpf(6400).lpf(15500).gain(0.34),
  ),
  0.01, 0.18, 1.61).pan(rand.seed(2.61).range(.58, .74)).room(.18).during("8-46");
const clap = feel(
  sound("<~ ~ ~ cp>").velocity("~ ~ ~ .7").hpf(700).lpf(9000).gain(0.26),
  0.01, 0.16, 1.83).pan(.56).room(.24).during("28-46");

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6000, 7000)).lpf(14300)
    .gain(perlin.seed(8).range(0.065, 0.1)),
  0.02, 0.24, 2.87).pan(sine.slow(14).range(.4, .6));

export default song(
  { title: "Bicycle Bell Parade", bpm: 118, bars: 48, seed: 107, each: hall, master },
  {
    keys,
    pad,
    bass,
    air,
    0.25: { vibes },
    0.4: { kick, rim, shaker, echo },
    0.55: { clap },
  },
);
