// Rooftop Drums — festive, A major, 120 bpm, 52 bars (104.0 s).
//
// A rooftop party at full swing. A four-on-the-floor soft kick, dense shaker, snaps, rim,
// claps and busy toms/congas push a bright 8-bar bell hook (galloping two-note pickup,
// rest, then answer) that is answered by kalimba and a marimba line; brass stabs and a
// mid-register brass counter lift the second half. The middle drops to hand drums and a
// kalimba call (no kick, bass, keys or shaker) before the final lift and a stripped outro.
// Sections: 0-4 kick, shaker, rim and snaps intro, 4-12 hand drums, bass, keys and pad,
// 12-20 bell hook with kalimba answers and claps, 20-28 marimba answer with brass stabs,
// 28-36 brass counter under the bell hook, 36-44 breakdown (hand drums, kalimba and riser
// into the lift; no kick, bass or shaker), 44-48 final lift, 48-52 outro on hand drums,
// shaker, rim, snaps and kalimba.
import { chord, curve, note, perlin, rand, saw, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.05, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(1.9).roomlp(5300).roomdim(1950).roompredelay(0.017);
const comp = { threshold: -18, ratio: 4, attack: 0.008, release: 0.12, makeup: 5.5 };
const master = { gain: 2.55, ceiling: -2.6, compressor: comp };

// Eight-bar progression in A major; 52 bars = six full turns plus the E7 turnaround.
const changes = "<A6 F#m7 Dmaj7 E7 A6 C#m7 Dmaj7 E7>";
const open = curve([700, 1300, 2500, 3400, 2800, 2000, 3000, 3600]).slow(11);

// Shaker and high tick: a dense sixteenth shaker with a bright 8th-note hh above 6 kHz.
const shaker = feel(
  stack(
    sound("[shaker shaker shaker ~ shaker shaker ~ shaker shaker shaker ~ shaker shaker shaker shaker ~]")
      .velocity(".62 .86 .58 .84 .64 .88 .56 .82").hpf(2700).lpf(8200).gain(0.21),
    sound("[hh:1 ~ hh:3 hh:2 ~ hh:4 ~ hh:1]").velocity(".32 .46 .38 .5 .34")
      .hpf(6500).lpf(8200).gain(0.14),
  ),
  0.01, 0.16, 1.61).pan(rand.seed(4.13).range(.58, .74)).room(.16).during("0-36 44-52");

// Snaps: syncopated off-beat snaps, out of the breakdown.
const snaps = feel(
  sound("<~ ~ ~ snap ~ ~ ~ snap> <~ snap ~ ~ snap ~ ~ ~>").velocity("~ ~ ~ .78 ~ ~ ~ .84 ~ .8 ~ ~ .78 ~ ~ ~")
    .hpf(950).lpf(8600).gain(0.22),
  0.01, 0.16, 2.53).pan(.58).room(.22).during("0-36 44-52");

// Rim: a dancing off-beat rim line, out of the breakdown.
const rim = feel(
  sound("<rim ~ ~ ~ rim ~ rim ~> <~ rim ~ rim ~ ~ rim ~>").velocity(".76 ~ ~ ~ .8 ~ .84 ~ ~ .78 ~ .82 ~ ~ .86 ~")
    .hpf(520).lpf(8000).gain(0.24),
  0.01, 0.16, 2.71).pan(.55).room(.2).during("0-36 44-52");

// Claps: crowd claps on two and four with a syncopated pickup, hook onward.
const claps = feel(
  sound("<~ ~ cp ~ ~ ~ cp ~> <~ ~ cp ~ cp cp ~ cp>").velocity("~ ~ .92 ~ ~ ~ .96 ~ ~ .88 ~ .9 .86 ~ .92")
    .hpf(600).lpf(9000).gain(0.3),
  0.01, 0.16, 2.87).pan(.52).room(.2).during("12-36 44-48");

// Hand drums: busy low toms, congas, mid and high toms in a full rooftop groove.
const low = feel(
  stack(
    sound("<lt ~ lt lt ~ lt ~ lt> <lt ~ lt ~ lt lt ~ ~>").velocity(".86 .98 .78 .9 .84 .92")
      .hpf(60).lpf(3900).gain(0.34),
    sound("<cb ~ ~ cb ~ cb ~ ~> <~ cb ~ ~ cb ~ cb ~>").velocity(".64 .8 .68 .82 .66")
      .hpf(80).lpf(4500).gain(0.25),
  ),
  0.006, 0.1, 1.39).during("4-52");
const high = feel(
  stack(
    sound("<mt mt ~ ht ~ mt ~ ht> <~ mt ht ~ ht ~ mt ~>").velocity(".68 .86 .62 .8 .84 .66")
      .hpf(150).lpf(7300).gain(0.27),
    sound("<ht ~ ~ ht ~ ~ ~ ~> <~ ~ ht ~ ~ ht ~ ~>").velocity(".58 .78 .62")
      .hpf(150).lpf(7500).gain(0.2),
  ),
  0.008, 0.12, 1.47).pan(.38).room(.18).during("4-52");

// Kick: four-on-the-floor soft kick with extra pushes in the second bar; off in the
// breakdown and the outro.
const kick = feel(
  stack(
    sound("<kickSoft ~ kickSoft ~ kickSoft ~ kickSoft ~> <kickSoft ~ kickSoft ~ kickSoft kickSoft kickSoft ~>")
      .velocity("1 .9 .94 .88 .92 .84").lpf(3100).gain(0.62),
    sound("<~ ~ ~ ~ bd ~ ~ ~> <~ ~ ~ ~ ~ bd ~ ~>").velocity("~ .66 ~ ~ ~ .68 ~ ~")
      .lpf(2300).gain(0.21),
  ),
  0.005, 0.08, 1.21).during("0-36 44-48");

// Bass: a dancing root-and-fifth line with octave pushes, out of the breakdown.
const bass = feel(
  chord(changes).rootNotes(2).struct("<x ~ x x ~ x x ~> <x ~ x x ~ x ~ x>")
    .sound("bass").gate(.68).adsr(0.006, 0.14, 0.42, 0.05)
    .hpf(40).lpf(open).lpenv(1.7).velocity("1 .84 .94 .8 .9").gain(0.4),
  0.005, 0.08, 0.97).duck(0.44, 0.12).during("4-36 44-48");
const bassAnswer = feel(
  chord(changes).rootNotes(2).add(7).struct("<~ ~ ~ x ~ ~ x ~> <~ ~ x ~ ~ x ~ ~>")
    .sound("bass").gate(.55).adsr(0.005, 0.12, 0.35, 0.05)
    .hpf(45).lpf(900).velocity(".82 .92").gain(0.21),
  0.006, 0.09, 1.11).duck(0.35, 0.11).during("12-36 44-48");

// Keys and pad: chord support, out of the breakdown and outro.
const keys = hall(feel(
  chord(changes).voicing("rootless").anchor("c5").struct("<~ x@2 ~ x@2 ~ ~ x@2 ~> <~ ~ x@2 ~ x@2 ~ x@2 ~>")
    .sound("keys").velocity(".78 1 .86").hpf(280).lpf(6400).gain(0.19),
  0.008, 0.12, 0.63)).room(.22).pan(.38).during("4-36 44-48");
const pad = hall(
  chord(changes).voicing("rootless").anchor("c4").sound("warmPad")
    .adsr(0.45, 0.55, 0.76, 0.92).gate(1.05).hpf(230).lpf(2350).velocity(".8").gain(0.14),
).room(.38).pan(.52).during("4-36 44-48");

// Bell: the eight-bar hook. Galloping pickup, rest, answer; starts at chord four (A6) of
// the progression at bars 12, 28 and 44.
const bells = hall(feel(
  note(`<[e6 c#6 ~ b5 ~ c#6 e6 ~] [e6 c#6 ~ b5 ~ g#5 c#6 ~]
  [f#6 d6 ~ e6 ~ d6 a5 ~] [e6 b5 ~ g#5 ~ b5 d6 ~]
  [c#6 a5 ~ b5 ~ c#6 e6 ~] [c#6 a5 ~ g#5 ~ f#5 a5 ~]
  [f#6 d6 ~ e6 ~ d6 b5 ~] [e6 d6 ~ b5 ~ g#5 b5 ~]>`)
    .during("12-36 44-48").sound("bell").gate(.36).release(.7).hpf(1200).lpf(8200)
    .velocity("1 .88 1 .8 .9 .86").gain(0.21),
  0.008, 0.12, 1.73)).delay(.2).delaysync(3 / 8).delayfeedback(.28).room(.32).pan(.56);

// Kalimba: the bell hook's answer on steps 2, 5 and 7, and the breakdown/outro voice.
const kalimba = hall(feel(
  note(`<[~ ~ a4 ~ ~ b4 ~ c#5] [~ ~ g#4 ~ ~ b4 ~ c#5]
  [~ ~ a4 ~ ~ d5 ~ e5] [~ ~ g#4 ~ ~ b4 ~ d5]
  [~ ~ e5 ~ ~ c#5 ~ b4] [~ ~ c#5 ~ ~ a4 ~ g#4]
  [~ ~ f#4 ~ ~ a4 ~ d5] [~ ~ e5 ~ ~ d5 ~ b4]>`)
    .during("12-36 44-52").sound("kalimba").gate(.8).release(.32).hpf(360).lpf(7800)
    .velocity("1 .84 .9 .8 .94 .86").gain(0.31),
  0.009, 0.13, 2.19)).delay(.2).delaysync(3 / 8).delayfeedback(.28).room(.3).pan(.44);

// Marimba: an eight-bar stepwise answer moving through passing tones.
const marimba = hall(feel(
  note(`<[a4 ~ ~ b4 c#5 ~ e5 ~] [g#4 ~ ~ b4 c#5 ~ e5 ~]
  [f#4 ~ ~ a4 b4 ~ d5 ~] [e4 ~ ~ g#4 b4 ~ d5 ~]
  [e5 ~ ~ c#5 b4 ~ a4 ~] [c#5 ~ ~ a4 g#4 ~ f#4 ~]
  [d5 ~ ~ f#5 e5 ~ d5 ~] [b4 ~ ~ g#4 b4 ~ e5 ~]>`)
    .during("20-36 44-48").sound("marimba").gate(.5).release(.18).hpf(300).lpf(8200)
    .velocity(".88 1 .78 .9 .84 .96 .82 .9").gain(0.26),
  0.009, 0.13, 2.41)).delay(.16).delaysync(3 / 8).delayfeedback(.22).room(.26).pan(.4);

// Brass stabs: short chord punches, off-beats, feature and lift.
const brass = hall(feel(
  chord(changes).voicing("close").anchor("c5").struct(
    "<~ ~ x@2 ~ x@2 x@2 ~> <x@2 ~ ~ x@2 ~ x@2 ~>")
    .sound("brassChord").adsr(0.008, 0.18, 0.3, 0.12).gate(.58)
    .hpf(420).lpf(6500).velocity(".86 1 .9").gain(0.17),
  0.006, 0.1, 1.31)).duck(0.34, 0.1).room(.26).pan(.6).during("20-36 44-48");

// Brass counter: an eight-bar mid-register melody under the bell hook and lift.
const counter = hall(feel(
  note(`<[a5@2 ~ c#6 e6 ~ c#6 ~] [g#5@2 ~ b5 c#6 ~ b5 ~]
  [f#5@2 ~ a5 b5 ~ a5 d6] [e5@2 ~ g#5 b5 ~ d6 b5]
  [c#6@2 ~ e6 c#6 ~ b5 a5] [a5@2 ~ c#6 a5 ~ g#5 f#5]
  [d6@2 ~ f#6 e6 ~ d6 a5] [b5@2 ~ g#5 b5 ~ d6 e6]>`)
    .during("28-36 44-48").transpose(-24).sound("brassChord").gate(.82).release(.18)
    .adsr(0.04, 0.25, 0.55, 0.2).hpf(430).lpf(6300)
    .velocity("1 .88 .92 .9 .94 .86").gain(0.19),
  0.007, 0.11, 2.31)).delay(.16).delaysync(3 / 8).delayfeedback(.2).room(.3).pan(.48);

// Breakdown kalimba: four bars of A-C#m-D-E, then four of A-F#m-D-E, no kick or bass.
const kalimbaBreakA = hall(feel(
  note(`<[a4 c#5 e5 c#5 b4 ~ a4 ~] [g#4 b4 c#5 b4 g#4 ~ e4 ~]
  [f#4 a4 d5 a4 b4 ~ a4 ~] [e4 g#4 b4 g#4 f#4 ~ e4 ~]>`)
    .during("36-40").sound("kalimba").gate(.8).release(.35).hpf(340).lpf(7800)
    .velocity("1 .8 .88 .76 .92 .84").gain(0.34),
  0.008, 0.13, 2.53)).delay(.22).delaysync(3 / 8).delayfeedback(.3).room(.32).pan(.46);
const kalimbaBreakB = hall(feel(
  note(`<[e5 c#5 a4 c#5 e5 ~ d5 ~] [c#5 a4 f#4 a4 c#5 ~ b4 ~]
  [d5 f#5 e5 d5 a4 ~ f#4 ~] [e4 g#4 b4 d5 e5 ~ ~ ~]>`)
    .during("40-44").sound("kalimba").gate(.8).release(.35).hpf(340).lpf(7800)
    .velocity("1 .8 .88 .76 .92 .84").gain(0.34),
  0.008, 0.13, 2.63)).delay(.22).delaysync(3 / 8).delayfeedback(.3).room(.32).pan(.46);

const riser = sound("<~!8 sawtooth*4>").unison(4).detune(0.2).spread(0.9).hpf(saw.exp(700, 9500)).lpf(7200).gain(0.1)
  .during("10-12 42-44").pan(.5).room(.18);
const crash = feel(
  sound("<crash ~> <~ crash>").velocity(".7").hpf(1700).lpf(8400).gain(0.09),
  0.02, 0.2, 2.63).room(.4).pan(.62).during("12-13 20-21 28-29 44-45");

const halo = chord(changes).voicing("close").anchor("c6")
  .struct("<[x ~ x ~ x ~ x ~] [~ x ~ x ~ x ~ x]>").arp("0 2 1 3 2 1 3 2")
  .sound("pluck").gate(0.35).release(0.18).hpf(1700)
  .lpf(perlin.seed(12).range(3800, 6800))
  .velocity(".72 .55 .84 .6").gain(0.045)
  .delay(0.22).delaysync(3 / 16).delayfeedback(0.26).room(.36).pan(.66);

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(8).range(1200, 2300)).chorus(0.28)
  .gain(0.05).room(.5).pan(.56);

