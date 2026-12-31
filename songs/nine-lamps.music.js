// Nine Lamps — festive, C mixolydian, 104 bpm, 44 bars (101.5 s).
//
// Nine small lights on a wall at a winter party. A glowing vibraphone hook in C mixolydian
// (long-short phrasing, upper neighbours and passing tones, never a B natural) is answered
// by glass on the last third of each bar, with a marimba counter-arp underneath. The
// separate glass feature is a 16th-note anapest call (X..XX..X..XX.X..), not the 8th-note
// marigold-style cell, so the festive hooks keep distinct rhythms. Hand
// drums, a sparse shaker, soft claps and a smooth round bass carry the dance; the middle
// drops the kick, bass, keys and vibes so the glass and marimba feature over hand drums
// before the last lift. The harmony stays inside C mixolydian with Bb6 and G7sus4.
// Sections: 0-4 glass and shaker intro, 4-12 groove with kick, hand drums, bass, keys and
// pad, 12-20 vibraphone hook with marimba counter and glass answers, 20-28 claps and soft
// bells over the glass answers, 28-36 breakdown (hand drums, glass, marimba, shaker and
// riser into the lift; no kick or bass), 36-40 final lift, 40-44 outro on hand drums,
// shaker and glass.
import { chord, curve, note, perlin, rand, saw, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.12, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(2.1).roomlp(5300).roomdim(1900).roompredelay(0.02);
const comp = { threshold: -16, ratio: 3.1, attack: 0.01, release: 0.13, makeup: 3.6 };
const master = { gain: 2.9, ceiling: -2.6, compressor: comp };

// Four-bar mixolydian progression: every chord tone stays inside C D E F G A Bb.
const changes = "<Cadd9 Am7 Bb6 G7sus4>";
const open = curve([700, 1200, 2200, 3200, 3600, 2800, 2400, 3000]).slow(9);

// Shaker and high tick: sparse off-beat shaker with a soft hh answer above 6 kHz.
const shaker = feel(
  stack(
    sound("[~ shaker ~ ~ shaker ~ ~ shaker]").velocity(".74 .86 .8")
      .hpf(2800).lpf(10500).gain(0.23),
    sound("[~ ~ hh:4 ~ ~ hh:1 ~ ~]").velocity(".38 .44")
      .hpf(6700).lpf(9800).gain(0.16),
  ),
  0.01, 0.16, 1.61).pan(rand.seed(2.61).range(.58, .74)).room(.18);

// Hand drums: sparse low tom and conga calls with a high tom reply.
const low = feel(
  stack(
    sound("<~ lt ~ ~ lt ~ mt ~> <~ ~ lt ~ ~ lt ~ ~>").velocity("~ .82 ~ ~ .94 ~ .78 ~")
      .hpf(60).lpf(3600).gain(0.3),
    sound("<~ ~ ~ cb ~ ~ ~ ~> <~ cb ~ ~ ~ ~ ~ ~>").velocity("~ .68 ~ .72")
      .hpf(80).lpf(4400).gain(0.2),
  ),
  0.006, 0.1, 1.39).during("4-44");
const high = feel(
  stack(
    sound("<mt ~ ~ ht ~ ~ mt ~> <~ mt ~ ~ ht ~ ~ ht>").velocity(".66 ~ ~ .84 ~ ~ .64 ~")
      .hpf(150).lpf(7200).gain(0.24),
    sound("<~ ~ ht ~ ~ ~ ~ ~> <~ ~ ~ ~ ~ ~ ht ~>").velocity("~ .76 ~ .7")
      .hpf(150).lpf(7400).gain(0.18),
  ),
  0.008, 0.12, 1.47).pan(.38).room(.2).during("4-44");

// Kick: soft and widely spaced, out of the breakdown and outro.
const kick = feel(
  stack(
    sound("<kickSoft ~ ~ kickSoft ~ ~ kickSoft ~> <kickSoft ~ ~ ~ kickSoft ~ ~ ~>")
      .velocity("1 .86 .94 .88").lpf(2900).gain(0.55),
    sound("<~ ~ ~ ~ ~ ~ bd ~> <~ ~ ~ ~ ~ ~ ~ ~>").velocity("~ .64 ~ ~")
      .lpf(2100).gain(0.18),
  ),
  0.005, 0.08, 1.21).during("4-28 36-40");

// Claps: soft on two and four, with a syncopated second bar; out of the breakdown.
const claps = feel(
  sound("<~ ~ cp ~ ~ ~ cp ~> <~ ~ cp ~ cp ~ ~ cp>").velocity("~ ~ .84 ~ ~ ~ .88 ~ .8")
    .hpf(600).lpf(9600).gain(0.29),
  0.01, 0.16, 2.53).pan(.56).room(.24).during("20-28 36-40");

// Bass: smooth and round, long root with a late fifth/root answer; silent in breakdown.
const bass = feel(
  chord(changes).rootNotes(2).struct("<x@3 ~ ~ ~ x ~ ~ ~> <x@2 ~ ~ x@2 ~ ~ ~ ~>")
    .sound("bass").gate(.9).adsr(0.01, 0.2, 0.58, 0.12)
    .hpf(40).lpf(open).lpenv(1.5).velocity("1 .88 .94 .86").gain(0.38),
  0.005, 0.08, 0.97).duck(0.38, 0.14).during("4-28 36-40");

// Keys and pad: the warm glow behind the percussion, out of the breakdown and outro.
const keys = hall(feel(
  chord(changes).voicing("rootless").anchor("c5").struct("<x@3 ~ ~ ~ x@3 ~ ~ ~> <~ ~ x@3 ~ ~ ~ x@3 ~>")
    .sound("keys").velocity(".76 .94 .84").hpf(280).lpf(5900).gain(0.17),
  0.008, 0.12, 0.67)).room(.24).pan(.38).during("4-28 36-40");
const pad = hall(
  chord(changes).voicing("rootless").anchor("c4").sound("warmPad")
    .adsr(0.55, 0.6, 0.78, 0.95).gate(1.05).hpf(230).lpf(2300).velocity(".8").gain(0.14),
).room(.38).pan(.52).during("4-28 36-40");

// Vibraphone: the eight-bar hook. Long-short glow with upper neighbours, passing tones
// and a Bb at the heart of the mixolydian colour; rings across the bar line.
const vibes = hall(feel(
  note(`<[g5@2 e5 ~ g5 a5 bb5 a5 ~] [~ c6 bb5 a5 g5@2 e5 ~]
  [d5@2 f5 ~ bb5 a5 g5 f5 ~] [g5@2 f5 d5 ~ c5 d5 f5 ~]
  [e5@2 g5 c6 ~ bb5 a5 g5 ~] [a5@2 c6 ~ e6 d6 c6 a5 ~]
  [bb5@2 d6 ~ c6 bb5 a5 f5 ~] [g5@2 a5 bb5 ~ a5 f5 d5 ~]>`)
    .during("12-28 36-40").sound("vibraphone").gate(.85).release(.65).hpf(320).lpf(8600)
    .velocity("1 .86 .9 .82 .95 .88").gain(0.36),
  0.008, 0.13, 1.73)).delay(.2).delaysync(3 / 8).delayfeedback(.26).room(.32).pan(.52);

// Glass answers: a short mixolydian phrase on the last third of each bar.
const glassAnswer = hall(feel(
  note(`<[~ ~ ~ g5 bb5 a5 g5 ~] [~ ~ ~ e5 g5 a5 g5 ~]
  [~ ~ ~ bb5 d6 c6 bb5 ~] [~ ~ ~ g5 f5 d5 c5 ~]>`)
    .during("12-28 36-40").sound("glass").gate(.36).release(.8).hpf(1350).lpf(9800)
    .velocity(".78 .92 .82 .96").gain(0.18),
  0.012, 0.18, 2.19)).delay(.24).delaysync(3 / 8).delayfeedback(.32).room(.36).pan(.68);

// Glass feature: the intro call, breakdown lead and outro line, all in C mixolydian.
// 16th-note anapest cells (hits on steps 0, 3, 4, 7, 10, 11, 13) keep its rhythm distinct
// from the 8th-note marigold hook.
const glassFeature = hall(feel(
  note(`<[c6 ~ ~ bb5 c6 ~ ~ g5 ~ ~ e5 g5 ~ a5 ~ ~]
  [a5 ~ ~ g5 a5 ~ ~ e5 ~ ~ c5 e5 ~ g5 ~ ~]
  [bb5 ~ ~ a5 bb5 ~ ~ f5 ~ ~ d5 f5 ~ g5 ~ ~]
  [g5 ~ ~ f5 g5 ~ ~ d5 ~ ~ c5 d5 ~ f5 ~ ~]>`)
    .during("0-4 28-36 40-44").sound("glass").gate(.72).release(.85).hpf(1350).lpf(9800)
    .velocity(".82 .94 .86 .98 .8 .92").gain(0.2),
  0.012, 0.18, 2.41)).delay(.24).delaysync(3 / 8).delayfeedback(.34).room(.38).pan(.62);

// Marimba counter-arp: a rolling mixolydian chord figure under the vibes and through the
// breakdown.
const marimbaCounter = hall(feel(
  note(`<[c4 e4 g4 c5 g4 e4 g4 e4] [a3 c4 e4 a4 g4 e4 c4 e4]
  [bb3 d4 f4 bb4 a4 f4 d4 f4] [g3 c4 d4 f4 g4 f4 d4 c4]>`)
    .during("12-40").sound("marimba").gate(.5).release(.18).hpf(300).lpf(8200)
    .velocity(".82 .96 .78 .9 .8 .94 .82 .9").gain(0.25),
  0.009, 0.13, 2.53)).delay(.16).delaysync(3 / 8).delayfeedback(.22).room(.26).pan(.42);

// Soft bells: four-bar corner accents in C mixolydian; not in the breakdown.
const bells = feel(
  note(`<[~ ~ ~ [g5 c6] ~ ~ ~ ~] [~ ~ [e6 c6] ~ ~ ~ ~ ~]
  [~ ~ ~ [bb5 f6] ~ ~ ~ ~] [~ ~ [g5 d6] ~ ~ ~ [c6 ~] ~]>`)
    .during("20-28 36-40").sound("bell").gate(.35).release(.85).hpf(1250).lpf(10000)
    .velocity(".7 .86 .76 .9").gain(0.15),
  0.012, 0.18, 2.63).delay(.24).delaysync(3 / 8).delayfeedback(.3).room(.34).pan(.7);

const riser = sound("<~!5 sawtooth*4>").unison(4).detune(0.2).spread(0.9).hpf(saw.exp(700, 9500)).lpf(7200).gain(0.1)
  .during("10-12 34-36 38-40").pan(.5).room(.18);
const crash = feel(
  sound("<crash!2 ~> <~ crash!3>").velocity(".68").hpf(1700).lpf(10500).gain(0.12),
  0.02, 0.2, 2.63).room(.4).pan(.62).during("12-13 20-21 36-37");

const halo = chord(changes).voicing("close").anchor("c6")
  .struct("<[x ~ x ~ x ~ x ~] [~ x ~ x ~ x ~ x]>").arp("0 2 1 3 2 1 3 2")
  .sound("pluck").gate(0.35).release(0.18).hpf(1700)
  .lpf(perlin.seed(12).range(5200, 9200))
  .velocity(".72 .55 .84 .6").gain(0.08)
  .delay(0.22).delaysync(3 / 16).delayfeedback(0.26).room(.36).pan(.66);

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(8).range(1200, 2300)).chorus(0.28)
  .gain(0.06).room(.5).pan(.56);

