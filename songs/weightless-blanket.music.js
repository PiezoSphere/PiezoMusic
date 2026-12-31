// Weightless Blanket — sleep, D major, 59 bpm, 34 bars (138.31 s).
//
// A weightless float: a wide supersaw pad and a warm pad below it drift through one
// seventeen-chord, two-bars-each arc (Dmaj9 Bm9 Gmaj9 A6 F#m7 Bm9 Em9 A7sus4 Dmaj9
// F#m7 Gmaj9 A6 Bm9 Em9 Gmaj9 A7sus4 A6), a vibraphone sings a twelve-bar lullaby of
// five-note flowing cells and held three-note lifts, an eight-note harp arpeggio floats
// above the voicing, a wordless choir opens at the warm peak, glass glints and a quiet
// band of noise above 6 kHz keep the top light. No drums, no transient, no attack.
// Sections: 0-10 pad, warm body, sub and halo; 10-14 harp arpeggio and vibraphone
// lullaby; 14-17 glass glints join; 17-22 choir opens the warm peak under the lullaby;
// 22-29 vibes leave and choir, harp and glass hold; 29-31 choir leaves and harp and
// glass continue; 31-34 harp and glass leave and the pad, body, sub and halo thin to
// the loop.
import { chord, curve, note, perlin, rand, sine, song, sound } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.29).range(1 - v, 1));

const hall = (p) => p.roomsize(7.5).roomlp(3100).roomdim(800).roompredelay(0.075);
const comp = { threshold: -22, ratio: 2.8, attack: 0.028, release: 0.36, makeup: 4.1 };
const master = { gain: 2.7, ceiling: -0.8, compressor: comp };

const changes = "<Dmaj9!2 Bm9!2 Gmaj9!2 A6!2 F#m7!2 Bm9!2 Em9!2 A7sus4!2 Dmaj9!2 F#m7!2 Gmaj9!2 A6!2 Bm9!2 Em9!2 Gmaj9!2 A7sus4!2 A6!2>";
const swell = curve([0.62, 0.88, 1, 0.94, 1, 0.85, 0.6]).slow(4);

// Pad: a wide supersaw chord that takes its time to open.
const pad = hall(
  chord(changes).voicing("rootless").anchor("d5").sound("supersaw").unison(8)
    .detune(0.09).spread(1).adsr(3, 2.2, 0.9, 5.4).gate(1.1).hpf(200)
    .lpf(curve([900, 1400, 2100, 1600, 1100]).slow(7)).chorus(0.24)
    .gain(0.13),
).room(.7).pan(.5);

// Body: warm pad one octave down, the soft centre of the blanket.
const body = hall(
  chord(changes).voicing("close").anchor("d3").sound("warmPad")
    .adsr(2.8, 2, 0.9, 4.8).gate(1.1).hpf(135).lpf(1450)
    .gain(swell.range(0.10, 0.15)),
).room(.66).pan(.45);

// Sub: the roots, long and barely moving.
const sub = feel(
  chord(changes).rootNotes(2).struct("x@10 ~ x@5").sound("sub")
    .adsr(1.4, 1.8, 0.9, 3.4).gate(1.15).velocity(".64 .76").gain(0.2),
  0.025, 0.18, 0.97).duck(0.05, 0.55);

// Choir: a held "oo" that opens only through the middle of the piece.
const choir = hall(
  chord(changes).voicing("rootless").anchor("d5").sound("voxOo")
    .adsr(2.4, 1.8, 0.9, 4.2).gate(1.06).hpf(300).lpf(2700)
    .gain(curve([0.06, 0.09, 0.11, 0.08]).slow(8)),
).room(.72).pan(.56).during("17-29");

// Harp: an eight-note flowing arpeggio riding above the voicing.
const harp = hall(feel(
  chord(changes).voicing("rootless").anchor("d5").mode("above")
    .arp("<[0 1 2 3 2 1 2 3] [3 2 1 0 1 2 3 2]>")
    .sound("harp").gate(.72).release(1.1).hpf(360).lpf(8800)
    .velocity(".86 1 .78 .92 .82 .96 .74 .9").gain(0.16),
  0.017, 0.22, 1.37)).delay(.26).delaysync(3 / 4).delayfeedback(.32)
  .room(.58).pan(.42).during("10-31");

