// Confetti in the Kitchen — happy, D major, 128 bpm, 60 bars (112.5 s).
//
// A party in a small room: a syncopated pluck hook with a bell counter-melody, harp
// arpeggios in the break, off-beat keys, short brass stabs, a restless root-and-fifth bass
// with a sub bed, and a party kit whose tom fills land on the last two bars of every
// five-bar progression.
// Five-bar progression (D6 Bm7 G6 F#m7 A7) keeps turning over so the loop never stalls.
// Sections: 0-10 intro (pluck arp, keys, pad, shaker, aura/halo); 10-30 hook A (pluck hookA,
// bass/fifth, sub, kick, snare, toms); 30-35 break (no kick, snare or toms: harp arp, bell
// call, keys, pad, bass, sub, shaker); 35-55 hook B lift (pluck hookB, bell counter-melody,
// brass stabs, clap, crash at bar 35, toms); 55-60 stripped outro (pluck arp, keys, pad,
// shaker, crash at bar 55; kick, snare, bass, sub, toms, bell, brass and clap end at 55,
// pad and shaker ring to 58).
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.04, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(1.85).roomlp(5400).roomdim(2400).roompredelay(0.016);
const comp = { threshold: -20, ratio: 3.0, attack: 0.01, release: 0.16, makeup: 3.5 };
const master = { gain: 3.1, ceiling: -2.8, compressor: comp };

const changes = "<D6 Bm7 G6 F#m7 A7>";

// Pluck: the hook A (5 bars), a higher lift hook B, and the chord arpeggio used in intro/outro.
const hookA = note(`<[d5 [f#5 a5] d6 ~ a5 ~ f#5 d5] [b4 [d5 f#5] b5 ~ f#5 ~ d5 b4]
  [g5 [b5 d6] g6 ~ d6 ~ b5 g5] [f#5 [a5 c#6] f#6 ~ c#6 ~ a5 f#5]
  [a5 [c#6 e6] g6 ~ e6 ~ c#6 a5]>`);
const hookB = note(`<[f#5 a5 d6 ~ [a5 d6] f#6 ~ a5] [d5 f#5 b5 ~ [f#5 b5] d6 ~ f#5]
  [b5 d6 g6 ~ [d6 g6] e6 ~ d6] [a5 c#6 f#6 ~ [c#6 f#6] e6 ~ c#6]
  [c#6 e6 a6 ~ [e6 a6] g6 ~ e6]>`);
const pluck = hall(
  feel(stack(
    hookA.during("10-30"),
    hookB.during("35-55"),
    chord(changes).voicing("close").anchor("d5")
      .arp("<[0 2 3 2 1 3 2 0] [3 2 1 2 3 2 1 0] [0 1 3 2 1 2 3 1] [2 3 1 2 0 2 3 1] [1 0 2 3 2 1 3 0]>")
      .during("0-10 55-60"),
  ).sound("pluck").gate(0.55).release(0.15).hpf(400)
    .lpf(perlin.seed(3).range(2400, 4200)).velocity(".96 .66 .82 .62 .86 .68").gain(0.27),
  0.006, 0.1, 1.31)).delay(.18).delaysync(3 / 8).delayfeedback(.24).room(.26).pan(.44);

// Bell: a three-note answer that lands on the off-beat of each bar in the lift.
const bell = hall(
  feel(note(`<[~@4 a5 d6 ~ f#6] [~@4 b5 d6 ~ f#6] [~@4 b5 d6 ~ g6] [~@4 a5 c#6 ~ e6]
    [~@4 a5 c#6 ~ e6]>`)
    .during("35-55").sound("bell").gate(0.35).release(.8).hpf(1200).lpf(6200)
    .velocity(".78 .92 .82").gain(0.17),
  0.008, 0.14, 1.73)).delay(.24).delaysync(3 / 8).delayfeedback(.3).room(.32).pan(.66);
