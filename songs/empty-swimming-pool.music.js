// Empty Swimming Pool — sad, A minor, 70 bpm, 32 bars (109.7 s).
//
// A drained pool in October: sparse, widely spaced grand broken chords in the left hand, a
// warm pad holding the empty room, and a lyrical right-hand melody built on appoggiaturas
// (a quick upper neighbour falling onto a long note). Harp answers in the gaps, a wordless
// choir arrives with it, and a brushed shaker and rim only join for the last half. There is
// no drum kit and no bass guitar: a single held sub per bar is the only floor. The 16-bar
// harmony turns through Amadd9, Fmaj7, Dm9 and E7sus4 with a Bm7b5 and E7b9 colour.
// Sections: 0-8 drained intro (grand broken chords, pad, supersaw aura, chime halo);
// 8-16 first swim (grand melody and held sub enter); 16-24 deep end (harp, wordless choir,
// brushed shaker and rim); 24-28 quiet break (grand, pad, choir, sub; no melody, no harp,
// no percussion); 28-32 last lap (four-bar coda melody with the full texture).
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(5.4).roomlp(3500).roomdim(1000).roompredelay(0.05);
const comp = { threshold: -22, ratio: 2.5, attack: 0.03, release: 0.32, makeup: 3.3 };
const master = { gain: 3.05, ceiling: -2.6, compressor: comp };

// A minor, sixteen bars: the tonic colours, iv, V7sus4, a Bm7b5 and an E7b9 turning home.
const changes =
  "<Amadd9 Fmaj7 Dm9 E7sus4 Am9 Cmaj7 Fmaj9 E7b9 " +
  "Dm9 Am9 Bm7b5 E7sus4 Fmaj7 Dm7 E7sus4 E7>";

// Grand, left hand: four sparse broken-chord notes a bar, with air between them.
const grandArp = hall(feel(
  chord(changes).voicing("rootless").anchor("c5").struct("x ~ x x ~ x ~ ~")
    .arp("0 1 2 3").sound("grand").gate(.95).release(.75)
    .hpf(170).lpf(6000).velocity("1 .72 .86 .78").gain(0.25),
  0.015, 0.22, 0.31)).room(.52).pan(.44);

// Grand, right hand: a lyrical sixteen-bar phrase, quick upper neighbours over long notes.
const melody = hall(feel(
  note(`<[~ e5 [b5 a5] g5@2 e5@3] [c5@2 f5@2 a5 [g5 f5] e5@2]
  [d5@2 f5 [g5 f5] e5@4] [b4@2 e5 [f#5 e5] d5@2 b4@2]
  [a4@2 c5 e5@2 [f5 e5] c5@2] [g4@2 c5@2 e5 [d5 c5] b4@2]
  [a4@2 c5 f5 [e5 f5] a5@3] [g#4@2 b4 e5 [f5 e5] d5@3]
  [d5@2 f5@2 a5 [g5 f5] e5@2] [e5@2 a5 [b5 a5] g5@2 e5@2]
  [d5@2 f5 [g5 f5] d5 b4@3] [b4@2 e5@2 [f#5 e5] d5@3]
  [a4@2 c5 f5 [g5 f5] e5@3] [d5@2 f5 [e5 d5] c5@2 d5@2]
  [e5@2 g5 [a5 g5] e5@2 d5@2] [b4@2 d5 e5 [f5 e5] g#4@3]>`)
    .sound("grand").gate(1).release(1.35).hpf(220).lpf(7200)
    .velocity("1 .8 .9 .78 .94 .82 .88 .8").gain(0.4),
  0.017, 0.24, 1.31)).room(.56).pan(.56).during("8-24");

// Grand coda: four bars that close the last lap and fold the loop back to the top.
const coda = hall(feel(
  note(`<[c6@2 a5 f5 [g5 f5] e5@3] [d5@2 f5 e5 d5 c5@3]
  [b4@2 e5 g5 f5 e5@3] [d5@2 b4 g#4 b4 e5@3]>`)
    .sound("grand").gate(1).release(1.3).hpf(230).lpf(7200)
    .velocity(".96 1 .9 .84").gain(0.38),
  0.017, 0.24, 1.91)).room(.56).pan(.56).during("28-32");

