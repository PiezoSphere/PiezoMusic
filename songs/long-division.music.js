// Long Division — focus, D dorian, 92 bpm, 40 bars (104 s).
//
// A vibraphone ostinato in fifths, a pad that swells on the bar line, a shaker that is
// barely there, and a marimba answer that only appears in the last third. Modal on purpose:
// two chords, no cadence, nothing to resolve while you are working.
// Sections: 0-8 pad alone, 8-20 the vibes, 20-32 the answer, 32-38 everything, 38-40 out.
import { chord, curve, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(3.9).roomlp(3700).roomdim(1150).roompredelay(0.034);
const comp = { threshold: -23, ratio: 2.1, attack: 0.03, release: 0.24, makeup: 3 };
const master = { gain: 3.35, ceiling: -2.6, compressor: comp };

// D dorian: two chords, four bars a piece, and the loop never leaves the mode.
const changes = "<Dm9!4 G9!4>";
const opening = curve([1400, 2100, 3000, 2700, 1900, 1600]).slow(8);

const pad = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("supersaw").unison(7)
    .detune(0.17).spread(1).adsr(2, 1.2, 0.9, 2.8).gate(1.06).hpf(250)
    .lpf(opening).chorus(0.28).gain(0.18),
).room(.52).pan(.5);

const body = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(1.4, 1, 0.9, 2.2).gate(1.06).hpf(180).lpf(2000).gain(0.13),
).room(.44).pan(.56);

// The ostinato: six notes, then the same six down a step. Series, not a tune.
const vibes = hall(feel(
  note("<[d5 a4 d5 f5 a4 d5] [c5 g4 c5 e5 g4 c5]>").sound("vibraphone")
    .gate(.7).release(.5).hpf(320).lpf(8800)
    .velocity("1 .55 .7 .6 .85 .55").gain(0.3),
  0.01, 0.14, 1.31)).delay(.22).delaysync(3 / 8).delayfeedback(.26).room(.4).pan(.46);

const sub = feel(
  chord(changes).rootNotes(2).struct("x@6 ~").sound("sub")
    .adsr(0.1, 0.5, 0.9, 0.7).gate(1).velocity(".85 1").gain(0.26),
  0.01, 0.1, 0.97).duck(0.15, 0.3);

// The answer: marimba, an octave down, on the off-beats. Late by an eighth, always.
const answer = hall(feel(
  note("<[~ d4 ~ f4 ~ a4 ~ f4]> <[~ c4 ~ e4 ~ g4 ~ e4]>").during("20-38")
    .sound("marimba").gate(.75).release(.35).hpf(300).lpf(7200)
    .velocity(".7 .9 .65 .85").gain(0.24),
  0.014, 0.16, 1.73)).delay(.2).delaysync(3 / 8).delayfeedback(.24).room(.38).pan(.62);

// Shaker and a hat tick: the only percussion, both above the pad.
const shaker = feel(
  stack(
    sound("[~ shaker ~ shaker]*2").velocity(".5 .68 .45 .62").hpf(2600)
      .lpf(13500).gain(0.3),
    sound("[hh:4 ~ hh:1 ~]*4").velocity(".3 .42").hpf(6100).lpf(15200).gain(0.34),
  ),
  0.013, 0.24, 1.61).pan(rand.seed(2.27).range(.58, .72)).room(.2).during("8-38");

// A kick on one, soft, so the piece has a floor rather than a pulse.
const pulse = feel(
  sound("kickSoft@4 kickSoft@4").lpf(1700).velocity("1 .75").gain(0.26),
  0.008, 0.1, 1.21).during("20-38");

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6200, 7300)).lpf(13000)
    .gain(perlin.seed(8).range(0.14, 0.2)),
  0.03, 0.3, 2.87).pan(sine.slow(30).range(.38, .62));

export default song(
  { title: "Long Division", bpm: 92, bars: 40, seed: 97, each: hall, master },
  {
    pad,
    vibes,
    sub,
    air,
    0.25: { body, shaker },
    0.4: { answer },
    0.55: { pulse },
  },
);
