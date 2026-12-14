// Copper Kettle Hour — chill, G major, 78 bpm, 36 bars (111 s).
//
// The slow part of an afternoon: a five-note key figure that leaves gaps, a sub that only
// marks the bar line, a brushed rim and a shaker that drift, and a glass figure that turns up
// upstairs once the tea is made. Lo-fi by feel, not by noise: the top end is a quiet glass
// and a shaker, so it still has air on a phone speaker.
// Sections: 0-8 keys and crackle, 8-16 the beat, 16-24 glass upstairs, 24-32 the tune,
// 32-36 out to keys and crackle.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

// Behind the beat, uneven: swing on the eighths, a few milliseconds of drift, soft accents.
const feel = (p, t, v, o) =>
  p.swing(0.12, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const room = (p) => p.roomsize(2.6).roomlp(4200).roomdim(1400).roompredelay(0.028);
const comp = { threshold: -22, ratio: 2.4, attack: 0.02, release: 0.2, makeup: 3 };
const master = { gain: 3.4, ceiling: -2.5, compressor: comp };

// G major, one chord a bar, the four-chord loop of a kitchen table.
const changes = "<Gmaj7 Em9 Am9 D7sus4>";

// Keys: the comp. Short, low, and it never fills the bar; the gaps are the point.
const keys = room(feel(
  chord(changes).voicing("rootless").anchor("c5")
    .struct("<x@2 x x@2 x> <x@2 ~ x x@2>")
    .sound("keys").velocity(".8 .95 .7 .85").hpf(220).lpf(3400).gain(0.3),
  0.011, 0.16, 0.31)).room(.28).pan(.44);

// Grand: one held note a bar, an octave over the comp. The "recorded in a room" layer.
const grand = room(feel(
  chord(changes).voicing("close").anchor("c6").add(12)
    .struct("<x@2 ~ x@2 ~>").sound("grand").velocity(".42 .55 .38 .5")
    .hpf(320).lpf(6800).gate(1).release(.5).gain(0.5),
  0.014, 0.2, 0.63)).room(.32).pan(.6).during("8-32");

// Bed: a warm pad under everything, one chord a bar, no attack to speak of. It is what
// makes the sparse bars add up to a track instead of a series of clicks.
const bed = room(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(0.9, 0.9, 0.85, 1.6).gate(1.05).hpf(180).lpf(2300).gain(0.13),
).room(.4).pan(.5);

// Bass: root on the one, a fifth late in the bar.
const bass = feel(
  chord(changes).rootNotes(2).struct("x ~ ~ x ~ ~ x ~")
    .sound("bass").gate(.85).adsr(0.008, 0.18, 0.5, 0.08)
    .hpf(34).lpf(400).lpenv(1.2).velocity("1 .82 .88").gain(0.29),
  0.006, 0.1, 0.97).duck(0.3, 0.18);

// Rim and shaker: the softest kit that still keeps time. The shaker is the top end.
const rim = feel(
  stack(
    sound("<~ rimclick ~ [~ rimclick]>").velocity("~ .85 ~ .7")
      .hpf(400).lpf(7200).gain(0.55),
    sound("[~ ~ shaker ~ ~ shaker ~ shaker]*1").velocity(".55 .8 .5 .75")
      .hpf(2400).lpf(13500).gain(0.42),
  ),
  0.012, 0.18, 1.47).speed(rand.seed(2.07).range(0.97, 1.03)).pan(.42)
  .room(.18).during("8-32");

// A far, quiet hat line: presence above 6 kHz that reads as air, not as a beat.
const air = feel(
  sound("[hh:4 ~ hh:2 ~ hh:4 ~ hh:1 ~]*1").velocity(".34 .46 .3 .42")
    .hpf(6000).lpf(15500).gain(0.62),
  0.02, 0.3, 1.83).pan(rand.seed(2.43).range(.62, .76)).room(.3).during("16-32");

// Air: a continuous band of quiet noise above 6 kHz, the "open window" of the track. Without
// a layer like this a sparse lo-fi mix reads dull on a phone speaker, which is exactly what
// went wrong with `slow-current`.
const hiss = feel(
  sound("white*4").hpf(perlin.seed(7).range(6000, 7200)).lpf(13500)
    .gain(perlin.seed(8).range(0.1, 0.145)),
  0.03, 0.2, 2.87).pan(sine.slow(14).range(.42, .58));

// Glass: a four-note figure upstairs, the brightest thing in the mix by design.
const glass = room(feel(
  note("<[g5@2 b5 a5 d6@2] [~ e5 g5 b5@2] [a5@2 d6 c6 g5@2] [f5 a5 c6 e6@2]>")
    .during("16-32").sound("glass").gate(.55).release(.5)
    .hpf(1400).lpf(13000).velocity("1 .7 .85 .6").gain(0.3),
  0.016, 0.22, 2.19)).delay(.26).delaysync(3 / 8).delayfeedback(.34).room(.42).pan(.68);

// The tune: kalimba, five notes, arriving in the last third and answering itself.
const tune = room(feel(
  note(`<[~ d5 e5 g5@2] [~@2 b4 d5 e5@2] [~ g5 a5 b5@2] [~@2 a5 g5 e5]>`)
    .during("24-34").sound("kalimba").gate(.85).release(.35)
    .hpf(420).lpf(8600).velocity("1 .8 .9 .7").gain(0.34),
  0.014, 0.16, 2.53)).delay(.2).delaysync(3 / 8).delayfeedback(.3).room(.4).pan(.52);

// Vinyl: crackle and a thin wash, under everything, wide.
const vinyl = feel(
  stack(
    sound("[crackle ~ ~ crackle ~ ~ crackle ~]*2").hpf(760).lpf(7200).gain(0.15),
    sound("white*4").hpf(perlin.seed(5).range(1600, 3200)).lpf(9000)
      .gain(perlin.seed(6).range(0.015, 0.04)),
  ),
  0.03, 0.4, 2.71).pan(sine.slow(20).range(.3, .7));

export default song(
  { title: "Copper Kettle Hour", bpm: 78, bars: 36, seed: 57, each: room, master },
  {
    keys,
    bed,
    bass,
    vinyl,
    0.25: { rim, grand, hiss },
    0.4: { glass, air },
    0.55: { tune },
  },
);