const spark = chord(changes).voicing("close").anchor("c5")
  .struct("<[x ~ x x ~ x ~ x] [x ~ x x ~ x x ~]>").arp("0 2 1 3 2 1 3 2")
  .sound("pluck").gate(0.4).release(0.15).hpf(900)
  .lpf(perlin.seed(11).range(3400, 6200))
  .velocity(".7 .54 .86 .58 .78 .6").gain(0.04)
  .delay(0.18).delaysync(3 / 16).delayfeedback(0.24).room(.28).pan(.62);

const synth = chord(changes).voicing("rootless").anchor("g5")
  .struct("<[x ~ x ~ x x ~ x] [x x ~ x ~ x ~ x]>").arp("3 2 1 0 1 2 3 2 1 0 2 1 3 2 1 0")
  .sound("pulse").pw(0.3).pwsweep(0.12).adsr(0.005, 0.15, 0.46, 0.1)
  .ftype("ladder").lpenv(1.5).lpdecay(0.12).hpf(360)
  .lpf(perlin.seed(185).range(3000, 6200))
  .unison(3).detune(0.08).spread(0.5).vib(5.4, 0.07).chorus(0.14)
  .gate(0.78).release(0.1).velocity("1 .76 .88 .8 .94 .78 .86 .9")
  .gain(0.13)
  .delay(0.22).delaysync(3 / 8).delayfeedback(0.28).room(0.3).pan(0.58)
  .during("4-48");

const stabSynth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[~ x@2 ~ x@2 ~] [x@2 ~ x@2 ~ x@2]>")
  .sound("supersaw").unison(5).detune(0.16).spread(0.85)
  .adsr(0.006, 0.16, 0.34, 0.12).gate(0.55).hpf(300)
  .lpf(perlin.seed(186).range(1800, 5200)).chorus(0.22)
  .velocity(".84 1 .9").gain(0.105).duck(0.35, 0.12).room(0.24).pan(0.5)
  .during("20-48");

export default song(
  { title: "Rooftop Drums", bpm: 120, bars: 52, seed: 191, each: hall, master },
  {
    synth,
    stabSynth,
    aura,
    halo,
    spark,
    shaker, snaps, rim, claps, low, high, kick,
    bass, bassAnswer, keys, pad,
    bells, kalimba, marimba, brass, counter,
    kalimbaBreakA, kalimbaBreakB, riser, crash, },
);