const spark = chord(changes).voicing("close").anchor("c5")
  .struct("<[x ~ x x ~ x ~ x] [x ~ x x ~ x x ~]>").arp("0 2 1 3 2 1 3 2")
  .sound("pluck").gate(0.4).release(0.15).hpf(900)
  .lpf(perlin.seed(11).range(4200, 8800))
  .velocity(".7 .54 .86 .58 .78 .6").gain(0.07)
  .delay(0.18).delaysync(3 / 16).delayfeedback(0.24).room(.28).pan(.62);

const synth = chord(changes).voicing("rootless").anchor("g5")
  .struct("<[~ x ~ x x ~ x ~] [x ~ x x ~ x ~ x]>").arp("0 1 2 3 2 1 2 0 1 2 3 2 1 0 1 2")
  .sound("pulse").pw(0.3).pwsweep(0.12).adsr(0.005, 0.15, 0.46, 0.1)
  .ftype("ladder").lpenv(1.5).lpdecay(0.12).hpf(360)
  .lpf(perlin.seed(157).range(3000, 6200))
  .unison(3).detune(0.08).spread(0.5).vib(5.4, 0.07).chorus(0.14)
  .gate(0.78).release(0.1).velocity("1 .76 .88 .8 .94 .78 .86 .9")
  .gain(0.13)
  .delay(0.22).delaysync(3 / 8).delayfeedback(0.28).room(0.3).pan(0.58)
  .during("4-40");

const stabSynth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[~ x@2 ~ x@2 ~] [x@2 ~ x@2 ~ x@2]>")
  .sound("supersaw").unison(5).detune(0.16).spread(0.85)
  .adsr(0.006, 0.16, 0.34, 0.12).gate(0.55).hpf(300)
  .lpf(perlin.seed(158).range(1800, 5200)).chorus(0.22)
  .velocity(".84 1 .9").gain(0.115).duck(0.35, 0.12).room(0.24).pan(0.5)
  .during("20-40");

export default song(
  { title: "Nine Lamps", bpm: 104, bars: 44, seed: 197, each: hall, master },
  {
    synth,
    stabSynth,
    aura,
    halo,
    spark,
    shaker, low, high, kick, claps,
    bass, keys, pad,
    vibes, glassAnswer, glassFeature, marimbaCounter, bells,
    riser, crash, },
);
