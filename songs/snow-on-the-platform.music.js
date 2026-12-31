// Snow on the Platform — sad, D minor, 68 bpm, 34 bars (120.0 s).
//
// The last train has gone: slow quarter-note grand broken chords, a falling right-hand
// melody built on wide descending steps (sevenths and fourths falling into long notes),
// cold bells and glass like light on the rails, a low warm pad and sub, and almost no
// percussion at all — one soft rim every other bar. The seventeen-bar progression turns
// Dm, DmM7, Dm7, Bbmaj7, Gm9, A7sus4, A7/C#, Dm, Fmaj7, Bm7b5, Em7b5, A7b9, Bbmaj7,
// Gm/Bb, Asus4, A7 and Dm, then comes around twice (34 bars).
// Sections: 0-5 cold open (slow grand broken chords, pad, aura/halo); 5-9 first fall (falling
// grand melody and sub enter); 9-17 bell joins the first fall; 17-22 glass counter (bass and
// sparse rim enter); 22-26 quiet platform break (grand, pad, sub, bell, glass; no melody,
// bass or percussion); 26-34 final fall and tail (melody, bass and rim return).
import { chord, note, perlin, rand, sine, song, sound } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(5.6).roomlp(3300).roomdim(920).roompredelay(0.054);
const comp = { threshold: -22, ratio: 2.4, attack: 0.032, release: 0.33, makeup: 3.3 };
const master = { gain: 3.05, ceiling: -2.6, compressor: comp };

// D minor, seventeen bars: i, i(maj7), i7, bVI, iv, Vsus4, V7/C#, i, III, iiø, iiø,
// V7b9, bVI, iv6, Vsus4, V7, i.
const changes =
  "<Dm DmM7 Dm7 Bbmaj7 Gm9 A7sus4 A7/C# Dm Fmaj7 Bm7b5 Em7b5 A7b9 " +
  "Bbmaj7 Gm/Bb Asus4 A7 Dm>";

// Grand, left hand: four slow quarter-note broken-chord tones a bar, ringing under the tune.
const grandArp = hall(feel(
  chord(changes).voicing("rootless").anchor("c5").struct("[x ~ x ~ x ~ x ~]")
    .arp("0 1 2 3").sound("grand").gate(.96).release(.85)
    .hpf(165).lpf(5800).velocity("1 .76 .88 .8").gain(0.28),
  0.016, 0.22, 0.31)).room(.54).pan(.44);

// Grand, right hand: the long falling melody, from d6 down through b4, wide steps and rests.
const melody = hall(feel(
  note(`<[d6@2 c6 bb5] [a5@2 f5 e5] [d5 f5 c5 a4]
  [bb4@2 d5 e5] [g5@2 bb5 d5] [e5@3 d5]
  [c#5 e5 g5 c#5] [d5@2 a4 d5] [f5@2 a5 e5]
  [d5@2 f5 b4] [e5@3 d5] [bb5@2 a5 g5]
  [bb5@2 a5 f5] [g5@2 f5 d5] [a4@2 e5 d5]
  [g5@2 e5 c#5] [d5@3 a4]>`)
    .sound("grand").gate(1).release(1.4).hpf(220).lpf(7400)
    .velocity("1 .82 .92 .78 .95 .84 .9 .8").gain(0.4),
  0.02, 0.26, 1.31)).room(.57).pan(.56).during("5-22 26-34");

// Pad: cold aura under the piano, darker than the other sad rooms.
const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(180).lpf(1850)
    .chorus(0.12).gain(0.16),
).room(.62).pan(.5);

// Sub: a long-held root that lifts a little before the next bar.
const sub = feel(
  chord(changes).rootNotes(2).struct("x@5 ~ x@2").sound("sub")
    .adsr(0.35, 0.9, 0.9, 1.3).gate(.98).velocity(".84 1").gain(0.23),
  0.014, 0.16, 0.97).during("5-34");

// Bass: two slow notes a bar, only once the bells arrive and again in the final fall.
const bass = feel(
  chord(changes).rootNotes(2).struct("x@3 ~ x@4").sound("bass")
    .gate(.74).adsr(0.01, 0.22, 0.55, 0.1).hpf(36).lpf(490).lpenv(1.2)
    .velocity("1 .86").gain(0.17),
  0.012, 0.14, 0.97).duck(0.24, 0.18).during("17-22 26-34");

