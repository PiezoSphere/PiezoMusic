// Lemonade Stand — happy, C major, 124 bpm, 52 bars (100.6 s).
//
// A sunny corner stall in calypso-pop: a bright bell hook, rolling harp arpeggios in the
// intro, break and outro, off-beat keys, a bouncy root-and-push bass with a fifth pickup,
// short brass stabs in the lift, a warm pad and sub bed, and a lively shaker/snare/clap
// kit with tom fills.
// Four-bar progression (C6 Am7 Dm7 G7) that keeps turning over without losing the sun.
// Sections: 0-4 intro (harp arp, keys, pad, shaker, aura/halo); 4-20 hook A (bell 4-bar phrase,
// bass/fifth, sub, kick, snare, toms); 20-28 break (no kick, snare or toms: harp arp, keys,
// pad, bass, sub, shaker); 28-44 hook B lift (bell 8-bar phrase, brass stabs, clap, toms);
// 44-48 hook A tag (bell 4-bar phrase returns, no kick, snare, toms, clap or brass);
// 48-52 outro (harp arp; keys, bass and bell stop at bar 48; pad, sub and shaker ring to 49).
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.06, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(1.95).roomlp(5200).roomdim(2200).roompredelay(0.018);
const comp = { threshold: -19, ratio: 2.8, attack: 0.014, release: 0.17, makeup: 2.9 };
const master = { gain: 2.7, ceiling: -2.6, compressor: comp };

const changes = "<C6 Am7 Dm7 G7>";

// Bell: hook A (4 bars), a higher 8-bar lift hook B, and the 4-bar tag at 44-48.
const tuneA = note(`<[g5 c6 ~ e5 g5 c6 ~ d6] [a5 c6 ~ e5 a5 c6 ~ b5]
  [a5 d6 ~ f5 a5 d6 ~ c6] [b5 d6 ~ g5 b5 d6 ~ f6]>`);
const tuneB = note(`<[c6 e6 ~ g6 a6 ~ g6 e6] [a5 c6 ~ e6 g6 e6 ~ c6]
  [d6 ~ f6 a6 g6 ~ f6 d6] [b5 d6 ~ g6 f6 ~ d6 b5]
  [e6 ~ g6 c6 e6 ~ d6 c6] [c6 e6 ~ a5 c6 ~ b5 a5]
  [d6 ~ f6 a5 d6 ~ e6 d6] [d6 b5 ~ g5 b5 ~ d6 g6]>`);
const bell = hall(
  feel(stack(
    tuneA.during("4-20 44-48"),
    tuneB.during("28-44"),
  ).sound("bell").gate(0.58).release(0.32).decay(0.22).sustain(0.08)
    .hpf(720).lpf(5200).velocity("1 .86 .94 .84 .9 .82").gain(0.23),
  0.008, 0.1, 1.31)).delay(.22).delaysync(3 / 8).delayfeedback(.28).room(.3).pan(.56);

// Harp: rolling arpeggios that carry the intro, the break and the outro.
const harp = hall(
  feel(chord(changes).voicing("rootless").anchor("c5").mode("above")
    .arp("<[0 1 2 3 2 1 2 3] [3 2 1 0 1 2 3 2]>")
    .sound("harp").gate(0.75).release(.28).velocity(".95 .76 .86 .72 .9 .76")
    .hpf(240).lpf(7500).gain(0.25),
  0.01, 0.14, 1.91)).delay(.22).delaysync(3 / 8).delayfeedback(.26).room(.34).pan(.6)
  .during("0-4 20-28 48-52");

// Keys: off-beat calypso comps, short and bright.
const keys = hall(
  feel(chord(changes).voicing("close").anchor("c5").struct("<~ x ~ x ~ x> <~ x x ~ x ~>")
    .sound("keys").velocity(".78 .96").hpf(260).lpf(4200).gain(0.23),
  0.008, 0.12, 0.31)).room(.2).pan(.42).during("0-48");

// Pad: a warm low-mid bed under everything, keeping the wrap soft.
const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("pad")
    .adsr(0.28, 0.45, 0.55, 0.7).gate(0.92).hpf(170).lpf(2400).gain(0.14),
).room(.28).pan(.5).during("0-49");

// Sub: sustained root under the bass for low-end weight.
const sub = feel(
  chord(changes).rootNotes(2).sound("sub")
    .adsr(0.05, 0.25, 0.85, 0.22).gate(0.98).hpf(36).lpf(220).velocity(".8")
    .gain(0.2),
  0.004, 0.06, 0.61).duck(.22, 0.13).during("4-49");

// Brass: short syncopated stabs that lift hook B.
const brass = hall(
  feel(chord(changes).voicing("close").anchor("c4").struct("<[x@2 ~ x ~] [~ x@2 ~ x]>")
    .sound("brassChord").adsr(0.008, 0.16, 0.24, 0.12).gate(0.5)
    .hpf(340).lpf(5200).velocity(".9 1").gain(0.17),
  0.007, 0.1, 0.63)).duck(.26, 0.1).room(.24).pan(.56).during("28-44");

// Bass: bouncy root-and-push with a fifth pickup in every second bar.
const bass = feel(
  chord(changes).rootNotes(2).struct("<x ~ x ~ ~ x ~ x> <x ~ ~ x x ~ x ~>")
    .sound("bass").gate(.78).adsr(0.006, 0.14, 0.45, 0.06)
    .hpf(40).lpf(560).lpenv(1.6).velocity("1 .82 .9 .86 .78 .88").gain(0.4),
  0.005, 0.08, 0.97).duck(.26, 0.12).during("4-48");
