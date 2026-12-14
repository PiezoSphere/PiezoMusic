// Paper Kite Morning — happy, G major, 118 bpm, 48 bars (97.6 s).
//
// Sunlight on a kitchen floor: a marimba tune that climbs and steps back, a harp answering
// it, a plucked arp underneath, and a small kit that only arrives once the tune is known.
// Sections: 0-4 marimba alone, 4-12 bass and shaker, 12-24 the tune, 24-36 the kit,
// 36-44 the answer, 44-48 out.
import { chord, note, perlin, rand, saw, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.08, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) =>
  p.roomsize(2.4).roomlp(5000).roomdim(1400).roompredelay(0.02);
const comp = { threshold: -16, ratio: 2.1, attack: 0.02, release: 0.18, makeup: 2 };
const master = { gain: 2.0, ceiling: -1.5, compressor: comp };

// The four chords of a good morning, one a bar, twelve times round.
const changes = "<Gmaj7 D6 Em7 Cmaj7>";
const verse = "12-36";
const answer = "36-44";

// Marimba: the tune. Four bars that rise, four that settle, and the answer an octave up.
const tuneA = note(`<[d5@2 g5@2 a5 b5@3] [a5@3 f#5 d5@2 e5 f#5]
  [g5@3 e5 b4@2 e5 g5] [g5@2 a5 g5 d5@4]>`);
const tuneB = note(`<[e5@2 g5@2 c6 b5@3] [d6@3 b5 g5@2 a5 b5]
  [c6@3 b5 a5@2 g5 e5] [a5@2 b5 a5 g5@4]>`);
const marimba = hall(
  feel(stack(
    tuneA.during(verse),
    tuneB.during(answer),
    // Bars 0-12 and 44-48: broken chords instead, so the tune has a floor to stand on.
    chord(changes).voicing("close").anchor("d6").arp("<[0 2 3 2 1 3 2 0] [3 2 1 2 3 2 1 0]>")
      .during("4-12 44-48"),
  ).sound("marimba").velocity(".95 .75 1 .8").hpf(330).lpf(10500).gain(0.5),
  0.008, 0.12, 0.17)).delay(.18).delaysync(3 / 8).delayfeedback(.26).room(.3).pan(.6);

// Harp: the harmony, on the off-beats, one chord a bar.
const harp = hall(
  feel(chord(changes).voicing("rootless").anchor("c5")
    .struct("<[~ x ~ x ~ x ~ x] [~ x ~ x ~ x x ~]>")
    .sound("harp").gate(1.4).release(.3).velocity(".7 .95 .7 .85").hpf(240)
    .gain(0.22),
  0.01, 0.14, 0.71)).room(.24).pan(.4);

// Pluck: sixteenths that spell the chord, quiet under everything, opening as the loop goes.
const arp = hall(
  feel(chord(changes).voicing().anchor("g5").arp("<[0 1 2 3]*2>")
    .sound("pluck").gate(0.6).release(0.16).hpf(560)
    .lpf(perlin.seed(5).range(2800, 6200)).velocity("[1 .6 .8 .6 .7 .9]*2").gain(0.2),
  0.006, 0.1, 1.07)).delay(.22).delaysync(3 / 16).delayfeedback(.3).room(.28).pan(.68);

// A soft pad under the tune only: it lifts the section that carries the melody.
const pad = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("warmPad")
    .adsr(0.6, 0.5, 0.75, 1.1).gate(1.05).hpf(320).lpf(2400).velocity(".8").gain(0.11),
).room(.42).pan(.44).during("12-46");

// Bass: the root on the one and the three, a fifth walking into the next bar.
const bass = feel(
  chord(changes).rootNotes(2).struct("x@3 ~ x@2 x")
    .sound("bass").gate(.9).adsr(0.005, 0.14, 0.5, 0.06).hpf(36).lpf(520).lpenv(1.6)
    .velocity("1 .8 .85 .7").gain(0.34),
  0.006, 0.1, 0.93).duck(.3, 0.14).during("4-48");

// Kit: a light kick, a snare on two and four, shaker eighths, all late by a hair.
const kick = feel(
  sound("kickSoft@2 ~ kickSoft@2 <kickSoft@2 ~>").lpf(2600).velocity("1 .8")
    .gain(0.4),
  0.007, 0.1, 1.21).during("24-48");
const snare = feel(
  stack(
    sound("~ ~ ~ cp").velocity("~ ~ ~ .8").hpf(300).gain(0.26),
    sound("~ snareSoft ~ ~").velocity("~ .5").hpf(200).gain(0.2),
  ),
  0.009, 0.14, 1.43).room(.28).during("24-48");
const shaker = feel(
  sound("[~ shaker]*4").velocity(".5 .75 .55 .9").hpf(1800).lpf(11000).gain(0.42),
  0.012, 0.22, 1.67).pan(rand.seed(2.83).range(.56, .68)).room(.16).during("4-48");

// A bell on every chord change of the answer: the kite catching the light.
const bell = feel(
  note("<~ d6 ~ g6> <~ e6 ~ a5>").sound("bell").gate(0.4).release(1.2).hpf(900)
    .lpf(9000).velocity(".7 .9 .6 .8").gain(0.16),
  0.02, 0.2, 2.31).delay(.3).delaysync(3 / 8).delayfeedback(.4).room(.4).pan(.5)
  .during(answer);

export default song(
  { title: "Paper Kite Morning", bpm: 118, bars: 48, seed: 5, each: hall, master },
  { marimba, bass, shaker, harp, arp, pad, 0.3: { kick, snare }, 0.45: { bell } },
);
