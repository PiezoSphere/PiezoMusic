// Bicycle Bell Parade — happy, E major, 114 bpm, 54 bars (113.7 s).
//
// A parade of bells rolling down a sunny street: a bouncy vibraphone hook with a glass echo
// answering from the right, a bell call in the break and a bell tag in the outro, a bright
// plucked arpeggio, a bouncing root-fifth-octave bass, a warm pad and sub bed, and a
// tom-and-clap kit with cowbell and tom fills on the fourth and sixth bars of each six-bar phrase.
// Six-bar progression (E C#m7 A6 B7 F#m7 B7), ending on B7 so the loop turns over.
// Sections: 0-6 intro (vibes arp, pluck, pad, shaker, aura/halo); 6-18 hook A (vibes riffA, glass
// echo, keys, bass/fifth/octave, sub, kick, rim, toms); 18-24 break (no kick, rim or toms:
// bell call over pad, keys, pluck, bass, sub, shaker); 24-36 hook B (vibes riffB, glass
// echo, clap, brass, cowbell, toms); 36-48 hook A' (vibes riffA, glass echo, clap, brass,
// cowbell, toms); 48-54 outro (vibes arp, bell tag, pluck, shaker, pad tail, aura/halo; bass ends
// at bar 48; pad and shaker ring to bar 51).
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.05, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(2.1).roomlp(5000).roomdim(2000).roompredelay(0.02);
const comp = { threshold: -19, ratio: 2.8, attack: 0.012, release: 0.18, makeup: 3.0 };
const master = { gain: 2.6, ceiling: -2.2, compressor: comp };

const changes = "<E C#m7 A6 B7 F#m7 B7>";

// Vibraphone: hook A (6 bars), hook B (6 bars, higher), and the broken-chord intro/outro.
const riffA = note(`<[e5 ~ b5 ~ e6 ~ b5 ~ g#5 ~ e5 b5 ~ e6 ~ b5]
  [c#5 ~ ~ g#5 c#6 ~ g#5 e5 ~ ~ c#5 ~ g#5 c#6 ~ g#5]
  [a4 ~ e5 ~ a5 ~ ~ e5 c#5 ~ a4 e5 ~ a5 ~ ~ e5]
  [b4 ~ f#5 ~ b5 ~ d#5 ~ ~ f#5 b4 ~ d#5 b5 ~ f#5]
  [f#5 ~ c#6 ~ f#6 ~ c#6 ~ a5 ~ f#5 c#6 ~ f#6 ~ a5]
  [d#5 ~ b5 ~ d#6 ~ b5 ~ f#5 ~ d#5 b5 ~ d#6 ~ f#5]
  [e5 ~ ~ b5 e6 ~ b5 g#5 ~ e5 ~ b5 e6 ~ b5 g#5 ~]
  [c#5 ~ e5 ~ g#5 c#6 ~ g#5 ~ e5 ~ c#5 g#5 c#6 ~ ~]
  [a4 ~ c#5 a5 ~ e5 ~ a4 ~ c#5 e5 a5 ~ e5 c#5 ~]
  [b4 ~ d#5 f#5 ~ b5 ~ f#5 ~ d#5 b5 f#5 ~ d#5 ~ b4]
  [f#5 ~ a5 c#6 ~ f#6 ~ c#6 ~ a5 f#6 c#6 ~ a5 ~ f#5]
  [d#5 ~ b5 d#6 ~ f#6 ~ b5 ~ d#6 f#6 b5 ~ f#5 ~ d#5]>`);
const riffB = note(`<[b5 ~ ~ e6 ~ b5 g#5 ~ ~ e6 ~ b5 ~ e6 g#5 ~]
  [c#6 ~ ~ g#5 ~ e5 g#5 ~ ~ c#6 ~ g#5 ~ e5 c#6 ~]
  [a5 ~ ~ e6 ~ c#6 a5 ~ ~ e6 ~ c#6 ~ a5 e6 ~]
  [b5 ~ ~ f#6 ~ d#6 b5 ~ ~ f#6 ~ d#6 ~ b5 f#6 ~]
  [c#6 ~ ~ f#6 ~ a5 c#6 ~ ~ f#6 ~ a5 ~ c#6 f#6 ~]
  [b5 ~ ~ d#6 ~ f#6 b5 ~ ~ d#6 ~ f#5 ~ b5 d#6 ~]
  [b5 ~ e6 ~ ~ b5 ~ g#5 b5 ~ e6 ~ ~ b5 g#5 ~]
  [c#6 ~ g#5 ~ ~ e5 ~ g#5 c#6 ~ g#5 ~ ~ e5 c#6 ~]
  [a5 ~ e6 ~ ~ c#6 ~ a5 e6 ~ c#6 ~ ~ a5 e6 ~]
  [b5 ~ f#6 ~ ~ d#6 ~ b5 f#6 ~ d#6 ~ ~ b5 f#6 ~]
  [c#6 ~ a5 ~ ~ f#6 ~ c#6 a5 ~ f#6 ~ ~ c#6 a5 ~]
  [b5 ~ d#6 ~ ~ f#6 ~ b5 d#6 ~ f#6 ~ ~ b5 d#6 ~]>`);