// Pad: the empty room, wide and slow.
const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(1.7, 1.2, 0.88, 2.7).gate(1.06).hpf(180).lpf(2050)
    .chorus(0.18).gain(0.15),
).room(.6).pan(.5);

// Choir: a wordless "oo" that enters with the harp and stays through the break.
const choir = hall(
  chord(changes).voicing("close").anchor("c5").sound("voxOo")
    .adsr(2, 1.3, 0.86, 2.8).gate(1.06).hpf(270).lpf(2350).gain(0.085),
).room(.64).pan(.54).during("16-32");

// Sub: one held root a bar, swelling gently; there is no bass guitar in this pool.
const sub = feel(
  chord(changes).rootNotes(2).struct("x@8").sound("sub")
    .adsr(0.35, 0.9, 0.9, 1.3).gate(.98).velocity(".86 1 .9").gain(0.23),
  0.013, 0.15, 0.97).during("8-32");

// Harp: a three-note answering figure in the gaps, late and high behind the piano.
const harp = hall(feel(
  chord(changes).voicing("rootless").anchor("e5").struct("<x ~ ~ x ~ x ~ ~>")
    .arp("0 2 1").sound("harp").gate(.82).release(.6)
    .hpf(360).lpf(11000).velocity("1 .8 .92").gain(0.2),
  0.013, 0.19, 1.61)).delay(.24).delaysync(3 / 8).delayfeedback(.34)
  .room(.48).pan(.63).during("16-24 28-32");

// Brushed shaker and a rare rim, only in the last half: the water moving, not a kit.
const pulse = feel(
  stack(
    sound("shaker*8").velocity(".32 .44 .35 .48 .36 .46 .38 .5")
      .hpf(4200).lpf(13500).gain(0.12),
    sound("<[~ ~ ~ ~ ~ ~ ~ rimclick] [~ ~ ~ ~ ~ ~ ~ ~]>")
      .velocity(".5").hpf(900).lpf(7000).gain(0.19),
  ),
  0.011, 0.15, 1.47).pan(.44).room(.28).during("16-24 28-32");

// Aura: a wide supersaw halo under the warm pad, breathing with the room.
const aura = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("supersaw").unison(5)
    .detune(0.09).spread(0.92).adsr(2.1, 1.3, 0.88, 3.2).gate(1.06)
    .hpf(300).lpf(perlin.seed(4).range(1200, 2100)).chorus(0.3)
    .gain(0.055),
).room(.58).pan(.56);

// Halo: sparse FM sine chimes, the light on the water, with no noise bed.
const halo = hall(feel(
  chord(changes).voicing("rootless").anchor("c6")
    .struct("<[~ x ~ ~ x ~ ~ ~] [~ ~ x ~ ~ x ~ ~]>")
    .arp("0 2 1 3").sound("sine").fm(1.7).fmh(3.01)
    .fmattack(0.002).fmdecay(0.42).fmsustain(0.12)
    .adsr(0.009, 0.85, 0.06, 1.7).hpf(1700).lpf(9800)
    .velocity(".62 .84 .7 .9").gain(0.07),
  0.02, 0.24, 2.87)).delay(0.3).delaysync(3 / 4).delayfeedback(0.36)
  .room(.56).pan(.64);

const synth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[x@2 ~ x@2 ~ x@3 ~] [~ x@3 ~ x@2 x@2 ~]>").arp("1 0 2 3 2 1 3 2 0 1 2 3 1 2 0 1")
  .sound("warmPad").adsr(0.22, 0.45, 0.78, 0.85).gate(1.02)
  .hpf(340).lpf(perlin.seed(66).range(1900, 3400))
  .chorus(0.26).vib(4.8, 0.06)
  .velocity("1 .84 .92 .8").gain(0.115).room(0.48).pan(0.44)
  .during("8-32");

const strings = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(4).detune(0.08).spread(0.8)
  .adsr(1.2, 0.9, 0.86, 1.8).gate(1.05).hpf(320)
  .lpf(perlin.seed(67).range(1400, 2600)).chorus(0.26)
  .gain(0.07).room(0.5).pan(0.52).during("16-32");

export default song(
  { title: "Empty Swimming Pool", bpm: 70, bars: 32, seed: 139, each: hall, master },
  {
    synth,
    strings,
    grandArp,
    pad,
    aura,
    halo,
    0.25: { sub, melody },
    0.4: { harp, choir },
    0.55: { pulse, coda },
  },
);
