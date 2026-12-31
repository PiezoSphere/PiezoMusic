// Ginger and Cinnamon — festive, G major, 112 bpm, 48 bars (102.9 s).
//
// A warm kitchen at the end of the year, turned into a party. A bouncy hand-drum and
// shaker groove with snaps, rim and a syncopated kick carries a marimba hook whose rests
// are answered by a back-half kalimba call. Brass stabs and bright bell accents arrive in
// the second half; the middle drops the kick, bass and marimba for a percussion-and-keys
// breakdown with a lilting kalimba figure before the last lift lands on the loop turn.
// Sections: 0-4 kalimba, snaps and shaker intro, 4-16 groove, bass and hand drums,
// 16-32 marimba hook with kalimba answers, 32-38 brass stabs and bell accents over the
// hook, 38-44 breakdown (hand drums, shaker, snaps, keys, pad and kalimba, riser into the
// lift; no kick, bass or marimba), 44-48 final lift.
import { chord, curve, note, perlin, rand, saw, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.08, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(2).roomlp(5200).roomdim(1900).roompredelay(0.018);
const comp = { threshold: -18, ratio: 4, attack: 0.008, release: 0.12, makeup: 7.5 };
const master = { gain: 2.7, ceiling: -3.0, compressor: comp };

// Eight-bar progression: G major with a full diatonic turn back to the top.
const changes = "<G6 Em7 Cmaj7 D7 G6 Em7 Am7 D7>";
const open = curve([700, 1300, 2400, 3200, 2600, 1800, 2800, 3400]).slow(9);

// Shaker and high tick: a skipping 8th-note hand shaker with a bright hh answer above 6 kHz.
const shaker = feel(
  stack(
    sound("[shaker ~ shaker shaker shaker ~ shaker ~]").velocity(".62 .86 .58 .84 .6 .88")
      .hpf(2800).lpf(14000).gain(0.33),
    sound("[hh:3 ~ hh:1 ~ hh:4 ~ hh:2 ~]").velocity(".32 .45 .35 .47")
      .hpf(6700).lpf(14500).gain(0.30),
  ),
  0.01, 0.16, 1.61).pan(rand.seed(2.27).range(.58, .74)).room(.16);

// Snaps on two and four, with a pickup snap in the second bar.
const snaps = feel(
  sound("<~ ~ snap ~ ~ ~ snap ~> <~ ~ snap ~ ~ snap ~ snap>").velocity("~ .78 ~ .84 ~ .8 ~ .86")
    .hpf(950).lpf(10600).gain(0.24),
  0.01, 0.16, 2.53).pan(.56).room(.22);

// Rim: offbeat chatter under the hook and lift only.
const rim = feel(
  sound("<~ rim ~ ~ rim ~ rim ~> <~ ~ rim ~ rim ~ ~ rim>").velocity("~ .76 ~ .8 ~ .85 ~ .82")
    .hpf(520).lpf(8800).gain(0.24),
  0.01, 0.16, 2.71).pan(.6).room(.2).during("16-38 44-48");

// Hand drums: low tom and conga pulse with a high tom answering in the gaps.
const lowDrum = feel(
  stack(
    sound("<lt ~ lt ~ ~ lt lt ~> <lt ~ ~ lt ~ lt lt ~>").velocity(".82 .96 .78 .88 .9 .84")
      .hpf(60).lpf(3800).gain(0.32),
    sound("<~ ~ ~ cb ~ ~ ~ ~> <~ ~ cb ~ ~ ~ ~ ~>").velocity("~ .7 ~ .76 ~ .74")
      .hpf(80).lpf(4600).gain(0.22),
  ),
  0.006, 0.1, 1.39).during("4-48");
const highDrum = feel(
  stack(
    sound("<mt ~ ~ mt ~ ht ~ mt> <~ mt ht ~ ~ mt ~ ~>").velocity(".66 .84 .64 .78 .8 .68")
      .hpf(150).lpf(7200).gain(0.25),
    sound("<ht ~ ~ ~ ~ ~ ~ ~> <~ ~ ~ ~ ht ~ ~ ~>").velocity(".6 .74")
      .hpf(160).lpf(7800).gain(0.18),
  ),
  0.008, 0.12, 1.47).pan(.38).room(.18).during("4-48");

// Kick: a bouncing two-bar kitchen beat with soft bd pickups, off in the breakdown.
const kick = feel(
  stack(
    sound("<kickSoft ~ kickSoft ~ kickSoft kickSoft ~ ~> <kickSoft ~ kickSoft ~ ~ kickSoft kickSoft ~>")
      .velocity("1 .84 .94 .86 .96 .88").lpf(3000).gain(0.54),
    sound("<~ ~ ~ ~ ~ ~ bd ~> <~ ~ ~ ~ bd ~ ~ ~>").velocity("~ .66 ~ ~ .7 ~")
      .lpf(2200).gain(0.22),
  ),
  0.005, 0.08, 1.21).during("4-38 44-48");

// Bass: syncopated root pulse with a fifth answering in the gaps; silent in the breakdown.
const bass = feel(
  chord(changes).rootNotes(2).struct("<x ~ ~ x x ~ x ~> <x ~ ~ x x ~ ~ x>")
    .sound("bass").gate(.68).adsr(0.005, 0.13, 0.4, 0.05)
    .hpf(40).lpf(open).lpenv(1.8).velocity("1 .84 .94 .82 .9").gain(0.42),
  0.005, 0.08, 0.97).duck(0.42, 0.12).during("4-38 44-48");
const bassAnswer = feel(
  chord(changes).rootNotes(2).add(7).struct("<~ ~ x ~ ~ x ~ ~> <~ x ~ ~ ~ ~ x ~>")
    .sound("bass").gate(.55).adsr(0.005, 0.12, 0.35, 0.05)
    .hpf(45).lpf(900).velocity(".8 .9").gain(0.22),
  0.006, 0.09, 1.11).duck(0.35, 0.11).during("12-38 44-48");

// Keys: syncopated off-beat comping, present through the breakdown.
const keys = hall(feel(
  chord(changes).voicing("rootless").anchor("c5").struct("<x@2 ~ ~ x@2 ~ x@2 ~> <~ x@2 ~ x@2 ~ ~ x@2>")
    .sound("keys").velocity(".76 1 .86 .9").hpf(280).lpf(6200).gain(0.23),
  0.008, 0.12, 0.63)).room(.22).pan(.38).during("4-48");

// Pad bed: fills the low mids under the groove and the breakdown.
const pad = hall(
  chord(changes).voicing("rootless").anchor("c4").sound("warmPad")
    .adsr(0.45, 0.5, 0.75, 0.9).gate(1.05).hpf(240).lpf(2500).velocity(".8").gain(0.2),
).room(.36).pan(.52).during("4-48");

// Marimba: the eight-bar hook. Stepwise motif with rests at the bar ends, answered by the
// kalimba; the second half climbs and falls back to the loop.
const marimba = hall(feel(
  note(`<[g5 a5 b5 ~ b5 a5 g5 ~] [~ g5 a5 b5 d6 b5 a5 ~]
  [c6 b5 a5 g5 ~ e5 g5 a5] [f#5 a5 ~ d6 c6 a5 f#5 ~]
  [b5 d6 b5 a5 g5 ~ b5 d6] [e6 d6 b5 ~ g5 a5 b5 ~]
  [a5 c6 e6 c6 a5 g5 a5 ~] [f#5 g5 a5 ~ c6 a5 f#5 ~]>`)
    .during("16-38 44-48").sound("marimba").gate(.58).release(.22).hpf(320).lpf(10200)
    .velocity("1 .82 .92 .8 .96 .82 .9").gain(0.38),
  0.008, 0.12, 1.73)).delay(.18).delaysync(3 / 8).delayfeedback(.24).room(.28).pan(.54);

// Kalimba intro: a long-short question before the groove starts.
const kalimbaIntro = hall(feel(
  note(`<[g4@2 b4 d5@2 b4 a4 g4] [e4@2 g4 b4@2 a4 g4 e4]
  [c5@2 e5 d5@2 c5 b4 a4] [f#4@2 a4 d5@2 c5 a4 f#4]>`)
    .during("0-4").sound("kalimba").gate(.78).release(.32).hpf(360).lpf(7600)
    .velocity("1 .84 .92 .8 .96 .86").gain(0.32),
  0.009, 0.13, 2.19)).delay(.2).delaysync(3 / 8).delayfeedback(.28).room(.3).pan(.44);

// Kalimba answers: four notes in the back half of each bar, filling the marimba's rests.
const kalimbaAnswer = hall(feel(
  note(`<[~ ~ ~ ~ b4 d5 b4 a4] [~ ~ ~ ~ g4 b4 e5 ~]
  [~ ~ ~ ~ e5 d5 c5 b4] [~ ~ ~ ~ a4 f#4 a4 d5]
  [~ ~ ~ ~ d5 b4 g4 ~] [~ ~ ~ ~ e4 g4 b4 d5]
  [~ ~ ~ ~ c5 e5 a5 g5] [~ ~ ~ ~ f#4 a4 c5 ~]>`)
    .during("16-32 44-48").sound("kalimba").gate(.8).release(.32).hpf(360).lpf(7800)
    .velocity("1 .84 .92 .8 .96 .86").gain(0.31),
  0.009, 0.13, 2.19)).delay(.2).delaysync(3 / 8).delayfeedback(.28).room(.3).pan(.44);

// Kalimba breakdown feature: a lilting two-bar figure over hand drums, shaker and keys.
const kalimbaBreak = hall(feel(
  note(`<[a4 c5 e5 d5 c5 a4 g4 ~] [f#4 a4 d5 c5 a4 f#4 d4 ~]>`)
    .during("38-44").sound("kalimba").gate(.8).release(.35).hpf(340).lpf(7400)
    .velocity("1 .82 .92 .8 .95 .82 .9").gain(0.33),
  0.008, 0.13, 2.41)).delay(.22).delaysync(3 / 8).delayfeedback(.3).room(.32).pan(.5);

// Brass: short chord stabs, off-beat in the feature and lift.
const brass = hall(feel(
  chord(changes).voicing("close").anchor("c5").struct(
    "<~ ~ x@2 ~ ~ x@2 ~ ~> <~ x@2 ~ x@2 ~ ~ x@2 ~>")
    .sound("brassChord").adsr(0.008, 0.18, 0.3, 0.12).gate(.58)
    .hpf(420).lpf(6400).velocity(".84 1 .9").gain(0.17),
  0.006, 0.1, 1.31)).duck(0.35, 0.1).room(.26).pan(.6).during("32-38 44-48");

// Bells: bright four-bar corner accents, sparse above the hook.
const bells = feel(
  note(`<[~ ~ ~ [d6 g6] ~ ~ ~ ~] [~ ~ [b5 d6] ~ ~ ~ [e6 g6] ~]
  [~ ~ ~ [a5 d6] ~ ~ [b5 d6] ~] [~ ~ [f#6 d6] ~ ~ ~ [a5 d6] ~]>`)
    .during("32-38 44-48").sound("bell").gate(.35).release(.8).hpf(1250).lpf(15000)
    .velocity(".72 .9 .8 .95").gain(0.15),
  0.012, 0.18, 2.31).delay(.24).delaysync(3 / 8).delayfeedback(.3).room(.34).pan(.68);

const riser = sound("<~!8 sawtooth*6>").unison(4).detune(0.2).spread(0.9).hpf(saw.exp(700, 9500)).lpf(7200).gain(0.1)
  .during("14-16 30-32 42-44").pan(.5).room(.18);
const crash = feel(
  sound("<crash!3 ~> <~ crash!5>").velocity(".7").hpf(1700).lpf(14600).gain(0.14),
  0.02, 0.2, 2.63).room(.4).pan(.62).during("16-17 32-33 44-45");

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
  .struct("<[x ~ x ~ x x ~ x] [x x ~ x ~ x ~ x]>").arp("1 2 3 2 0 1 2 3 2 1 0 2 1 2 3 2")
  .sound("pulse").pw(0.3).pwsweep(0.12).adsr(0.005, 0.15, 0.46, 0.1)
  .ftype("ladder").lpenv(1.5).lpdecay(0.12).hpf(360)
  .lpf(perlin.seed(80).range(3000, 6200))
  .unison(3).detune(0.08).spread(0.5).vib(5.4, 0.07).chorus(0.14)
  .gate(0.78).release(0.1).velocity("1 .76 .88 .8 .94 .78 .86 .9")
  .gain(0.13)
  .delay(0.22).delaysync(3 / 8).delayfeedback(0.28).room(0.3).pan(0.58)
  .during("4-48");

const stabSynth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[x@2 ~ x@2 ~ ~ x@2] [~ ~ x@2 ~ x@2 ~]>")
  .sound("supersaw").unison(5).detune(0.16).spread(0.85)
  .adsr(0.006, 0.16, 0.34, 0.12).gate(0.55).hpf(300)
  .lpf(perlin.seed(81).range(1800, 5200)).chorus(0.22)
  .velocity(".84 1 .9").gain(0.115).duck(0.35, 0.12).room(0.24).pan(0.5)
  .during("16-48");

export default song(
  { title: "Ginger and Cinnamon", bpm: 112, bars: 48, seed: 193, each: hall, master },
  {
    synth,
    stabSynth,
    aura,
    halo,
    spark,
    shaker, snaps, rim,
    lowDrum, highDrum, kick,
    bass, bassAnswer, keys, pad,
    marimba, kalimbaIntro, kalimbaAnswer, kalimbaBreak,
    brass, bells, riser, crash, },
);
