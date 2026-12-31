// The House Settles — sleep, F major, 54 bpm, 30 bars (133.33 s).
//
// The last half hour before sleep: a warm pad and filtered low brass drift through a
// ten-bar progression (Fmaj9 Dm9 Bbmaj9 C6 Am7 Dm9 Gm9 Bbmaj9 Csus4 C7sus4), a single
// soft low-passed heartbeat keeps a slow pulse on beat two, a grand piano plays a
// ten-bar fragment of syncopated four-note cells that rises to a peak and descends, a
// wordless "oo" choir warms the middle, a four-note harp arpeggio traces the chord, a
// distant bell, glass glints and a sparse FM chime halo mark the distance, with no noise
// bed. No sharp attacks anywhere.
// Sections: 0-7 pad, low brass, sub, aura and halo; 7-12 heartbeat, distant bell and harp
// enter; 12-17 the grand piano's ten-bar fragment and choir join; 17-22 glass glints
// join as the piano finishes; 22-26 piano gone, choir and harp hold the warm peak;
// 26-27 choir leaves and the harp finishes; 27-29 pad, low brass, sub, aura, halo, heartbeat,
// bell and glass; 29-30 heartbeat, bell and glass leave and the pads hold the loop.
import { chord, curve, note, perlin, rand, sine, song, sound } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.41).range(1 - v, 1));

const hall = (p) => p.roomsize(7.2).roomlp(2800).roomdim(720).roompredelay(0.062);
const comp = { threshold: -25, ratio: 3.5, attack: 0.024, release: 0.32, makeup: 4.0 };
const master = { gain: 2.7, ceiling: -3.2, compressor: comp };

const changes = "<Fmaj9 Dm9 Bbmaj9 C6 Am7 Dm9 Gm9 Bbmaj9 Csus4 C7sus4>";
const swell = curve([0.62, 0.88, 1, 0.94, 1, 0.84, 0.6]).slow(4);

// Pad: a warm chord with a slow filter and gentle chorus.
const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(2.8, 1.8, 0.9, 4.6).gate(1.1).hpf(140)
    .lpf(curve([1000, 1500, 2200, 1700, 1200]).slow(7))
    .chorus(0.22).gain(0.17),
).room(.7).pan(.5);

// Low brass: an octave under the pad, filtered until it is only warmth.
const low = hall(
  chord(changes).voicing("close").anchor("f2").sound("brassChord")
    .adsr(2.8, 1.8, 0.88, 4.4).gate(1.1).hpf(75).lpf(900)
    .gain(swell.range(0.09, 0.14)),
).room(.68).pan(.42);

// Sub: the roots, long and soft.
const sub = feel(
  chord(changes).rootNotes(2).struct("x@12 ~ x@3").sound("sub")
    .adsr(1.4, 1.8, 0.9, 3.2).gate(1.12).velocity(".62 .74").gain(0.2),
  0.025, 0.18, 0.83).duck(0.05, 0.55);

// Pulse: a single soft low-passed heartbeat on beat two, barely audible.
const pulse = feel(
  sound("~ kickSoft ~ ~").lpf(250).hpf(35).velocity(".78 .9").gain(0.13),
  0.015, 0.12, 1.29).room(.18).pan(.5).during("7-29");

// Choir: a held "oo" sonority that opens over the middle of the piece.
const choir = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("voxOo")
    .adsr(2.2, 1.8, 0.9, 4).gate(1.06).hpf(300).lpf(2550)
    .gain(curve([0.06, 0.09, 0.11, 0.08]).slow(8)),
).room(.72).pan(.58).during("12-26");

// Harp: four slow notes a bar tracing the top of the chord.
const harp = hall(feel(
  chord(changes).voicing("rootless").anchor("e5")
    .arp("<[0 2 3 1] [3 1 2 0]>")
    .sound("harp").gate(.92).release(1.8).hpf(320).lpf(8200)
    .velocity(".84 1 .78 .92").gain(0.17),
  0.018, 0.22, 1.71)).delay(.22).delaysync(3 / 4).delayfeedback(.28)
  .room(.58).pan(.44).during("7-27");