// Bell: a cold four-bar phrase, two far-back notes per bar, starting as the snow settles.
const bell = hall(feel(
  note(`<[~ ~ d6 ~ a5 ~ ~ ~] [~ ~ f6 ~ c6 ~ ~ ~]
  [~ ~ bb5 ~ d6 ~ ~ ~] [~ ~ a5 ~ e5 ~ ~ ~]>`)
    .sound("bell").gate(.28).release(2.4).hpf(1200).lpf(11800)
    .velocity(".55 .68").gain(0.15),
  0.025, 0.3, 1.73)).delay(.32).delaysync(3 / 4).delayfeedback(.44)
  .room(.58).pan(.68).during("9-34");

// Glass: one icy note at the end of every other bar, the light on the rails.
const glass = hall(feel(
  note(`<[~ ~ ~ ~ ~ ~ ~ a7] [~ ~ ~ ~ ~ ~ ~ ~]
  [~ ~ ~ ~ ~ ~ ~ d7] [~ ~ ~ ~ ~ ~ ~ ~]
  [~ ~ ~ ~ ~ ~ ~ f7] [~ ~ ~ ~ ~ ~ ~ ~]
  [~ ~ ~ ~ ~ ~ ~ bb6] [~ ~ ~ ~ ~ ~ ~ ~]>`)
    .sound("glass").gate(.22).release(2).hpf(1700).lpf(13000)
    .velocity(".44 .58").gain(0.09),
  0.028, 0.34, 2.19)).delay(.36).delaysync(3 / 4).delayfeedback(.46)
  .room(.6).pan(.74).during("17-34");

// Percussion: a single soft rim every other bar, no kick and no shaker.
const rim = feel(
  sound("<[~ ~ ~ ~ rimclick ~ ~ ~] [~ ~ ~ ~ ~ ~ ~ ~]>")
    .velocity(".42").hpf(800).lpf(7200).gain(0.16),
  0.016, 0.2, 1.47).pan(.58).room(.34).during("17-22 26-34");

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(7).range(1000, 1800)).chorus(0.28)
  .gain(0.048).room(.5).pan(.56);

const halo = chord(changes).voicing("rootless").anchor("c6")
  .struct("<[~ x ~ ~ x ~ ~ ~] [~ ~ x ~ ~ x ~ ~]>").arp("0 2 1 3")
  .sound("sine").fm(1.7).fmh(3.01).fmattack(0.002).fmdecay(0.42).fmsustain(0.12)
  .adsr(0.009, 0.85, 0.06, 1.7).hpf(1700).lpf(perlin.seed(10).range(8000, 11000))
  .velocity(".62 .84 .7 .9").gain(0.06)
  .delay(0.3).delaysync(3 / 4).delayfeedback(0.36).room(.54).pan(.64);

const synth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[x@2 ~ x@2 ~ x@3 ~] [~ x@3 ~ x@2 x@2 ~]>").arp("2 3 2 1 0 1 2 3 2 1 0 1 2 1 3 2")
  .sound("warmPad").adsr(0.22, 0.45, 0.78, 0.85).gate(1.02)
  .hpf(340).lpf(perlin.seed(213).range(1900, 3400))
  .chorus(0.26).vib(4.8, 0.06)
  .velocity("1 .84 .92 .8").gain(0.115).room(0.48).pan(0.44)
  .during("5-34");

const strings = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(4).detune(0.08).spread(0.8)
  .adsr(1.2, 0.9, 0.86, 1.8).gate(1.05).hpf(320)
  .lpf(perlin.seed(214).range(1400, 2600)).chorus(0.26)
  .gain(0.07).room(0.5).pan(0.52).during("9-34");

export default song(
  { title: "Snow on the Platform", bpm: 68, bars: 34, seed: 149, each: hall, master },
  {
    synth,
    strings,
    aura,
    halo,
    grandArp,
    pad,
    0.25: { sub, melody },
    0.4: { bell, bass },
    0.55: { glass, rim },
  },
);