// Vibes: a twelve-bar lullaby of five-note drifting cells and held three-note lifts.
const vibes = hall(feel(
  note(`<[d5@1 f#5@1 a5@2 f#5@1 d5@1 ~@2] [e5@2 f#5@2 a5@2 ~@2]
  [g5@1 b5@1 a5@2 g5@1 e5@1 ~@2] [d5@2 e5@2 f#5@2 ~@2]
  [a5@2 g5@1 e5@1 d5@2 ~@2] [e5@2 d5@2 a4@2 ~@2]
  [f#5@1 a5@1 d6@2 a5@1 f#5@1 ~@2] [e5@2 f#5@2 a5@2 ~@2]
  [c#5@1 e5@1 f#5@2 a5@1 f#5@1 ~@2] [e5@2 c#5@2 a4@2 ~@2]
  [b4@1 d5@1 g5@2 b5@1 a5@1 ~@2] [g5@2 f#5@2 d5@2 ~@2]>`)
    .during("10-22").sound("vibraphone").gate(1).release(2.4)
    .hpf(260).lpf(8200).velocity(".44 .6 .5 .64").gain(0.26),
  0.022, 0.28, 1.83)).delay(.24).delaysync(3 / 4).delayfeedback(.28)
  .room(.6).pan(.58);

// Glass: high glints in a seven-bar cycle in the second half.
const glass = hall(feel(
  note("<~ a6 ~ ~ f#6 ~ d6>").during("14-31").sound("glass")
    .gate(.18).release(3).hpf(1550).lpf(12200)
    .velocity(".26 .34 .3 .4").gain(0.078),
  0.028, 0.38, 2.71)).delay(.36).delaysync(3 / 4).delayfeedback(.52)
  .room(.68).pan(.7);

const halo = chord(changes).voicing("rootless").anchor("c6")
  .struct("<[~ x ~ ~ x ~ ~ ~] [~ ~ x ~ ~ x ~ ~]>").arp("0 2 1 3")
  .sound("sine").fm(1.7).fmh(3.01).fmattack(0.002).fmdecay(0.42).fmsustain(0.12)
  .adsr(0.009, 0.85, 0.06, 1.7).hpf(1700).lpf(perlin.seed(10).range(8000, 11000))
  .velocity(".62 .84 .7 .9").gain(0.06)
  .delay(0.3).delaysync(3 / 4).delayfeedback(0.36).room(.54).pan(.64);

const synth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[~ x@2 ~ x@3 ~ x@2 ~] [x@3 ~ x@2 ~ x@2 ~]>").arp("1 0 2 3 2 1 3 2 0 1 2 3 1 2 0 1")
  .sound("sine").fm(1.15).fmh(2).fmattack(0.004).fmdecay(0.7).fmsustain(0.18)
  .adsr(0.03, 1.1, 0.16, 1.8).hpf(300)
  .lpf(perlin.seed(262).range(2800, 5200))
  .gate(0.95).release(0.8).velocity(".86 1 .8 .94").gain(0.095)
  .delay(0.28).delaysync(3 / 4).delayfeedback(0.34).room(0.58).pan(0.56)
  .during("10-31");

const strings = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(4).detune(0.08).spread(0.8)
  .adsr(1.2, 0.9, 0.86, 1.8).gate(1.05).hpf(320)
  .lpf(perlin.seed(263).range(1400, 2600)).chorus(0.26)
  .gain(0.06).room(0.5).pan(0.52).during("17-29");

export default song(
  { title: "Weightless Blanket", bpm: 59, bars: 34, seed: 211, each: hall, master },
  { synth, strings, halo, pad, body, sub, 0.3: { harp, glass }, 0.45: { choir }, 0.55: { vibes } },
);
