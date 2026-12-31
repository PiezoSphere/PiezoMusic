// Paper Kite Morning — happy, G major, 118 bpm, 48 bars (97.6 s).
//
// A sunny morning that keeps opening: a marimba hook with a bell counter-melody, a harp
// answering on the off-beats, a plucked sixteenth arpeggio, a warm sub and pad bed under a
// walking bass that steps to the fifth, and a light kit that grows from rim and shaker into
// a full clap groove. Eight-bar progression (G D Em7 Cmaj7 Am7 D7 G D7) so the last bar
// always turns back into the first.
// Sections: 0-12 intro (marimba broken chords, harp, pluck, shaker, aura/halo; bass and sub enter
// at bar 4); 12-24 hook A (marimba tune, warm pad, keys, soft kick/snare, bass fifth);
// 24-28 break (hook drops to a glass bell call over pad, keys, bass, sub, shaker, harp,
// pluck, aura and halo, no kick or snare); 28-44 hook B lift (higher marimba tune, bell answer,
// clap from bar 32); 44-48 marimba arp outro (harp, pluck, aura and halo continue; shaker, keys and
// bass end at bar 44, pad and sub ring to 45).
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.07, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(2.35).roomlp(5200).roomdim(1500).roompredelay(0.02);
const comp = { threshold: -20, ratio: 3.0, attack: 0.015, release: 0.2, makeup: 3.0 };
const master = { gain: 2.4, ceiling: -2.6, compressor: comp };

const changes = "<G D Em7 Cmaj7 Am7 D7 G D7>";

// Marimba: hook A (8 bars), hook B (8 bars, higher and wider), plus the intro/outro arp.
const tuneA = note(`<[g5@2 b5 d6@2 b5 a5 g5] [a5@3 f#5 d5@2 e5 f#5]
  [g5@2 b5 e6@2 d6 b5 g5] [e5 g5 c6@2 b5 g5 e5]
  [a5@2 c6 e6@2 c6 a5 e5] [d6@3 a5 f#5@2 a5 d6]
  [g5@2 b5 d6@2 e6 d6 b5] [a5 d6 b5 a5 f#5@4]>`);
const tuneB = note(`<[b5 d6 g6@2 d6 b5 g5] [f#5 a5 d6@2 a5 f#5 d5]
  [g5 b5 e6@2 b5 g5 e5] [c6@2 b5 g5 e5 g5 c6]
  [e6@2 c6 a5 c6 e6 c6] [d6@2 a5 f#5 a5 d6 a5]
  [b5@2 d6 g6@2 e6 d6 b5] [a5 b5 a5 f#5 d5@4]>`);
const marimba = hall(
  feel(stack(
    tuneA.during("12-24"),
    tuneB.during("28-44"),
    chord(changes).voicing("close").anchor("d6")
      .arp("<[0 2 3 2 1 3 2 0] [3 2 1 2 3 2 1 0]>")
      .during("0-12 44-48"),
  ).sound("marimba").gate(0.9).release(0.2).velocity("1 .86 1 .9 .95 .82")
    .hpf(330).lpf(9200).gain(0.48),
  0.008, 0.1, 0.17)).delay(.18).delaysync(3 / 8).delayfeedback(.26).room(.3).pan(.58);

// Harp: off-beat chord movement under the hook, steady all the way round.
const harp = hall(
  feel(chord(changes).voicing("rootless").anchor("c5").mode("above")
    .struct("<[~ x ~ x ~ x ~ x] [~ x ~ x ~ x x ~]>")
    .sound("harp").gate(1.35).release(.28).velocity(".75 .95 .75 .88").hpf(210)
    .gain(0.24),
  0.01, 0.14, 0.71)).room(.24).pan(.4);

// Pluck: bright sixteenths spelling each chord through the whole loop.
const arp = hall(
  feel(chord(changes).voicing().anchor("g5").arp("<[0 1 2 3 2 1 2 3]*2>")
    .sound("pluck").gate(0.55).release(0.16).hpf(560)
    .lpf(perlin.seed(5).range(3000, 6500)).velocity("[.95 .6 .8 .6 .72 .88]*2")
    .gain(perlin.seed(6).range(0.14, 0.21)),
  0.006, 0.1, 1.07)).delay(.22).delaysync(3 / 16).delayfeedback(.3).room(.28).pan(.68);

// Pad: a low-mid warm bed that arrives with the bass and stays under the hook and lift.
const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(0.55, 0.5, 0.78, 1.05).gate(1.05).hpf(140).lpf(2200).velocity(".85")
    .gain(0.19),
).room(.42).pan(.46).during("4-45");

// Sub: a sustained root under each bar, warming the very bottom of the mix.
const sub = feel(
  chord(changes).rootNotes(2).sound("sub")
    .adsr(0.06, 0.3, 0.85, 0.25).gate(0.98).hpf(35).lpf(220).velocity(".8")
    .gain(0.27),
  0.004, 0.06, 0.61).duck(.2, 0.14).during("4-45");

// Keys: short off-beat comps, adding a little body in the middle and the lift.
const keys = hall(
  feel(chord(changes).voicing("close").anchor("c5").struct("<~ x@2 ~ x@2>")
    .sound("keys").velocity(".75 .95").hpf(240).lpf(4600).gain(0.22),
  0.008, 0.12, 0.31)).room(.2).pan(.36).during("12-44");