// Piano: a ten-bar fragment with a syncopated cell, a five-note lift and a descent.
const piano = hall(feel(
  note(`<[a4@2 c5@1 f5@3 ~@2] [d5@2 ~@1 e5@1 f5@3 ~@1]
  [bb4@2 d5@2 f5@2 g5@2] [e5@3 g5@2 a5@2 ~@1]
  [c5@1 e5@1 g5@2 a5@3 ~@1] [f5@2 e5@1 d5@3 ~@2]
  [bb4@2 d5@2 g5@3 ~@1] [f5@2 d5@1 bb4@3 ~@2]
  [c5@2 f5@2 g5@3 ~@1] [g5@2 f5@2 c5@3 ~@1]>`)
    .during("12-22").sound("grand").gate(1).release(2.6)
    .hpf(230).lpf(7000).velocity(".38 .54 .44 .6").gain(0.27),
  0.022, 0.28, 2.33)).room(.62).pan(.58);

// Bell: a low, distant chime in a five-bar cycle.
const bell = hall(feel(
  note("<~ a5 ~ c6 ~>").during("7-29").sound("bell")
    .gate(.2).release(3.2).hpf(1000).lpf(10800)
    .velocity(".28 .36 .32 .4").gain(0.095),
  0.028, 0.38, 2.79)).delay(.32).delaysync(3 / 4).delayfeedback(.48)
  .room(.64).pan(.64);

// Glass: a few high glints in a four-bar cycle.
const glass = hall(feel(
  note("<~ f6 ~ a6>").during("17-29").sound("glass")
    .gate(.18).release(2.9).hpf(1550).lpf(12200)
    .velocity(".28 .36 .32 .4").gain(0.08),
  0.028, 0.38, 3.21)).delay(.34).delaysync(3 / 4).delayfeedback(.5)
  .room(.66).pan(.7);

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(6).range(1000, 1800)).chorus(0.28)
  .gain(0.045).room(.5).pan(.56);

const halo = chord(changes).voicing("rootless").anchor("c6")
  .struct("<[~ x ~ ~ x ~ ~ ~] [~ ~ x ~ ~ x ~ ~]>").arp("0 2 1 3")
  .sound("sine").fm(1.7).fmh(3.01).fmattack(0.002).fmdecay(0.42).fmsustain(0.12)
  .adsr(0.009, 0.85, 0.06, 1.7).hpf(1700).lpf(perlin.seed(9).range(8000, 11000))
  .velocity(".62 .84 .7 .9").gain(0.06)
  .delay(0.3).delaysync(3 / 4).delayfeedback(0.36).room(.54).pan(.64);

const synth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[x@3 ~ x@2 ~ x@2 ~] [~ x@3 ~ x@2 x@2 ~]>").arp("1 2 3 2 0 1 2 3 2 1 0 2 1 2 3 2")
  .sound("sine").fm(1.15).fmh(2).fmattack(0.004).fmdecay(0.7).fmsustain(0.18)
  .adsr(0.03, 1.1, 0.16, 1.8).hpf(300)
  .lpf(perlin.seed(234).range(2800, 5200))
  .gate(0.95).release(0.8).velocity(".86 1 .8 .94").gain(0.095)
  .delay(0.28).delaysync(3 / 4).delayfeedback(0.34).room(0.58).pan(0.56)
  .during("7-29");

const strings = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(4).detune(0.08).spread(0.8)
  .adsr(1.2, 0.9, 0.86, 1.8).gate(1.05).hpf(320)
  .lpf(perlin.seed(235).range(1400, 2600)).chorus(0.26)
  .gain(0.06).room(0.5).pan(0.52).during("12-27");

export default song(
  { title: "The House Settles", bpm: 54, bars: 30, seed: 227, each: hall, master },
  { synth, strings, aura, halo, pad, low, sub, 0.28: { pulse, bell, harp }, 0.42: { choir, glass }, 0.58: { piano } },
);