const vibes = hall(
  feel(stack(
    riffA.during("6-18 36-48"),
    riffB.during("24-36"),
    chord(changes).voicing("close").anchor("e6")
      .arp("<[0 2 1 3 2 1 3 2] [3 1 2 0 2 3 1 2] [0 1 2 3 2 1 0 2] [3 2 1 0 1 2 3 2] [1 3 2 0 3 1 2 1] [2 0 3 1 2 3 0 2]>")
      .during("0-6 48-54"),
  ).sound("vibraphone").gate(0.6).release(0.32).hpf(360).lpf(8600)
    .velocity("1 .82 .9 .78 .95 .82").gain(0.36),
  0.008, 0.12, 1.31)).delay(.2).delaysync(3 / 8).delayfeedback(.28).room(.3).pan(.48);

// Glass: off-beat echo of the hook's top notes, answering from the far side.
const echo = hall(
  feel(note(`<[~@4 e6 ~ b5] [~@4 c#6 ~ g#5] [~@4 e6 ~ c#5] [~@4 f#6 ~ d#6]
    [~@4 c#6 ~ a5] [~@4 d#6 ~ b5]>`)
    .during("6-18 24-48").sound("glass").gate(.32).release(.55).hpf(1400)
    .lpf(9200).velocity(".58 .72 .52 .67").gain(0.17),
  0.012, 0.18, 1.73)).delay(.3).delaysync(3 / 8).delayfeedback(.36).room(.42).pan(.72);

// Bell: calls in the break and tags the outro.
const bell = hall(
  feel(note(`<~ b5 ~ e6 ~ b5 ~ e6> <~ c#6 ~ g#5 ~ c#6 ~ g#5>
    <~ e6 ~ b5 ~ e6 ~ g#6> <~ f#6 ~ b5 ~ f#6 ~ d#6>
    <~ c#6 ~ a5 ~ c#6 ~ a5> <~ b5 ~ d#6 ~ b5 ~ f#5>`)
    .during("18-24 48-54").sound("bell").gate(.35).release(.9).hpf(1100).lpf(8200)
    .velocity(".72 .9 .65 .85").gain(0.17),
  0.016, 0.18, 2.19)).delay(.28).delaysync(3 / 8).delayfeedback(.34).room(.38).pan(.66);

// Keys: short off-beat chord stabs under the riff, from the first hook to bar 48.
const keys = hall(
  feel(chord(changes).voicing("close").anchor("c5").struct("<~ x ~ x ~ x>")
    .sound("keys").velocity(".75 .95").hpf(300).lpf(4500).gain(0.22),
  0.009, 0.12, 0.31)).room(.2).pan(.38).during("6-48");

// Pluck: bright sixteenth arpeggio, the pulse of the bicycle chain, all loop.
const arp = hall(
  feel(chord(changes).voicing("rootless").anchor("g5").arp("<[0 1 2 3 2 1 2 3]*2>")
    .sound("pluck").gate(0.5).release(0.14).hpf(600)
    .lpf(perlin.seed(4).range(2400, 4800)).velocity("[.95 .6 .78 .6 .86 .64]*2")
    .gain(perlin.seed(5).range(0.15, 0.22)),
  0.006, 0.1, 1.07)).delay(.2).delaysync(3 / 16).delayfeedback(.28).room(.26).pan(.34);

// Pad: a warm bed all the way to the outro, keeping the mix full and the loop soft.
const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("pad")
    .adsr(0.3, 0.45, 0.55, 0.7).gate(0.95).hpf(170).lpf(2400).gain(0.14),
).room(.3).pan(.52).during("0-51");

// Sub: sustained root under the parade, adding weight below the bass.
const sub = feel(
  chord(changes).rootNotes(2).sound("sub")
    .adsr(0.05, 0.25, 0.85, 0.22).gate(0.98).hpf(36).lpf(220).velocity(".8")
    .gain(0.19),
  0.004, 0.06, 0.61).duck(.22, 0.13).during("6-48");

// Brass: a short bright stab answering the hook in the lift.
const brass = hall(
  feel(chord(changes).voicing("close").anchor("c4").struct("<[~ ~ x@2 ~] [~ ~ x@2 x@2]>")
    .sound("brassChord").adsr(0.008, 0.16, 0.25, 0.12).gate(0.55)
    .hpf(360).lpf(5000).velocity(".9 1").gain(0.16),
  0.007, 0.1, 1.91)).duck(.28, 0.1).room(.24).pan(.58).during("24-48");

// Bass: bouncing root, fifth and octave with syncopated pushes into every bar.
const bass = feel(
  chord(changes).rootNotes(2).struct("<x ~ ~ x ~ x ~ x> <x ~ x ~ ~ x x ~>")
    .sound("bass").gate(.74).adsr(0.006, 0.14, 0.45, 0.06)
    .hpf(42).lpf(560).lpenv(1.6).velocity("1 .84 .92 .8 .88 .78").gain(0.38),
  0.005, 0.08, 0.97).duck(.28, 0.12).during("6-48");
