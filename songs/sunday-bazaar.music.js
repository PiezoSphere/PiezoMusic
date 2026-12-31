// Sunday Bazaar — happy, A mixolydian, 126 bpm, 56 bars (106.7 s).
//
// A busy market street at ten in the morning: a syncopated kalimba hook answered by marimba
// and then by a distant bell, a swung pluck arpeggio, a walking bass that steps up to the
// fifth and octave, warm pad and sub, hand claps, rim and toms, and a bright shaker.
// Seven-bar progression (A7 F#m7 Bm7 Em7 Dmaj7 G Em7), all diatonic to A mixolydian.
// Sections: 0-7 intro (kalimba arp, pluck, pad, shaker, aura, halo); 7-21 hook A (kalimba hookA,
// marimba answer from bar 14, bass/fifth/octave, sub, kick, clap, toms); 21-28 break (no
// kick or clap: pad, bass, fifth/octave, sub, toms, marimba call, pluck, shaker); 28-42
// hook B lift (kalimba hookB, marimba answer from bar 35, distant bell from bar 35, claps,
// toms); 42-49 hook A tag (kalimba hookA returns, bell and marimba continue); 49-56 outro
// (kalimba arp, pluck, pad tail to bar 54, aura and halo; shaker, bass, sub, toms and bell end at 49).
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.13, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(2.0).roomlp(4600).roomdim(1300).roompredelay(0.018);
const comp = { threshold: -18, ratio: 2.4, attack: 0.015, release: 0.17, makeup: 2.9 };
const master = { gain: 2.65, ceiling: -2.6, compressor: comp };

const changes = "<A7 F#m7 Bm7 Em7 Dmaj7 G Em7>";

// Kalimba: the street's hook (7 bars), a lift version, and the broken-chord intro/outro.
const hookA = note(`<[a5@2 c#6 b5 ~ a5 e6 c#6] [f#5@2 a5 c#6 ~ a5 e5 c#5]
  [b5@2 d6 f#6 ~ d6 c#6 b5] [e5@2 g5 b5 ~ d6 b5 g5]
  [d5@2 f#5 a5 ~ c#6 a5 f#5] [b5@2 d6 g6 ~ d6 b5 g5]
  [b5 g5 e5 ~ d6 b5 g5@2]>`);
const hookB = note(`<[e6 c#6 a5 ~ c#6 e6@2 a5] [c#6 a5 f#5 ~ a5 c#6@2 f#5]
  [d6 b5 f#5 ~ b5 d6@2 f#5] [b5 g5 e5 ~ g5 b5@2 d6]
  [a5 f#5 d5 ~ f#5 a5@2 c#6] [d6 b5 g5 ~ b5 d6@2 g6]
  [e6 b5 g5 ~ d6 b5@2 g5]>`);
const kalimba = hall(
  feel(stack(
    hookA.during("7-21 42-49"),
    hookB.during("28-42"),
    chord(changes).voicing("close").anchor("a5")
      .arp("<[0 1 2 1 0 1 2 1] [2 1 0 1 2 1 0 1] [1 2 3 2 1 2 3 2]>")
      .during("0-7 49-56"),
  ).sound("kalimba").gate(0.85).release(0.32).hpf(360).lpf(5200)
    .velocity("1 .82 .9 .78 .95 .82").gain(0.36),
  0.008, 0.14, 0.19)).delay(.2).delaysync(3 / 8).delayfeedback(.3).room(.32).pan(.58);

// Marimba: answers the hook in the gaps and takes the call in the break.
const marimba = hall(
  feel(note(`<[~@4 e6 ~ a5] [~@4 c#6 ~ a5] [~@4 f#6 ~ d6] [~@4 b5 ~ g5]
    [~@4 a5 ~ f#5] [~@4 d6 ~ b5] [~@4 g5 ~ e5]>`)
    .during("14-28 35-49").sound("marimba").gate(0.7).release(0.3).hpf(360).lpf(6200)
    .velocity(".9 .75 .85 .7").gain(0.25),
  0.01, 0.14, 1.57)).delay(.18).delaysync(3 / 8).delayfeedback(.24).room(.3).pan(.38);

