// Marigold Market — festive, D major, 116 bpm, 52 bars (107.6 s).
//
// A marigold stall at full volume. Toms, congas, rim, claps and a busy shaker drive a
// straight-ahead market dance while a syncopated marimba hook (rest on the second 8th of
// every bar) is answered by a kalimba countermelody. A walking bass moves root-fifth-
// octave-fifth under the groove, brass stabs and a mid-register brass counter lift the
// second half, and the middle drops to toms, congas, rim, marimba and kalimba before the
// last full lift.
// Sections: 0-6 toms, congas, rim and shaker intro, 6-12 groove, walking bass and keys,
// 12-24 syncopated marimba hook with kalimba answers and claps, 24-36 brass stabs and
// counter with bells, 36-42 breakdown (toms, congas, rim, marimba, kalimba, shaker and
// riser into the lift; no kick or bass), 42-48 final lift, 48-52 outro on toms, congas,
// rim and shaker.
import { chord, curve, note, perlin, rand, saw, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.035, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(1.9).roomlp(5200).roomdim(1900).roompredelay(0.017);
const comp = { threshold: -18, ratio: 4, attack: 0.008, release: 0.12, makeup: 4.2 };
const master = { gain: 2.45, ceiling: -3.8, compressor: comp };

// Six-bar progression in D major; 52 bars end on the A7 turnaround into D6.
const changes = "<D6 Bm7 G6 A7 F#m7 Em7>";
const open = curve([700, 1300, 2500, 3400, 2800, 2000]).slow(7);

// Shaker and high tick: a busy sixteenth shaker with a syncopated hh answer above 6 kHz.
const shaker = feel(
  stack(
    sound("[shaker shaker ~ shaker shaker ~ shaker shaker ~ shaker shaker ~ shaker shaker ~]")
      .velocity(".62 .84 .56 .8 .62 .86 .58 .82").hpf(2400).lpf(8600).gain(0.16),
    sound("[hh:2 ~ hh:4 hh:1 ~ hh:3 ~ hh:2]").velocity(".32 .45 .36 .48 .34")
      .hpf(6200).lpf(8400).gain(0.11),
  ),
  0.01, 0.16, 1.61).pan(rand.seed(3.11).range(.58, .74)).room(.16);

// Congas and low toms: a dancing sixteenth pattern under everything.
const lowDrums = feel(
  stack(
    sound("<lt ~ lt lt ~ ~ lt ~> <lt ~ ~ lt lt ~ lt ~>").velocity(".84 .98 .78 .9 .86")
      .hpf(60).lpf(3900).gain(0.33),
    sound("<cb ~ ~ cb cb ~ ~ cb> <cb ~ cb ~ ~ cb ~ ~>").velocity(".66 .8 .7 .82 .68")
      .hpf(80).lpf(4500).gain(0.24),
  ),
  0.006, 0.1, 1.39);
const highDrums = feel(
  stack(
    sound("<mt ~ ht ~ ~ mt ht ~> <~ mt ~ ht mt ~ ~ ht>").velocity(".68 .86 .64 .8 .82 .66")
      .hpf(150).lpf(7300).gain(0.26),
    sound("<ht ~ ~ ~ ht ~ ~ ~> <~ ~ ht ~ ~ ~ ht ~>").velocity(".58 .76 .62")
      .hpf(150).lpf(7500).gain(0.2),
  ),
  0.008, 0.12, 1.47).pan(.38).room(.18);

// Rim: a busy syncopated clatter that stays through the breakdown and outro.
const rim = feel(
  sound("<rim ~ ~ rim ~ rim ~ ~> <~ rim ~ ~ rim ~ ~ rim>").velocity(".74 ~ ~ .8 ~ .86 ~ ~ .82")
    .hpf(520).lpf(8200).gain(0.21),
  0.01, 0.16, 2.71).pan(.56).room(.22);

// Claps: on two and four, with a pick-up in the second bar, out of the breakdown.
const claps = feel(
  sound("<~ ~ cp ~ ~ ~ cp ~> <~ ~ cp ~ cp ~ cp ~>").velocity("~ ~ .9 ~ ~ ~ .94 ~ .88")
    .hpf(600).lpf(9000).gain(0.28),
  0.01, 0.16, 2.53).pan(.52).room(.2).during("12-36 42-48");

// Kick: a clipped, bouncing market beat with soft bd pickups, out in the breakdown.
const kick = feel(
  stack(
    sound("<kickSoft ~ kickSoft ~ kickSoft ~ ~ kickSoft> <kickSoft ~ ~ kickSoft ~ kickSoft ~ ~>")
      .velocity("1 .86 .94 .9 .92 .84").lpf(3100).gain(0.6),
    sound("<~ ~ ~ ~ ~ bd ~ ~> <~ ~ bd ~ ~ ~ ~ bd>").velocity("~ .66 ~ ~ .68 ~ .7")
      .lpf(2300).gain(0.21),
  ),
  0.005, 0.08, 1.21).during("6-36 42-48");

// Walking bass: root on one, fifth on two, octave on three, fifth on four; silent in the
// breakdown.
const bass = feel(
  stack(
    chord(changes).rootNotes(2).struct("<x ~ ~ ~ ~ ~ ~ ~> <x ~ ~ ~ x ~ ~ ~>"),
    chord(changes).rootNotes(2).add(7).struct("<~ ~ x ~ ~ ~ x ~> <~ ~ x ~ ~ ~ x ~>"),
    chord(changes).rootNotes(2).add(12).struct("<~ ~ ~ ~ x ~ ~ ~> <~ ~ ~ ~ ~ ~ ~ ~>"),
  ).sound("bass").gate(.72).adsr(0.005, 0.13, 0.42, 0.05)
    .hpf(40).lpf(open).lpenv(1.7).velocity("1 .86 .94 .82 .9").gain(0.38),
  0.005, 0.08, 0.97).duck(0.45, 0.12).during("6-36 42-48");

// Keys: warm sustained stabs on the off-beats, out of the breakdown and outro.
const keys = hall(feel(
  chord(changes).voicing("rootless").anchor("d5").struct("<x@3 ~ ~ x@3 ~ ~ x@2 ~> <~ x@2 ~ x@2 ~ ~ x@3 ~>")
    .sound("keys").velocity(".78 1 .86 .9").hpf(280).lpf(6400).gain(0.19),
  0.008, 0.12, 0.63)).room(.22).pan(.38).during("6-36 42-48");

const pad = hall(
  chord(changes).voicing("rootless").anchor("d4").sound("warmPad")
    .adsr(0.45, 0.5, 0.75, 0.9).gate(1.05).hpf(240).lpf(2400).velocity(".8").gain(0.14),
).room(.36).pan(.52).during("6-36 42-48");

// Marimba: the six-bar syncopated hook. Each bar rests on the second 8th, then walks
// through chord tones, passing neighbours and ninth colours into the next bar.
const marimba = hall(feel(
  note(`<[d5 ~ e5 f#5 ~ a5 f#5 e5] [b4 ~ d5 e5 ~ f#5 d5 c#5]
  [g4 ~ a4 b4 ~ d5 b4 a4] [a4 ~ c#5 d5 ~ e5 c#5 b4]
  [f#4 ~ a4 b4 ~ c#5 a4 g4] [e4 ~ g4 a4 ~ b4 g4 f#4]>`)
    .during("12-36 42-48").sound("marimba").gate(.58).release(.22).hpf(320).lpf(7800)
    .velocity("1 .8 .9 .78 .94 .86").gain(0.36),
  0.008, 0.12, 1.73)).delay(.18).delaysync(3 / 8).delayfeedback(.24).room(.28).pan(.54);

// Kalimba: the countermelody, answering on steps 1, 3, 4, 6 and 7 of every bar.
const kalimba = hall(feel(
  note(`<[~ a5 ~ b5 a5 ~ f#5 e5] [~ f#5 ~ g5 f#5 ~ d5 e5]
  [~ b5 ~ c#6 b5 ~ a5 g5] [~ e5 ~ f#5 e5 ~ c#5 d5]
  [~ c#5 ~ d5 c#5 ~ a4 b4] [~ b4 ~ c#5 b4 ~ g4 a4]>`)
    .during("12-36 42-48").sound("kalimba").gate(.8).release(.32).hpf(360).lpf(6800)
    .velocity("1 .8 .9 .76 .93 .86").gain(0.29),
  0.009, 0.13, 2.19)).delay(.2).delaysync(3 / 8).delayfeedback(.28).room(.3).pan(.44);

// Breakdown marimba: a descending six-bar answer, trading with the kalimba below.
const breakMarimba = hall(feel(
  note(`<[a5 ~ ~ f#5 e5 ~ ~ d5] [f#5 ~ ~ d5 c#5 ~ ~ b4]
  [d5 ~ ~ b4 a4 ~ ~ g4] [e5 ~ ~ c#5 b4 ~ ~ a4]
  [c#5 ~ ~ a4 g4 ~ ~ f#4] [b4 ~ ~ g4 f#4 ~ ~ e4]>`)
    .during("36-42").sound("marimba").gate(.55).release(.22).hpf(320).lpf(9800)
    .velocity("1 .8 .9 .78 .94 .86").gain(0.35),
  0.008, 0.12, 2.41)).delay(.18).delaysync(3 / 8).delayfeedback(.24).room(.28).pan(.54);

// Breakdown kalimba: a curling counter-figure answering the descending marimba.
const breakKalimba = hall(feel(
  note(`<[~ f#5 a5 ~ ~ f#5 e5 ~] [~ d5 f#5 ~ ~ d5 c#5 ~]
  [~ b4 d5 ~ ~ b4 a4 ~] [~ c#5 e5 ~ ~ c#5 b4 ~]
  [~ a4 c#5 ~ ~ a4 g4 ~] [~ g4 b4 ~ ~ g4 f#4 ~]>`)
    .during("36-42").sound("kalimba").gate(.8).release(.32).hpf(360).lpf(6800)
    .velocity("1 .8 .9 .76 .93 .86").gain(0.3),
  0.009, 0.13, 2.53)).delay(.2).delaysync(3 / 8).delayfeedback(.28).room(.3).pan(.42);

// Brass stabs: short chord punches on off-beats in the feature and final lift.
const brass = hall(feel(
  chord(changes).voicing("close").anchor("c5").struct(
    "<~ x@2 ~ ~ x@2 ~ x@2 ~> <~ ~ x@2 ~ ~ x@2 x@2 ~>")
    .sound("brassChord").adsr(0.008, 0.18, 0.3, 0.12).gate(.58)
    .hpf(420).lpf(6500).velocity(".8 .98 .86").gain(0.17),
  0.006, 0.1, 1.31)).duck(0.34, 0.1).room(.26).pan(.6).during("24-36 42-48");

// Brass counter: a six-bar mid-register melody with rests and passing notes.
const counter = hall(feel(
  note(`<[a5@2 ~ f#5 e5 ~ f#5 a5 ~] [f#5@2 ~ d5 e5 ~ d5 c#5 ~]
  [b5@2 ~ a5 g5 ~ d5 e5 ~] [e5@2 ~ c#5 b4 ~ c#5 e5 ~]
  [c#5@2 ~ a4 b4 ~ a4 g4 ~] [b4@2 ~ g4 a4 ~ b4 d5 ~]>`)
    .during("24-36 42-48").transpose(-12).sound("brassChord").gate(.82).release(.18)
    .adsr(0.04, 0.25, 0.55, 0.2).hpf(430).lpf(6200)
    .velocity("1 .84 .9 .86 .94 .88").gain(0.18),
  0.007, 0.11, 2.31)).delay(.16).delaysync(3 / 8).delayfeedback(.2).room(.3).pan(.48);

// Bells: bright six-bar corner answers from across the market.
const bells = feel(
  note(`<[~ ~ [a5 d6] ~ ~ ~ [f#6 d6] ~] [~ ~ [b5 f#6] ~ ~ [d6 a5] ~ ~]
  [~ ~ [d6 g6] ~ ~ ~ [b5 d6] ~] [~ ~ [c#6 e6] ~ ~ [a5 c#6] ~ ~]
  [~ ~ [c#6 f#6] ~ ~ ~ [a5 c#6] ~] [~ ~ [b5 e6] ~ ~ [g5 b5] ~ ~]>`)
    .during("24-36 42-48").sound("bell").gate(.35).release(.85).hpf(1300).lpf(8400)
    .velocity(".72 .92 .78 .95 .74 .88").gain(0.12),
  0.012, 0.18, 2.41).delay(.24).delaysync(3 / 8).delayfeedback(.3).room(.34).pan(.68);

const riser = sound("<~!5 sawtooth*7>").unison(4).detune(0.2).spread(0.9).hpf(saw.exp(700, 9500)).lpf(7200).gain(0.11)
  .during("10-12 40-42 46-48").pan(.5).room(.18);
const crash = feel(
  sound("<crash!4 ~> <~ crash!2>").velocity(".7").hpf(1700).lpf(8600).gain(0.09),
  0.02, 0.2, 2.63).room(.4).pan(.62).during("12-13 24-25 42-43");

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
  .velocity(".7 .54 .86 .58 .78 .6").gain(0.075)
  .delay(0.18).delaysync(3 / 16).delayfeedback(0.24).room(.28).pan(.62);

const synth = chord(changes).voicing("rootless").anchor("g5")
  .struct("<[~ x x ~ x ~ x x] [~ x ~ x x ~ x ~]>").arp("3 2 1 0 1 2 3 2 1 0 2 1 3 2 1 0")
  .sound("pulse").pw(0.3).pwsweep(0.12).adsr(0.005, 0.15, 0.46, 0.1)
  .ftype("ladder").lpenv(1.5).lpdecay(0.12).hpf(360)
  .lpf(perlin.seed(143).range(3000, 6200))
  .unison(3).detune(0.08).spread(0.5).vib(5.4, 0.07).chorus(0.14)
  .gate(0.78).release(0.1).velocity("1 .76 .88 .8 .94 .78 .86 .9")
  .gain(0.13)
  .delay(0.22).delaysync(3 / 8).delayfeedback(0.28).room(0.3).pan(0.58)
  .during("6-48");

const stabSynth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[~ x@2 ~ x@2 ~] [x@2 ~ x@2 ~ x@2]>")
  .sound("supersaw").unison(5).detune(0.16).spread(0.85)
  .adsr(0.006, 0.16, 0.34, 0.12).gate(0.55).hpf(300)
  .lpf(perlin.seed(144).range(1800, 5200)).chorus(0.22)
  .velocity(".84 1 .9").gain(0.115).duck(0.35, 0.12).room(0.24).pan(0.5)
  .during("24-48");

export default song(
  { title: "Marigold Market", bpm: 116, bars: 52, seed: 181, each: hall, master },
  {
    synth,
    stabSynth,
    aura,
    halo,
    spark,
    shaker, rim, lowDrums, highDrums, claps, kick,
    bass, keys, pad,
    marimba, kalimba, breakMarimba, breakKalimba,
    brass, counter, bells, riser, crash, },
);
