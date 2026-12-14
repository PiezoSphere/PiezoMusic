// Velvet Curtain — romantic, E flat major, 72 bpm, 28 bars (93 s).
//
// Slow and wide: a brass pad holding long chords, a grand picking out single notes on top, a
// sub that only moves when the chord does. There is no kit at all until the last third, and
// then it is one soft kick and a shaker you can hardly hear.
// Sections: 0-8 brass and grand, 8-16 the sub and the shaker, 16-24 the melody, 24-28 out.
import { chord, curve, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.12, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(5.2).roomlp(3600).roomdim(950).roompredelay(0.045);
const comp = { threshold: -24, ratio: 2, attack: 0.04, release: 0.32, makeup: 3 };
const master = { gain: 3.3, ceiling: -2.6, compressor: comp };

// E flat major, two bars a chord: the curtain going up slowly.
const changes = "<Ebmaj7!2 Cm9!2 Abmaj9!2 Bb7sus4!2>";
const opening = curve([1100, 1600, 2400, 2900, 2200, 1500]).slow(9);

// Brass pad: the sound of a theatre pit, filtered so it never gets brassy.
const brass = hall(
  chord(changes).voicing("close").anchor("c4").sound("brassChord")
    .adsr(1.4, 1.2, 0.85, 2.8).gate(1.06).hpf(170).lpf(opening).gain(0.14),
).room(.56).pan(.5);

// A warm pad doubling an octave down: the body of the chord.
const body = hall(
  chord(changes).voicing("close").anchor("c3").sound("warmPad")
    .adsr(1.6, 1.2, 0.88, 2.6).gate(1.06).hpf(150).lpf(1900).gain(0.13),
).room(.5).pan(.46);

// Grand: single notes, never a chord, an octave above the voicing.
const grand = hall(feel(
  note(`<~ eb5 ~ g5> <~ c5 ~ eb5> <~ ab4 ~ c5> <~ bb4 ~ eb5>`)
    .sound("grand").gate(1).release(.8).hpf(260).lpf(6800)
    .velocity(".7 .9 .6 .8").gain(0.34),
  0.016, 0.22, 0.31)).room(.52).pan(.58);

// Sub: the floor of the room. One note a bar and a half.
const sub = feel(
  chord(changes).rootNotes(2).struct("x@5 ~ x@1").sound("sub")
    .adsr(0.25, 0.8, 0.9, 1.2).gate(1).velocity(".85 1").gain(0.23),
  0.012, 0.14, 0.97).duck(0.12, 0.4).during("8-28");

// Kick and shaker: one soft kick a bar, sixteenth shaker, both buried.
const kick = feel(
  sound("kickSoft@3 ~@3").lpf(1500).velocity("1 .7").gain(0.24),
  0.008, 0.12, 1.21).during("16-28");
const shaker = feel(
  stack(
    sound("[shaker ~ shaker ~ shaker ~ shaker shaker]*1").velocity(".4 .55 .38 .58")
      .hpf(2600).lpf(13000).gain(0.24),
    sound("[hh:4 ~ hh:2 ~]*2").velocity(".24 .34").hpf(6200).lpf(15200).gain(0.3),
  ),
  0.014, 0.26, 1.61).pan(rand.seed(2.27).range(.58, .72)).room(.26).during("8-28");

// The melody: vibes, long notes, arriving late and leaving early.
const tune = hall(feel(
  note(`<[~@2 bb5@2 g5@2] [~@3 eb5@3] [~@2 ab5@2 f5@2] [~@4 bb5@2]>`).during("16-27")
    .sound("vibraphone").gate(.9).release(.8).hpf(300).lpf(9800)
    .velocity("1 .85 .9").gain(0.26),
  0.015, 0.2, 1.73)).delay(.26).delaysync(3 / 8).delayfeedback(.36).room(.5).pan(.64);

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6200, 7400)).lpf(12900)
    .gain(perlin.seed(8).range(0.125, 0.185)),
  0.03, 0.32, 2.87).pan(sine.slow(24).range(.4, .6));

export default song(
  { title: "Velvet Curtain", bpm: 72, bars: 28, seed: 131, each: hall, master },
  {
    brass,
    body,
    grand,
    air,
    0.25: { sub, shaker },
    0.4: { tune, kick },
  },
);