const bassFifth = feel(
  chord(changes).rootNotes(2).transpose(7).struct("<~ ~ ~ x ~ ~ ~ ~> <~ ~ ~ ~ ~ ~ ~ x>")
    .sound("bass").gate(.7).adsr(0.005, 0.12, 0.4, 0.05)
    .hpf(42).lpf(520).lpenv(1.5).velocity(".72 .84").gain(0.21),
  0.005, 0.08, 1.13).duck(.26, 0.12).during("4-48");

// Kit: calypso kick, soft snare and clap, rim ticks, shaker sixteenths, tom fills.
const kick = feel(
  stack(
    sound("<kick ~ kick [~ kick] ~ kick ~ ~>").lpf(2500)
      .velocity("1 .86 .8").gain(0.42),
    sound("<~ ~ ~ kickSoft>").velocity("~ ~ ~ .36").gain(0.14),
  ),
  0.006, 0.08, 1.21).during("4-20 28-44");
const snare = feel(
  stack(
    sound("<~ snareSoft ~ snareSoft>").velocity("~ .8 ~ .88").hpf(300).lpf(8600).gain(0.36),
    sound("<~ cp ~ ~>").velocity("~ .45 ~ ~").hpf(620).lpf(7000).gain(0.16),
  ),
  0.008, 0.12, 1.47).pan(.5).room(.2).during("4-20 28-44");
const clap = feel(
  sound("<~ cp ~ cp>").velocity("~ .72 ~ .8").hpf(720).lpf(8800).gain(0.24),
  0.01, 0.16, 1.83).pan(.58).room(.24).during("28-44");
const toms = feel(
  sound("<~ ~ ~ ~> <~ ~ lt ~> <~ ~ ~ ~> <~ mt lt ~>")
    .velocity("~ .75 .84 .88").hpf(90).lpf(4400).gain(0.23),
  0.012, 0.2, 2.11).pan(.62).room(.34).during("4-20 28-44");
const shaker = feel(
  stack(
    sound("[shaker ~ shaker shaker]*2").velocity(".7 .45 .85 .55").hpf(2800).lpf(7000).gain(0.31),
    sound("[hh:2 ~ hh:1 ~]*4").velocity(".28 .4").hpf(6400).lpf(8400).gain(0.2),
  ),
  0.01, 0.18, 1.61).pan(rand.seed(2.27).range(.58, .74)).room(.18).during("0-49");

const halo = chord(changes).voicing("close").anchor("c6")
  .struct("<[x ~ x ~ x ~ x ~] [~ x ~ x ~ x ~ x]>").arp("0 2 1 3 2 1 3 2")
  .sound("pluck").gate(0.35).release(0.18).hpf(1700)
  .lpf(perlin.seed(10).range(5200, 9200))
  .velocity(".72 .55 .84 .6").gain(0.08)
  .delay(0.22).delaysync(3 / 16).delayfeedback(0.26).room(.36).pan(.66);

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(6).range(1200, 2300)).chorus(0.28)
  .gain(0.06).room(.5).pan(.56);

const spark = chord(changes).voicing("close").anchor("c5")
  .struct("<[x ~ x x ~ x ~ x] [x ~ x x ~ x x ~]>").arp("0 2 1 3 2 1 3 2")
  .sound("pluck").gate(0.4).release(0.15).hpf(900)
  .lpf(perlin.seed(9).range(4200, 8800))
  .velocity(".7 .54 .86 .58 .78 .6").gain(0.07)
  .delay(0.18).delaysync(3 / 16).delayfeedback(0.24).room(.28).pan(.62);

const synth = chord(changes).voicing("rootless").anchor("g5")
  .struct("<[~ x ~ x x ~ x ~] [x ~ x x ~ x ~ x]>").arp("1 2 3 2 0 1 2 3 2 1 0 2 1 2 3 2")
  .sound("pulse").pw(0.3).pwsweep(0.12).adsr(0.005, 0.15, 0.46, 0.1)
  .ftype("ladder").lpenv(1.5).lpdecay(0.12).hpf(360)
  .lpf(perlin.seed(122).range(3000, 6200))
  .unison(3).detune(0.08).spread(0.5).vib(5.4, 0.07).chorus(0.14)
  .gate(0.78).release(0.1).velocity("1 .76 .88 .8 .94 .78 .86 .9")
  .gain(0.135)
  .delay(0.22).delaysync(3 / 8).delayfeedback(0.28).room(0.3).pan(0.58)
  .during("4-48");

const stabSynth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[x@2 ~ x@2 ~ ~ x@2] [~ ~ x@2 ~ x@2 ~]>")
  .sound("supersaw").unison(5).detune(0.16).spread(0.85)
  .adsr(0.006, 0.16, 0.34, 0.12).gate(0.55).hpf(300)
  .lpf(perlin.seed(123).range(1800, 5200)).chorus(0.22)
  .velocity(".84 1 .9").gain(0.115).duck(0.35, 0.12).room(0.24).pan(0.5)
  .during("28-44");

export default song(
  { title: "Lemonade Stand", bpm: 124, bars: 52, seed: 103, each: hall, master },
  {
    synth,
    stabSynth,
    aura,
    halo,
    spark,
    keys, pad, sub, bass, bassFifth, shaker, harp,
    0.25: { bell, kick, snare },
    0.4: { toms },
    0.55: { brass, clap },
  },
);
