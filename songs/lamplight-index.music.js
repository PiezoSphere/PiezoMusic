// Lamplight Index — focus, C dorian, 96 bpm, 44 bars (110 s).
//
// One figure, a hundred times: an eight-note pluck arpeggio that turns over every bar, a pad
// that opens across the whole piece, and nothing else that asks for attention. The marimba
// answers the figure in the second half, an octave down and always late by an eighth.
// Sections: 0-8 pad and figure, 8-20 the counter-line, 20-32 the filter opens, 32-42 the
// full stack, 42-44 out to the pad.
import { chord, curve, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(3.6).roomlp(3600).roomdim(1100).roompredelay(0.032);
const comp = { threshold: -23, ratio: 2.1, attack: 0.03, release: 0.24, makeup: 3 };
const master = { gain: 3.3, ceiling: -2.5, compressor: comp };

// Two chords, two bars each. The harmony is a room, not a story: that is the brief.
const changes = "<Cm9!2 F9!2>";
// The filter that opens through the middle and closes at the end.
const opening = curve([1200, 1800, 2800, 3400, 2900, 2000, 1400]).slow(9);

const pad = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("supersaw").unison(7)
    .detune(0.16).spread(1).adsr(1.6, 1, 0.9, 2.6).gate(1.06).hpf(260)
    .lpf(opening).chorus(0.3).gain(0.17),
).room(.5).pan(.5);

// The body: a warm pad an octave down, so the figure has something to sit on.
const body = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(1.2, 1, 0.9, 2).gate(1.06).hpf(180).lpf(2100).gain(0.13),
).room(.42).pan(.46).during("8-44");

// Sub: the floor. It changes note and nothing else, for 110 seconds.
const sub = feel(
  chord(changes).rootNotes(2).struct("x@3 ~ x@1").sound("sub")
    .adsr(0.12, 0.5, 0.9, 0.6).gate(1).velocity(".9 1").gain(0.27),
  0.01, 0.1, 0.97).duck(0.14, 0.3);

// The figure: eight notes a bar, up and back, identical every bar. The whole point.
const figure = hall(feel(
  note("<[c5 eb5 g5 bb5 g5 eb5 g5 c5]>").sound("pluck")
    .gate(.6).release(.22).hpf(380).lpf(6200)
    .velocity("1 .55 .8 .6 .9 .55 .75 .62").gain(0.32),
  0.01, 0.14, 1.31)).delay(.24).delaysync(3 / 8).delayfeedback(.3).room(.36).pan(.44);

// The counter-line: the same notes an octave down, on the off-beats, marimba.
const counter = hall(feel(
  note("<[~ c4 ~ eb4 ~ g4 ~ eb4]>").during("8-42").sound("marimba")
    .gate(.8).release(.4).hpf(300).lpf(7000)
    .velocity(".7 .9 .65 .85").gain(0.26),
  0.012, 0.16, 1.73)).delay(.2).delaysync(3 / 8).delayfeedback(.26).room(.4).pan(.6);

// Bell: one high note every two bars. A marker for time passing, not a tune.
const bell = hall(feel(
  note("<~!7 g6> <~!7 bb6> <~!7 c6> <~!7 eb6>").during("20-42").sound("bell")
    .gate(.25).release(1.4).hpf(1300).lpf(12000)
    .velocity(".5 .7").gain(0.15),
  0.02, 0.24, 2.19)).delay(.3).delaysync(3 / 4).delayfeedback(.4).room(.5).pan(.68);

// Kit: a soft kick on one and three, a shaker on the eighths, hats above 6 kHz.
const pulse = feel(
  sound("kickSoft@4 kickSoft@4").lpf(1800).velocity("1 .78").gain(0.3),
  0.008, 0.1, 1.21).during("20-42");
const shaker = feel(
  stack(
    sound("[~ shaker]*4").velocity(".45 .62 .48 .66").hpf(2500).lpf(13000).gain(0.32),
    sound("[hh:4 hh:2]*4").velocity(".26 .4").hpf(6000).lpf(15200).gain(0.36),
  ),
  0.014, 0.26, 1.61).pan(rand.seed(2.61).range(.56, .7)).room(.2).during("14-42");

// Air: the white band above 6 kHz that keeps a steady piece from going grey.
const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6200, 7400)).lpf(13000)
    .gain(perlin.seed(8).range(0.13, 0.19)),
  0.03, 0.3, 2.87).pan(sine.slow(26).range(.38, .62));

export default song(
  { title: "Lamplight Index", bpm: 96, bars: 44, seed: 79, each: hall, master },
  {
    pad,
    figure,
    sub,
    air,
    0.25: { body, shaker },
    0.4: { counter },
    0.55: { bell, pulse },
  },
);