const bellCall = feel(
  note("<~ a5 ~ e6> <~ b5 ~ f#6> <~ d6 ~ a5> <~ c#6 ~ e6> <~ a5 ~ c#6>").during("30-35")
    .sound("bell").gate(0.35).release(1.0).hpf(1200).lpf(6200)
    .velocity(".68 .88 .65 .84").gain(0.15),
  0.016, 0.2, 2.31).delay(.28).delaysync(3 / 8).delayfeedback(.36).room(.4).pan(.68);

// Harp: the break, rolling arpeggios with no kit under them.
const harp = hall(
  feel(chord(changes).voicing("rootless").anchor("c5").mode("above")
    .arp("<[0 1 2 3 2 1 2 3] [3 2 1 0 1 2 3 2] [0 2 1 3 2 3 1 2] [2 1 0 3 2 1 3 2] [1 2 3 0 2 3 1 0]>")
    .sound("harp").gate(0.7).release(.28).hpf(380).lpf(6800)
    .velocity("1 .72 .86 .72 .94 .72 .86 .72").gain(0.28),
  0.009, 0.12, 2.19)).delay(.2).delaysync(3 / 8).delayfeedback(.26).room(.36).pan(.56)
  .during("30-35");

// Keys: chord stabs on the off-beats, short and bright.
const keys = hall(
  feel(chord(changes).voicing("close").anchor("c5").struct("<~ x@2 ~ x@2 ~ x>")
    .sound("keys").velocity(".76 .94").hpf(280).lpf(3800).gain(0.22),
  0.008, 0.12, 0.31)).room(.2).pan(.38);

// Pad: a warm low-mid bed under the party, with a sub root below it.
const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("pad")
    .adsr(0.22, 0.4, 0.52, 0.55).gate(0.9).hpf(170).lpf(2300).gain(0.14),
).room(.26).pan(.52).during("0-58");
const sub = feel(
  chord(changes).rootNotes(2).sound("sub")
    .adsr(0.05, 0.25, 0.85, 0.22).gate(0.98).hpf(36).lpf(220).velocity(".78")
    .gain(0.18),
  0.004, 0.06, 0.61).duck(.22, 0.13).during("10-55");

// Brass: short syncopated stabs that lift hook B.
const brass = hall(
  feel(chord(changes).voicing("close").anchor("c4").struct("<[~ ~ x@2 ~ x] [~ x@2 ~ x ~]>")
    .sound("brassChord").adsr(0.008, 0.16, 0.24, 0.12).gate(0.5)
    .hpf(340).lpf(4200).velocity(".9 1").gain(0.16),
  0.007, 0.1, 0.63)).duck(.26, 0.1).room(.24).pan(.56).during("35-55");

// Bass: syncopated root figure with a fifth pickup between phrases.
const bass = feel(
  chord(changes).rootNotes(2).struct("<x ~ x [~ x] x ~ x> <x x ~ x [x ~] ~ x>")
    .sound("bass").gate(.72).adsr(0.005, 0.13, 0.42, 0.06)
    .hpf(42).lpf(560).lpenv(1.7).velocity("1 .82 .9 .86 .76 .82").gain(0.38),
  0.005, 0.08, 0.97).duck(.24, 0.12).during("10-55");
const bassFifth = feel(
  chord(changes).rootNotes(2).transpose(7).struct("<~ ~ ~ ~ ~ ~ x ~> <~ ~ ~ x ~ ~ ~ ~>")
    .sound("bass").gate(.65).adsr(0.005, 0.12, 0.4, 0.05)
    .hpf(44).lpf(520).lpenv(1.5).velocity(".7 .82").gain(0.2),
  0.005, 0.08, 1.13).duck(.24, 0.12).during("10-55");

// Kit: party kick, syncopated snare and clap, shaker sixteenths, 5-bar tom fills, crash.
const kick = feel(
  stack(
    sound("<[kick@3 ~ kick@2 ~] [kick@3 ~ kick [~ kick] ~]>").lpf(2600)
      .velocity("1 .88 .8").gain(0.42),
    sound("<~ ~ ~ kick>").velocity("~ ~ ~ .38").lpf(2200).gain(0.15),
  ),
  0.006, 0.08, 1.21).during("10-30 35-55");