// Bass: root on the one, a syncopated push on the and-of-two, and a fifth pickup.
const bass = feel(
  chord(changes).rootNotes(2).struct("<x ~ x x ~ x ~ x> <x ~ ~ x ~ x x ~>")
    .sound("bass").gate(.8).adsr(0.005, 0.14, 0.48, 0.06).hpf(36).lpf(560).lpenv(1.6)
    .velocity("1 .85 .9 .8 .92 .82").gain(0.42),
  0.006, 0.1, 0.93).duck(.3, 0.14).during("4-44");
const bassFifth = feel(
  chord(changes).rootNotes(2).transpose(7).struct("<~ ~ ~ ~ ~ ~ x ~> <~ ~ ~ ~ x ~ ~ ~>")
    .sound("bass").gate(.72).adsr(0.005, 0.12, 0.42, 0.05)
    .hpf(42).lpf(520).lpenv(1.5).velocity(".72 .84").gain(0.22),
  0.006, 0.1, 1.13).duck(.3, 0.14).during("4-44");

// Kit: light kick, rim/snare on two and four, then a clap in the lift.
const kick = feel(
  stack(
    sound("<kickSoft@2 ~ kickSoft [~ kickSoft] ~>").velocity("1 .78 .82").gain(0.38),
    sound("~ ~ ~ kickSoft").velocity("~ ~ ~ .42").gain(0.16),
  ),
  0.007, 0.1, 1.21).during("12-24 28-44");
const snare = feel(
  stack(
    sound("<~ ~ ~ cp>").velocity("~ ~ ~ .82").hpf(300).gain(0.24),
    sound("~ snareSoft ~ ~").velocity("~ .52").hpf(200).gain(0.2),
    sound("~ ~ rim ~").velocity("~ ~ .5 ~").hpf(900).gain(0.18),
  ),
  0.009, 0.14, 1.43).room(.28).during("12-24 28-44");
const clap = feel(
  sound("<~ cp@2 ~ ~> <~ cp@2 ~ cp>").velocity("~ .75 ~ .82").hpf(680).lpf(9500)
    .gain(0.2),
  0.01, 0.16, 1.83).pan(.58).room(.24).during("32-44");
const shaker = feel(
  stack(
    sound("[~ shaker]*4").velocity(".52 .8 .58 .9").hpf(2000).lpf(9800).gain(0.34),
    sound("[hh:1 ~ hh:4 ~]*4").velocity(".26 .42").hpf(6600).lpf(12000).gain(0.23),
  ),
  0.012, 0.22, 1.67).pan(rand.seed(2.83).range(.56, .72)).room(.16).during("0-44");

// Bell: answers the hook in the gaps, then doubles the top of hook B.
const bell = feel(
  note(`<[~@4 d6 ~ b5] [~@4 a5 ~ f#5] [~@4 b5 ~ g5] [~@4 g5 ~ e5]
    [~@4 e6 ~ c6] [~@4 d6 ~ a5] [~@4 g6 ~ d6] [~@4 f#5 ~ a5]>`)
    .during("32-44").sound("bell").gate(0.35).release(1.15).hpf(1000)
    .lpf(9200).velocity(".72 .9 .62 .85").gain(0.15),
  0.02, 0.2, 2.31).delay(.3).delaysync(3 / 8).delayfeedback(.38).room(.4).pan(.68);
const bellCall = feel(
  note("<~ d6 ~ a5> <~ e6 ~ b5>").during("24-28").sound("glass").gate(0.35)
    .release(.7).hpf(1500).lpf(11500).velocity(".55 .75 .5 .7").gain(0.18),
  0.014, 0.18, 2.63).delay(.28).delaysync(3 / 8).delayfeedback(.34).room(.4).pan(.72);

const halo = chord(changes).voicing("close").anchor("c6")
  .struct("<[x ~ x ~ x ~ x ~] [~ x ~ x ~ x ~ x]>").arp("0 2 1 3 2 1 3 2")
  .sound("pluck").gate(0.35).release(0.18).hpf(1700)
  .lpf(perlin.seed(10).range(5200, 9200))
  .velocity(".72 .55 .84 .6").gain(0.075)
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
  .struct("<[x ~ x x ~ x ~ x] [x ~ x ~ x x ~ x]>").arp("1 2 3 2 0 1 2 3 2 1 0 2 1 2 3 2")
  .sound("pulse").pw(0.3).pwsweep(0.12).adsr(0.005, 0.15, 0.46, 0.1)
  .ftype("ladder").lpenv(1.5).lpdecay(0.12).hpf(360)
  .lpf(perlin.seed(164).range(3000, 6200))
  .unison(3).detune(0.08).spread(0.5).vib(5.4, 0.07).chorus(0.14)
  .gate(0.78).release(0.1).velocity("1 .76 .88 .8 .94 .78 .86 .9")
  .gain(0.135)
  .delay(0.22).delaysync(3 / 8).delayfeedback(0.28).room(0.3).pan(0.58)
  .during("12-44");

const stabSynth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[x@2 ~ x@2 ~ ~ x@2] [~ ~ x@2 ~ x@2 ~]>")
  .sound("supersaw").unison(5).detune(0.16).spread(0.85)
  .adsr(0.006, 0.16, 0.34, 0.12).gate(0.55).hpf(300)
  .lpf(perlin.seed(165).range(1800, 5200)).chorus(0.22)
  .velocity(".84 1 .9").gain(0.115).duck(0.35, 0.12).room(0.24).pan(0.5)
  .during("28-44");

export default song(
  { title: "Paper Kite Morning", bpm: 118, bars: 48, seed: 5, each: hall, master },
  { synth, stabSynth, aura, halo, spark, marimba, bass, bassFifth, sub, shaker, harp, arp, pad, keys, 0.3: { kick, snare }, 0.45: { bell, bellCall, clap } },
);
