// Steady Hands — focus, E minor, 100 bpm, 48 bars (115 s).
//
// Work music with a pulse: a kalimba ostinato that never breaks, a low pad that swells and
// settles, a kick on one and three so the bar has a floor, and a grand piano note every
// fourth bar that arrives like a door closing somewhere else in the building.
// Sections: 0-8 pad and kick, 8-18 the ostinato, 18-30 piano markers, 30-44 everything,
// 44-48 out.
import { chord, curve, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(3.4).roomlp(3800).roomdim(1150).roompredelay(0.03);
const comp = { threshold: -22, ratio: 2.2, attack: 0.025, release: 0.22, makeup: 3.1 };
const master = { gain: 3.4, ceiling: -2.5, compressor: comp };

// E minor, one chord a bar, four bars round: a loop you can forget, on purpose.
const changes = "<Em9 Cmaj9 Gmaj7 D6>";
const swell = curve([1500, 2200, 3200, 2600, 1800]).slow(10);

const pad = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("pad").unison(3)
    .detune(0.14).spread(.9).adsr(1.4, 0.9, 0.88, 2.2).gate(1.06)
    .hpf(250).lpf(swell).gain(0.2),
).room(.48).pan(.5);

const body = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(1, 0.9, 0.88, 1.8).gate(1.06).hpf(180).lpf(2000).gain(0.13),
).room(.4).pan(.44);

// The ostinato: twelve notes a bar in sixteenths, the same shape under every chord.
const ostinato = hall(feel(
  note("<[e5 b4 e5 g5 b4 e5 g5 b4 e5 g5 b4 e5]>").sound("kalimba")
    .gate(.5).release(.18).hpf(420)
    .lpf(perlin.seed(3).range(4800, 7600))
    .velocity("1 .5 .7 .55 .85 .5 .65 .55 .9 .5 .7 .6").gain(0.3),
  0.008, 0.12, 1.31)).delay(.2).delaysync(3 / 8).delayfeedback(.24).room(.3).pan(.46);

// Bass: two long notes a bar, ducked under the kick.
const bass = feel(
  chord(changes).rootNotes(2).struct("x@3 x@3 ~ x@2").sound("bass")
    .gate(.9).adsr(0.01, 0.24, 0.55, 0.1).hpf(36).lpf(420).lpenv(1.3)
    .velocity("1 .85 .9").gain(0.3),
  0.007, 0.1, 0.97).duck(0.34, 0.18);

// Kick and shaker: the floor and the air. Nothing else.
const kick = feel(
  sound("kickSoft@4 kickSoft@4").lpf(2000).velocity("1 .8").gain(0.32),
  0.008, 0.1, 1.21).during("8-46");
const shaker = feel(
  stack(
    sound("[shaker ~ shaker ~ shaker ~ shaker shaker]*2").velocity(".5 .68 .5 .74")
      .hpf(2700).lpf(13500).gain(0.3),
    sound("[hh:3 ~ hh:3 ~]*4").velocity(".26 .38").hpf(6200).lpf(15200).gain(0.34),
  ),
  0.013, 0.24, 1.61).pan(rand.seed(2.61).range(.58, .72)).room(.2).during("14-46");

// The marker: one grand note every four bars, low enough to be a floorboard.
const marker = hall(feel(
  note("<b3!3 ~ e4!3 ~ c4!3 ~ g3!3 ~>").during("18-44").sound("grand")
    .gate(1).release(1.1).hpf(260).lpf(6200)
    .velocity(".55 .7 .5 .65").gain(0.34),
  0.016, 0.2, 2.19)).room(.44).pan(.62);

// A bell far up, twice in the last third: the one bright accent in the piece.
const bell = hall(feel(
  note("<~!5 b6> <~!5 e6>").during("30-44").sound("bell")
    .gate(.2).release(1.5).hpf(1400).lpf(12500).velocity(".5 .65").gain(0.14),
  0.02, 0.24, 2.53)).delay(.3).delaysync(3 / 4).delayfeedback(.4).room(.5).pan(.7);

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6200, 7400)).lpf(12800)
    .gain(perlin.seed(8).range(0.095, 0.135)),
  0.03, 0.3, 2.87).pan(sine.slow(24).range(.38, .62));

export default song(
  { title: "Steady Hands", bpm: 100, bars: 48, seed: 83, each: hall, master },
  {
    pad,
    bass,
    air,
    0.25: { body, kick, ostinato },
    0.4: { shaker, marker },
    0.55: { bell },
  },
);