const snare = feel(
  stack(
    sound("<~ snareSoft ~ ~> <~ ~ snareSoft ~>").velocity("~ .86 ~ ~").hpf(320).lpf(7000).gain(0.34),
    sound("<~ ~ ~ snareSoft>").velocity("~ ~ ~ .72").hpf(320).lpf(7000).gain(0.22),
  ),
  0.008, 0.12, 1.47).pan(.52).room(.2).during("10-30 35-55");
const clap = feel(
  sound("<~ cp ~ cp>").velocity("~ .7 ~ .78").hpf(750).lpf(7200).gain(0.21),
  0.01, 0.16, 1.83).pan(.58).room(.24).during("35-55");
const toms = feel(
  sound("<[~ ~ ~ ~] [~ ~ ~ ~] [~ ~ ~ ~] [~ lt ~ mt] [~ ht mt lt]>")
    .velocity("~ .75 .84 .88").hpf(90).lpf(4200).gain(0.23),
  0.012, 0.2, 2.11).pan(.62).room(.34).during("10-30 35-55");
const shaker = feel(
  stack(
    sound("[shaker shaker ~ hh:3]*2").velocity(".62 .84 .5 .9 .6 .8 .48 .86").hpf(2900).lpf(7000).gain(0.27),
    sound("[hh:4 ~ hh:1 ~]*4").velocity(".28 .44").hpf(6500).lpf(8200).gain(0.19),
  ),
  0.01, 0.18, 1.61).pan(rand.seed(2.27).range(.58, .74)).room(.18).during("0-58");
const crash = feel(
  sound("crash ~ ~ ~").velocity(".68").hpf(1600).lpf(7600).gain(0.13),
  0.02, 0.2, 2.53).room(.38).pan(.62).during("35-36 55-56");

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(4).range(1200, 2300)).chorus(0.28)
  .gain(0.06).room(.5).pan(.56);

const halo = chord(changes).voicing("close").anchor("c6")
  .struct("<[x ~ x ~ x ~ x ~] [~ x ~ x ~ x ~ x]>").arp("0 2 1 3 2 1 3 2")
  .sound("pluck").gate(0.35).release(0.18).hpf(1700)
  .lpf(perlin.seed(7).range(5200, 9200))
  .velocity(".72 .55 .84 .6").gain(0.08)
  .delay(0.22).delaysync(3 / 16).delayfeedback(0.26).room(.36).pan(.66);

const synth = chord(changes).voicing("rootless").anchor("g5")
  .struct("<[x ~ x ~ x x ~ x] [x x ~ x ~ x ~ x]>").arp("2 3 2 1 0 1 2 3 2 1 0 1 2 1 3 2")
  .sound("pulse").pw(0.3).pwsweep(0.12).adsr(0.005, 0.15, 0.46, 0.1)
  .ftype("ladder").lpenv(1.5).lpdecay(0.12).hpf(360)
  .lpf(perlin.seed(45).range(3000, 6200))
  .unison(3).detune(0.08).spread(0.5).vib(5.4, 0.07).chorus(0.14)
  .gate(0.78).release(0.1).velocity("1 .76 .88 .8 .94 .78 .86 .9")
  .gain(0.135)
  .delay(0.22).delaysync(3 / 8).delayfeedback(0.28).room(0.3).pan(0.58)
  .during("10-55");

const stabSynth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[~ x@2 ~ x@2 ~] [x@2 ~ x@2 ~ x@2]>")
  .sound("supersaw").unison(5).detune(0.16).spread(0.85)
  .adsr(0.006, 0.16, 0.34, 0.12).gate(0.55).hpf(300)
  .lpf(perlin.seed(46).range(1800, 5200)).chorus(0.22)
  .velocity(".84 1 .9").gain(0.115).duck(0.35, 0.12).room(0.24).pan(0.5)
  .during("35-55");

export default song(
  { title: "Confetti in the Kitchen", bpm: 128, bars: 60, seed: 109, each: hall, master },
  {
    synth,
    stabSynth,
    aura,
    halo,
    pluck, keys, pad, sub, bass, bassFifth, shaker, crash,
    0.25: { kick },
    0.4: { snare, clap, toms },
    0.55: { bell, bellCall, harp, brass },
  },
);