// Bell: the far stall answering in the lift and the tag.
const bell = hall(
  feel(note(`<[~@4 e6 ~ a5] [~@4 c#6 ~ f#6] [~@4 d6 ~ b5] [~@4 b5 ~ g5]
    [~@4 a5 ~ d6] [~@4 d6 ~ b5] [~@4 e6 ~ b5]>`)
    .during("35-49").sound("bell").gate(0.35).release(1.2).hpf(1050).lpf(6500)
    .velocity(".7 .9 .62 .85").gain(0.15),
  0.02, 0.24, 2.29)).delay(.3).delaysync(3 / 8).delayfeedback(.4).room(.42).pan(.72);

// Pluck: the swung sixteenths of the crowd, spelling the chord under the hook.
const pluck = hall(
  feel(chord(changes).voicing("rootless").anchor("a5").arp("<[0 1 2 3 2 3 1 2]*2>")
    .sound("pluck").gate(0.5).release(0.12).hpf(600)
    .lpf(perlin.seed(6).range(2000, 4000)).velocity("[.95 .5 .7 .55 .88 .5 .65 .6]*2")
    .gain(0.21),
  0.007, 0.12, 0.79)).delay(.22).delaysync(3 / 16).delayfeedback(.32).room(.26).pan(.36);

// Pad: warm shade between the stalls.
const pad = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("warmPad")
    .adsr(0.5, 0.45, 0.7, 0.9).gate(1.05).hpf(220).lpf(2200).velocity(".82")
    .gain(0.17),
).room(.4).pan(.5).during("0-54");

// Sub: sustained root under the walking bass for warmth.
const sub = feel(
  chord(changes).rootNotes(2).sound("sub")
    .adsr(0.05, 0.25, 0.85, 0.22).gate(0.98).hpf(36).lpf(220).velocity(".78")
    .gain(0.17),
  0.004, 0.06, 0.61).duck(.22, 0.13).during("7-49");

// Bass: root, fifth and octave walking under the swung street pulse.
const bass = feel(
  chord(changes).rootNotes(2).struct("<x ~ x x ~ x x ~> <x ~ x ~ x x ~ x>")
    .sound("bass").gate(.82).adsr(0.005, 0.13, 0.45, 0.06)
    .hpf(38).lpf(560).lpenv(1.7).velocity("1 .82 .9 .74 .88 .78").gain(0.39),
  0.006, 0.1, 0.97).duck(.3, 0.14).during("7-49");
const bassFifth = feel(
  chord(changes).rootNotes(2).transpose(7).struct("<~ ~ ~ x ~ ~ ~ ~> <~ ~ x ~ ~ ~ x ~>")
    .sound("bass").gate(.7).adsr(0.005, 0.12, 0.4, 0.05)
    .hpf(42).lpf(520).lpenv(1.5).velocity(".72 .84").gain(0.21),
  0.006, 0.1, 1.13).duck(.3, 0.14).during("7-49");
const bassOctave = feel(
  chord(changes).rootNotes(2).transpose(12).struct("<~ ~ ~ ~ ~ ~ ~ x> <~ ~ ~ ~ x ~ ~ ~>")
    .sound("bass").gate(.66).adsr(0.005, 0.11, 0.38, 0.05)
    .hpf(44).lpf(500).lpenv(1.4).velocity(".68 .8").gain(0.16),
  0.006, 0.1, 1.29).duck(.3, 0.14).during("7-49");

// Percussion: soft kick, hand clap and rim, toms answering the hook, shaker sixteenths.
const kick = feel(
  sound("<kickSoft ~ kickSoft ~ ~ kickSoft ~ kickSoft>")
    .lpf(2800).velocity("1 .8 .85 .78").gain(0.42),
  0.007, 0.1, 1.21).during("7-21 28-49");
const clap = feel(
  stack(
    sound("<[~ cp ~ ~] [~ ~ cp ~]>").velocity("~ .9 ~ .85").hpf(320).lpf(7000).gain(0.27),
    sound("<[~ ~ ~ rim] [~ ~ ~ rim]>").late(0.004).hpf(1400).lpf(7000).gain(0.15),
  ),
  0.01, 0.16, 1.43).room(.3).during("7-21 28-49");