const bassFifth = feel(
  chord(changes).rootNotes(2).transpose(7).struct("<~ x ~ ~ x ~ ~ ~> <~ ~ ~ x ~ ~ ~ x>")
    .sound("bass").gate(.7).adsr(0.005, 0.12, 0.4, 0.05)
    .hpf(44).lpf(520).lpenv(1.5).velocity(".72 .84").gain(0.21),
  0.005, 0.08, 1.13).duck(.28, 0.12).during("6-48");
const bassOctave = feel(
  chord(changes).rootNotes(2).transpose(12).struct("<~ ~ x ~ ~ ~ ~ ~> <~ ~ ~ ~ x ~ ~ ~>")
    .sound("bass").gate(.65).adsr(0.005, 0.11, 0.38, 0.05)
    .hpf(46).lpf(500).lpenv(1.4).velocity(".68 .8").gain(0.16),
  0.005, 0.08, 1.29).duck(.28, 0.12).during("6-48");

// Kit: marching kick on one and three, rim/snare, shaker sixteenths, toms every sixth bar.
const kick = feel(
  stack(
    sound("<kick ~ kick ~>").lpf(2600).velocity("1 .88").gain(0.42),
    sound("<~ ~ ~ kickSoft>").lpf(2200).velocity("~ ~ ~ .38").gain(0.15),
  ),
  0.006, 0.08, 1.21).during("6-18 24-48");
const rim = feel(
  stack(
    sound("<~ rim ~ rim> <~ rim rim ~>").velocity("~ .85 ~ .95").hpf(420).lpf(8200).gain(0.32),
    sound("~ snareSoft ~ ~").velocity("~ .58").hpf(220).lpf(9000).gain(0.2),
  ),
  0.007, 0.12, 1.47).pan(.46).room(.18).during("6-18 24-48");
const clap = feel(
  sound("<~ cp ~ cp>").velocity("~ .72 ~ .8").hpf(700).lpf(9200).gain(0.25),
  0.01, 0.16, 1.83).pan(.58).room(.24).during("24-48");
const toms = feel(
  sound("<~ ~ ~ ~> <~ ~ ~ ~> <~ ~ ~ ~> <~ lt ~ mt> <~ ~ ~ ~> <~ ht mt lt>")
    .velocity("~ .75 .85 .9").hpf(90).lpf(4600).gain(0.24),
  0.012, 0.2, 2.11).pan(.62).room(.36).during("6-18 24-48");
const cowbell = feel(
  sound("<~ cb ~ cb ~ ~ ~> <~ cb ~ cb ~ cb ~>")
    .velocity("~ .7 ~ .8").hpf(520).lpf(6200).gain(0.17),
  0.008, 0.12, 2.33).pan(.64).room(.22).during("24-48");
const shaker = feel(
  stack(
    sound("[shaker hh:1]*4").velocity(".52 .78 .5 .74").hpf(2700).lpf(8600).gain(0.32),
    sound("[hh:2 ~ hh:4 ~]*4").velocity(".28 .42").hpf(6400).lpf(10800).gain(0.23),
  ),
  0.01, 0.18, 1.61).pan(rand.seed(2.61).range(.58, .74)).room(.18).during("0-51");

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
  .struct("<[x ~ x x ~ x ~ x] [x ~ x ~ x x ~ x]>").arp("0 1 2 3 2 1 2 0 1 2 3 2 1 0 1 2")
  .sound("pulse").pw(0.3).pwsweep(0.12).adsr(0.005, 0.15, 0.46, 0.1)
  .ftype("ladder").lpenv(1.5).lpdecay(0.12).hpf(360)
  .lpf(perlin.seed(31).range(3000, 6200))
  .unison(3).detune(0.08).spread(0.5).vib(5.4, 0.07).chorus(0.14)
  .gate(0.78).release(0.1).velocity("1 .76 .88 .8 .94 .78 .86 .9")
  .gain(0.135)
  .bus(2).delay(0.22).delaysync(3 / 8).delayfeedback(0.28).room(0.3).pan(0.58)
  .during("6-48");

const stabSynth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[~ x@2 ~ x@2 ~] [x@2 ~ x@2 ~ x@2]>")
  .sound("supersaw").unison(5).detune(0.16).spread(0.85)
  .adsr(0.006, 0.16, 0.34, 0.12).gate(0.55).hpf(300)
  .lpf(perlin.seed(32).range(1800, 5200)).chorus(0.22)
  .velocity(".84 1 .9").gain(0.115).duck(0.35, 0.12).bus(3).room(0.24).pan(0.5)
  .during("24-48");

export default song(
  { title: "Bicycle Bell Parade", bpm: 114, bars: 54, seed: 107, each: hall, master },
  {
    synth,
    stabSynth,
    aura,
    halo,
    keys, pad, bass, bassFifth, bassOctave, sub, arp, shaker, echo, bell,
    0.25: { vibes, kick, rim },
    0.4: { toms, cowbell },
    0.55: { clap, brass },
  },
);
