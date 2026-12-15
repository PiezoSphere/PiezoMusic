// Window Seat at Eleven — sleep, E flat major, 60 bpm, 32 bars (128 s).
//
// A night train: a moving pad and a warm pad body drift through a sixteen-bar
// progression played twice (Ebmaj9 Cm9 Abmaj9 Bb6 Gm7 Cm9 Fm9 Bb7sus4 Ebmaj9 Bb/D Cm7
// Abmaj9 Fm9 Gm7 Abmaj9 Bb7sus4), a grand piano plays an eight-bar phrase of long-short
// three-note cells twice, a three-note harp arpeggio rolls under it, a low pink rumble
// and a moving window noise band carry the view, glass glints mark the stations, and a
// very soft low-passed heartbeat is the wheels. No sharp attacks.
// Sections: 0-6 pad, warm body, sub, pink rumble and window noise; 6-8 very soft
// heartbeat enters; 8-16 grand piano's eight-bar phrase; 16-24 grand rests and harp and
// glass glints carry the middle; 24-30 the grand phrase returns with harp and glass;
// 30-32 heartbeat, harp and glass leave and the grand finishes over pad, body, sub,
// rumble and window.
import { chord, note, perlin, rand, sine, song, sound } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.47).range(1 - v, 1));

const hall = (p) => p.roomsize(6.2).roomlp(2700).roomdim(700).roompredelay(0.058);
const comp = { threshold: -24.5, ratio: 3.4, attack: 0.025, release: 0.3, makeup: 4.1 };
const master = { gain: 2.7, ceiling: -3.1, compressor: comp };

const changes = "<Ebmaj9 Cm9 Abmaj9 Bb6 Gm7 Cm9 Fm9 Bb7sus4 Ebmaj9 Bb/D Cm7 Abmaj9 Fm9 Gm7 Abmaj9 Bb7sus4>";
const swell = curve([0.62, 0.88, 1, 0.94, 1, 0.84, 0.6]).slow(4);

// Pad: a moving chord whose filter opens and closes every eight bars.
const pad = hall(
  chord(changes).voicing("rootless").anchor("eb5").sound("pad").unison(5)
    .detune(0.14).spread(1).adsr(2.8, 1.8, 0.9, 4.6).gate(1.1).hpf(145)
    .lpf(sine.exp(1100, 2400).slow(8)).gain(0.18),
).room(.7).pan(.5);

// Body: warm pad below it, the soft floor of the carriage.
const body = hall(
  chord(changes).voicing("close").anchor("eb3").sound("warmPad")
    .adsr(2.6, 1.8, 0.9, 4.2).gate(1.1).hpf(135).lpf(1550)
    .gain(swell.range(0.12, 0.18)),
).room(.66).pan(.46);

// Sub: the roots, steady and low.
const sub = feel(
  chord(changes).rootNotes(2).struct("x@13 ~ x@2").sound("sub")
    .adsr(1.3, 1.7, 0.9, 3.1).gate(1.12).velocity(".64 .76").gain(0.2),
  0.025, 0.18, 1.13).duck(0.05, 0.5);

// Rumble: low filtered noise, the body of the train under the floor.
const rumble = feel(
  sound("pink*4").hpf(50).lpf(perlin.seed(63).range(270, 410))
    .gain(perlin.seed(64).range(0.045, 0.075)),
  0.04, 0.3, 1.59).pan(sine.slow(34).range(.46, .54));

// Pulse: a very soft low-passed heartbeat on beats one and three.
const pulse = feel(
  sound("kickSoft ~ kickSoft ~").lpf(275).hpf(35).velocity(".7 .6").gain(0.11),
  0.015, 0.12, 1.97).room(.16).pan(.5).during("6-30");

// Grand: an eight-bar phrase of long-short three-note cells, played twice.
const grand = hall(feel(
  note(`<[bb4@3 ~@1 eb5@3 g5@1] [c5@2 eb5@1 g5@3 ~@2]
  [ab4@3 c5@1 eb5@2 ~@2] [d5@2 f5@1 g5@3 ~@2]
  [g4@2 bb4@2 d5@3 ~@1] [eb5@3 ~@1 c5@2 g4@2]
  [f4@2 ab4@2 c5@3 ~@1] [bb4@2 eb5@2 f5@3 ~@1]>`)
    .during("8-16 24-32").sound("grand").gate(1).release(2.6)
    .hpf(220).lpf(6800).velocity(".38 .54 .44 .6").gain(0.27),
  0.022, 0.28, 2.47)).room(.6).pan(.58);

// Harp: a slow three-note rolling arpeggio under the middle and the second phrase.
const harp = hall(feel(
  chord(changes).voicing("rootless").anchor("g4").mode("above")
    .arp("<[0 2 3] [1 3 0]>")
    .sound("harp").gate(.95).release(1.8).hpf(300).lpf(7600)
    .velocity(".86 1 .78").gain(0.16),
  0.018, 0.22, 2.93)).delay(.24).delaysync(3 / 4).delayfeedback(.3)
  .room(.56).pan(.42).during("16-30");

// Glass: high glints in a five-bar cycle, the lights along the line.
const glass = hall(feel(
  note("<~ bb6 ~ eb6 g6>").during("16-30").sound("glass")
    .gate(.18).release(2.8).hpf(1550).lpf(12200)
    .velocity(".28 .36 .32 .4").gain(0.08),
  0.028, 0.38, 3.37)).delay(.34).delaysync(3 / 4).delayfeedback(.5)
  .room(.66).pan(.7);

// Window: a narrow band of moving noise above 6 kHz.
const window = feel(
  sound("white*4").hpf(perlin.seed(61).range(6400, 7500)).lpf(11500)
    .gain(perlin.seed(62).range(0.18, 0.25)),
  0.03, 0.3, 3.83).pan(sine.slow(26).range(.44, .56));

export default song(
  { title: "Window Seat at Eleven", bpm: 60, bars: 32, seed: 223, each: hall, master },
  {
    pad, body, sub, rumble, window,
    0.22: { pulse },
    0.36: { grand },
    0.5: { harp, glass },
  },
);