const toms = feel(
  sound("<[~ ~ ~ ~] [~ ~ ~ ~] [~ ~ ~ ~] [~ lt ~ mt] [~ ~ ~ ~] [~ ~ ~ ~] [~ ht mt lt]>")
    .velocity("~ .8 .9 1").hpf(84).lpf(4200).gain(0.27),
  0.012, 0.2, 1.61).pan(.62).room(.4).during("7-49");
const shaker = feel(
  stack(
    sound("[shaker hh:1 shaker hh:2]*2").velocity(".52 .84 .58 .9").hpf(2600).lpf(6800).gain(0.18),
    sound("[hh:4 ~ hh:2 ~]*4").velocity(".26 .4").hpf(6200).lpf(7600).gain(0.1),
  ),
  0.013, 0.24, 1.83).pan(rand.seed(2.19).range(.58, .72)).room(.16).during("0-49");

const halo = chord(changes).voicing("close").anchor("c6")
  .struct("<[x ~ x ~ x ~ x ~] [~ x ~ x ~ x ~ x]>").arp("0 2 1 3 2 1 3 2")
  .sound("pluck").gate(0.35).release(0.18).hpf(1700)
  .lpf(perlin.seed(12).range(3400, 6000))
  .velocity(".72 .55 .84 .6").gain(0.035)
  .delay(0.22).delaysync(3 / 16).delayfeedback(0.26).room(.36).pan(.66);

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(8).range(1200, 2300)).chorus(0.28)
  .gain(0.05).room(.5).pan(.56);

const spark = chord(changes).voicing("close").anchor("c5")
  .struct("<[x ~ x x ~ x ~ x] [x ~ x x ~ x x ~]>").arp("0 2 1 3 2 1 3 2")
  .sound("pluck").gate(0.4).release(0.15).hpf(900)
  .lpf(perlin.seed(11).range(3000, 5400))
  .velocity(".7 .54 .86 .58 .78 .6").gain(0.03)
  .delay(0.18).delaysync(3 / 16).delayfeedback(0.24).room(.28).pan(.62);

const synth = chord(changes).voicing("rootless").anchor("g5")
  .struct("<[~ x ~ x x ~ x ~] [x ~ x x ~ x ~ x]>").arp("3 2 1 0 1 2 3 2 1 0 2 1 3 2 1 0")
  .sound("pulse").pw(0.3).pwsweep(0.12).adsr(0.005, 0.15, 0.46, 0.1)
  .ftype("ladder").lpenv(1.5).lpdecay(0.12).hpf(360)
  .lpf(perlin.seed(227).range(3000, 6200))
  .unison(3).detune(0.08).spread(0.5).vib(5.4, 0.07).chorus(0.14)
  .gate(0.78).release(0.1).velocity("1 .76 .88 .8 .94 .78 .86 .9")
  .gain(0.135)
  .bus(2).delay(0.22).delaysync(3 / 8).delayfeedback(0.28).room(0.3).pan(0.58)
  .during("7-49");

const stabSynth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[~ x@2 ~ x@2 ~] [x@2 ~ x@2 ~ x@2]>")
  .sound("supersaw").unison(5).detune(0.16).spread(0.85)
  .adsr(0.006, 0.16, 0.34, 0.12).gate(0.55).hpf(300)
  .lpf(perlin.seed(228).range(1800, 5200)).chorus(0.22)
  .velocity(".84 1 .9").gain(0.105).duck(0.35, 0.12).bus(3).room(0.24).pan(0.5)
  .during("28-49");

export default song(
  { title: "Sunday Bazaar", bpm: 126, bars: 56, seed: 14, each: hall, master },
  {
    synth,
    stabSynth,
    aura,
    halo,
    spark,
    kalimba, pluck, shaker, bass, bassFifth, bassOctave, sub, pad, marimba, toms, 0.3: { kick, clap },
    0.45: { bell },
  },
);
