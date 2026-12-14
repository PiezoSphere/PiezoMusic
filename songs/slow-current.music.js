// Slow Current — focus, A minor, 104 bpm, 76 bars (175 s).
//
// Music to work to: one wide pad that opens over the whole piece, a sub that barely moves,
// an eight-note kalimba figure that turns over every bar, and a marimba line that arrives
// at the halfway point. Nothing hurries; the sections are long on purpose.
// Sections: 0-8 pad alone, 8-20 the figure, 20-32 bell and sub, 32-44 the melody,
// 44-64 the pulse, 64-76 thinning out to the pad again.
import { chord, curve, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) =>
  p.roomsize(4.6).roomlp(3400).roomdim(900).roompredelay(0.04);
const comp = { threshold: -22, ratio: 1.8, attack: 0.05, release: 0.35, makeup: 3 };
const master = { gain: 1.8, ceiling: -2, compressor: comp };

// Two chords, two bars each: the harmony is a room, not a story.
const changes = "<Am9!2 Fmaj9!2>";
// The filter that opens over the whole piece and closes again at the end.
const opening = curve([900, 1500, 2700, 3600, 3000, 1900, 1200]).slow(11);

const pad = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("supersaw").unison(7)
    .detune(0.18).spread(1).adsr(2.5, 1.2, 0.9, 3.5).gate(1.06).hpf(240)
    .lpf(opening).phaser(0.07, 0.4, 1000, 700).chorus(0.35).gain(0.18),
).room(.55).pan(.5);

// A body an octave lower, closer to the room than to the notes.
const body = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad").adsr(2.2, 1.4, 0.9, 3)
    .gate(1.06).hpf(180).lpf(2100).gain(0.12),
).room(.45).pan(.46).during("8-70");

// Sub: the floor of the piece. It changes note and nothing else.
const sub = feel(
  chord(changes).rootNotes(1).struct("x@3 ~ x@1").sound("sub")
    .adsr(0.15, 0.6, 0.9, 0.8).gate(1).velocity(".9 1").gain(0.27),
  0.012, 0.1, 0.97).duck(0.14, 0.4).during("8-68");

// The figure: eight notes a bar, up and back, the one thing that repeats exactly.
const figure = hall(
  feel(note("<[a4 c5 e5 c5 b4 c5 e5 g5]>").during("8-70")
    .sound("kalimba").gate(0.75).release(0.25).hpf(420)
    .lpf(perlin.seed(7).range(2800, 6800)).velocity("1 .6 .8 .6 .9 .6 .75 .65")
    .gain(0.34),
  0.01, 0.16, 1.31)).delay(.28).delaysync(3 / 8).delayfeedback(.38).room(.42).pan(.56);

// Bell: one high note every two bars, a marker for the passage of time.
const bell = hall(
  feel(note("<~ e6 ~ a5> <~ c6 ~ b5>").during("20-64").sound("bell").gate(0.3)
    .release(1.6).hpf(1100).lpf(9000).velocity(".6 .8 .55 .75").gain(0.16),
  0.02, 0.24, 1.73)).delay(.34).delaysync(3 / 4).delayfeedback(.45).room(.5).pan(.66);

// The melody: long marimba notes, the only thing with a shape in the second half.
const tune = hall(
  feel(note(`<[~@2 a4@2 c5@4] [b4@6 ~@2] [~@2 g4@2 e4@4] [f4@8]>
  <[~@4 c5@4] [d5@6 ~@2] [~@2 b4@2 g4@4] [a4@8]>`).during("32-60")
    .sound("marimba").gate(0.9).release(0.5).hpf(300).lpf(6000)
    .velocity("1 .85 .9 .8").gain(0.3),
  0.012, 0.14, 2.11)).delay(.2).delaysync(3 / 8).delayfeedback(.28).room(.46).pan(.42);

// The pulse: a soft kick on one and three, a rim on four, a shaker that comes and goes.
const pulse = feel(
  sound("kickSoft@4 kickSoft@4").lpf(2000).velocity("1 .8").gain(0.3),
  0.008, 0.1, 1.21).during("44-64");
const rim = feel(
  sound("<~!3 rim>").velocity(".8").hpf(500).lpf(6000).gain(0.22),
  0.012, 0.2, 1.47).pan(.4).room(.3).during("44-64");
const shaker = feel(
  stack(
    sound("[~ shaker]*4").velocity(".4 .6 .45 .65").hpf(2400).lpf(12000)
      .gain(perlin.seed(9).range(0.22, 0.4)),
    // A quiet eighth-note tick far above the pad: presence, not a beat.
    sound("[hh:4 hh:2]*4").velocity(".34 .5").hpf(6200).lpf(15600).gain(0.46),
  ),
  0.015, 0.3, 1.61).pan(rand.seed(2.27).range(.58, .7)).room(.24).during("20-70");

// Air: a wide pink wash under everything, so the quiet bars still breathe. `hiss` is the
// half of the same idea that a phone speaker can actually reproduce: a quiet band above
// 6 kHz, which this track was missing (measured 6-16 kHz at -43 dB, the dullest in the
// catalog, which is why it read as muffled next to the others).
const hiss = feel(
  sound("white*4").hpf(perlin.seed(11).range(6200, 7400)).lpf(13500)
    .gain(perlin.seed(12).range(0.1, 0.15)),
  0.03, 0.3, 3.37).pan(sine.slow(42).range(.4, .6));

// Air: a wide pink wash under everything, so the quiet bars still breathe.
const air = feel(
  sound("white*4").hpf(perlin.seed(3).range(2400, 5000)).lpf(12000)
    .gain(perlin.seed(4).range(0.012, 0.03)),
  0.04, 0.3, 2.71).pan(sine.slow(38).range(.3, .7));

export default song(
  { title: "Slow Current", bpm: 104, bars: 76, seed: 41, each: hall, master },
  {
    pad,
    air,
    0.2: { sub, figure, body, hiss },
    0.35: { bell },
    0.5: { tune, pulse, rim, shaker },
  },
);
