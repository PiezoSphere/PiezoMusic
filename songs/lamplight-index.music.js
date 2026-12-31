// Lamplight Index — focus, C dorian, 104 bpm, 56 bars (129.2 s).
//
// A warm plucked arpeggio in sixteenths turns over a seven-bar C-dorian progression (Cm9 F9
// Ebmaj9 Dm7 Gm7 F9 Bbmaj9) between a supersaw pad and a warmPad body. A mobile bass walks
// root-fifth-colour tones on the eighths, a kalimba counter shadows the arp, and a soft
// kick/rim/shaker kit keeps a light pulse. The vibraphone lead is a 16-bar tune (tune A 8 bars,
// tune B 8 bars) built from a long-short-short motif (one long note then two short answers and
// a rest) with C-dorian Eb colour and borrowed Ab blue notes. The break at 32 is a true
// dropout: bass, sub, pluck arp, kalimba, kick, rim and shaker all vanish, leaving pad, a sparse
// vibraphone break tune, bell, aura and chime halo before the lift returns at 40. A soft filtered
// crash marks the break start and the lift.
// Sections: 0-8 pad, pluck arp, aura and halo intro, 8-16 body, mobile bass, sub, soft kit, kalimba
// counter and shaker enter, 16-32 vibes tune A then tune B, 32-40 dropout break (pad, vibes
// break, bell, aura, halo), 40-52 lift with body, bass, sub, arp, kalimba, kit, vibes tune B/A
// reprise and bell, 52-56 pad, body, arp, bell, aura and halo outro.
import { chord, curve, note, perlin, rand, saw, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) =>
  p.roomsize(3.0).roomlp(4900).roomdim(1800).roompredelay(0.02);
const comp = { threshold: -18, ratio: 2.9, attack: 0.011, release: 0.14, makeup: 3.5 };
const master = { gain: 2.8, ceiling: -2.5, compressor: comp };

// Seven bars, one chord a bar: a C-dorian circle that turns every seven bars.
const changes = "<Cm9 F9 Ebmaj9 Dm7 Gm7 F9 Bbmaj9>";
const open = curve([1000, 1500, 2400, 3200, 3700, 2900, 2200, 1600]).slow(14);

// Main pad: supersaw, rootless and wide.
const pad = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("supersaw").unison(7)
    .detune(0.16).spread(1).adsr(1.2, 0.9, 0.9, 1.6).gate(1.05).hpf(250)
    .lpf(open).chorus(0.3).gain(0.125),
).room(.46).pan(.5);

// Body: warmPad close voicing, a soft harmonic bed under the lead.
const body = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(1, 0.9, 0.88, 1.6).gate(1.05).hpf(180).lpf(2250).gain(0.095),
).room(.38).pan(.45).during("8-32 40-56");

// Bass: a mobile written line over the seven chords, walking root, fifth and colour tones.
const bass = feel(
  note(`<[c2 ~ c2 g2 ~ c2 bb2 c3] [f2 ~ f2 c3 ~ f2 eb3 f3] [eb2 ~ eb2 bb2 ~ eb2 d3 f3]
  [d2 ~ d2 a2 ~ d2 c3 f3] [g2 ~ g2 d3 ~ g2 f3 bb2] [f2 ~ f2 c3 ~ f2 eb3 g3]
  [bb2 ~ bb2 f3 ~ bb2 c3 d3]>`)
    .sound("bass").gate(0.62).adsr(0.006, 0.14, 0.44, 0.07)
    .hpf(38).lpf(open).lpenv(1.4).velocity("1 .8 .9 .84 .92").gain(0.39),
  0.005, 0.08, 0.97).duck(0.44, 0.14).during("8-32 40-52");

const sub = feel(
  chord(changes).rootNotes(1).struct("x@4").sound("sub")
    .adsr(0.12, 0.5, 0.9, 0.7).gate(1).lpf(130).velocity("1").gain(0.12),
  0.01, 0.1, 1.13).duck(0.2, 0.3).during("8-32 40-52");

// Main ostinato: a plucked arpeggio with a lopsided sixteenth rhythm.
const arp = hall(feel(
  chord(changes).voicing("close").anchor("g5")
    .struct("[x ~ x x ~ x ~ x x ~ x x ~ x ~ x]")
    .arp("0 2 1 3 2 0 3 1 2 3 1 0 2 3 1 2")
    .sound("pluck").gate(0.55).release(0.2).hpf(380)
    .lpf(perlin.seed(5).range(5200, 8200))
    .velocity("1 .58 .82 .64 .92 .58 .78 .64 .9 .58 .8 .62 .88 .58 .78")
    .gain(0.28),
  0.009, 0.13, 1.31)).delay(0.24).delaysync(3 / 8).delayfeedback(0.32)
  .room(.34).pan(.46).during("0-32 40-56");

// Kalimba counter: an offbeat eighth-note shadow that appears once the groove is set.
const kalimba = hall(feel(
  chord(changes).voicing("close").anchor("g5").struct("[x ~ x ~ x x ~ x]")
    .arp("3 1 2 0 2 1 3").sound("kalimba").gate(0.6).release(0.22)
    .hpf(460).lpf(7400).velocity(".85 1 .82 .9 .8 .88 .78").gain(0.2),
  0.01, 0.14, 1.73)).delay(0.26).delaysync(3 / 8).delayfeedback(0.28)
  .room(.36).pan(.62).during("8-32 40-52");

// Vibraphone lead: 16 bars (tune A, tune B), the long-short-short motif with Eb/Ab colour.
const vibes = hall(feel(
  note(`<[eb5@4 g5 bb5 ~ ~] [d5@4 f5 a5 ~ ~] [g5@4 bb5 d6 ~ ~] [c6@4 a5 g5 ~ ~]
  [bb5@4 d6 ab5 ~ ~] [c6@4 eb6 g5 ~ ~] [f5@4 a5 c6 ~ ~] [bb5@4 g5 eb5 ~ ~]
  [a5@4 f5 d5 ~ ~] [bb5@4 g5 d5 ~ ~] [c6@4 a5 f5 ~ ~] [d6@4 bb5 ab5 ~ ~]
  [c6@4 eb6 d6 ~ ~] [a5@4 c6 f5 ~ ~] [g5@4 bb5 eb6 ~ ~] [d6@4 a5 f5 ~ ~]>`)
    .during("16-32 40-52").sound("vibraphone").gate(0.9).release(0.52)
    .hpf(320).lpf(8400).velocity("1 .82 .94 .86 .98 .82 .94 .86").gain(0.28),
  0.011, 0.15, 1.99)).delay(0.2).delaysync(3 / 8).delayfeedback(0.26)
  .room(.4).pan(.44);

// Break tune: sparse long-short-short fragments floating through the 32-40 dropout.
const vibesBreak = hall(feel(
  note(`<[c6@4 eb6 d6 ~ ~] [~ ~ bb5 g5 ~ ~ ~ ~] [eb6@4 d6 c6 ~ ~] [~ ~ g5 bb5 ~ ~ ~ ~]
  [f6@4 eb6 d6 ~ ~] [~ ~ c6 g5 ~ ~ ~ ~] [bb5@4 c6 d6 ~ ~] [eb6@4 g5 ~ ~ ~]>`)
    .during("32-40").sound("vibraphone").gate(0.88).release(0.55)
    .hpf(320).lpf(8200).velocity("1 .82 .94 .86").gain(0.26),
  0.012, 0.16, 2.19)).delay(0.22).delaysync(3 / 8).delayfeedback(0.3)
  .room(.42).pan(.5);

// Bell: a bright C-dorian marker arriving with the dropout and staying through the lift.
const bell = hall(feel(
  note(`<[~ ~ c6 ~ g5 ~ ~ ~] [~ ~ eb6 ~ bb5 ~ ~ ~] [~ ~ g6 ~ d6 ~ ~ ~]
  [~ ~ c6 ~ ab5 ~ ~ ~] [~ ~ f6 ~ c6 ~ ~ ~] [~ ~ bb5 ~ f5 ~ ~ ~]
  [~ ~ d6 ~ a5 ~ ~ ~]>`)
    .during("28-56").sound("bell").gate(0.3).release(1.4)
    .hpf(1300).lpf(12800).velocity(".55 .7").gain(0.13),
  0.02, 0.24, 2.53)).delay(0.3).delaysync(3 / 4).delayfeedback(0.4)
  .room(.48).pan(.68);

// Light kit: a soft syncopated kick, rim off the beat, brushed shaker and a bright hh tick.
const kick = feel(
  stack(
    sound("<[kickSoft ~ ~ ~ ~ kickSoft ~ ~] [kickSoft ~ ~ ~ ~ kickSoft ~ kickSoft]>")
      .lpf(1850).velocity("1 .8 .72").gain(0.27).during("8-32"),
    sound("<[kickSoft ~ ~ ~ ~ kickSoft ~ ~] [kickSoft ~ ~ ~ ~ kickSoft ~ kickSoft]>")
      .lpf(2000).velocity("1 .82 .74").gain(0.3).during("40-52"),
  ),
  0.007, 0.09, 1.21);

const rim = feel(
  sound("<[~ rim ~ ~ ~ rim ~ rim] [~ rim ~ ~ rim ~ ~ rim]>")
    .velocity(".75 .58 .68 .62").hpf(460).lpf(7200).gain(0.21),
  0.011, 0.18, 1.47).room(.24).pan(.42).during("8-32 40-52");

const shaker = feel(
  stack(
    sound("[shaker ~ shaker ~ shaker ~ shaker ~ shaker ~ shaker ~ shaker ~ shaker ~]")
      .velocity(".48 .64 .5 .66 .48 .64 .5 .68").hpf(2600).lpf(13500).gain(0.28),
    sound("[hh:2 ~ hh:4 ~]*4").velocity(".24 .38").hpf(6300).lpf(15200).gain(0.29),
  ),
  0.013, 0.24, 1.61).pan(rand.seed(2.61).range(.56, .7)).room(.2).during("8-32 40-52");

// Transition: a soft filtered crash marking the break start and the lift (no riser).
const crash = hall(feel(
  sound("crash").velocity(".45").hpf(1600).lpf(8200).gain(0.09),
  0.02, 0.2, 2.77)).room(.44).pan(.56).during("32-33 40-41");

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(5).range(1200, 2300)).chorus(0.28)
  .gain(0.05).room(.5).pan(.56);

const halo = chord(changes).voicing("rootless").anchor("c6")
  .struct("<[~ x ~ ~ x ~ ~ ~] [~ ~ x ~ ~ x ~ ~]>").arp("0 2 1 3")
  .sound("sine").fm(1.7).fmh(3.01).fmattack(0.002).fmdecay(0.42).fmsustain(0.12)
  .adsr(0.009, 0.85, 0.06, 1.7).hpf(1700).lpf(perlin.seed(8).range(8000, 11000))
  .velocity(".62 .84 .7 .9").gain(0.06)
  .delay(0.3).delaysync(3 / 4).delayfeedback(0.36).room(.54).pan(.64);

const synth = chord(changes).voicing("rootless").anchor("e5")
  .struct("<[x ~ x ~ x x ~ x] [x x ~ x ~ x ~ x]>").arp("0 1 2 3 2 1 2 0 1 2 3 2 1 0 1 2")
  .sound("sine").fm(1.45).fmh(2.01).fmattack(0.002).fmdecay(0.32).fmsustain(0.14)
  .adsr(0.007, 0.55, 0.18, 0.85).hpf(420)
  .lpf(perlin.seed(115).range(5200, 8200))
  .gate(0.86).release(0.24).velocity("1 .78 .9 .82 .94 .8 .88 .9").gain(0.125)
  .delay(0.24).delaysync(3 / 8).delayfeedback(0.32).room(0.4).pan(0.6)
  .during("8-52");

const arpSynth = chord(changes).voicing("close").anchor("c5")
  .struct("[x ~ x x ~ x ~ x x ~ x x ~ x ~ x]").arp("1 2 3 2 1 0 2 1 0 2 3 2 1 2 3 1")
  .sound("pulse").pw(0.32).pwsweep(0.1).adsr(0.004, 0.12, 0.32, 0.08)
  .ftype("ladder").hpf(520).lpf(perlin.seed(116).range(2600, 5600))
  .lpenv(1.3).lpdecay(0.1).gate(0.55).release(0.12)
  .velocity("1 .54 .78 .6 .88 .56 .76 .62 .9 .55 .8 .6 .86 .56 .78 .6")
  .gain(0.1).duck(0.3, 0.1).delay(0.2).delaysync(3 / 16).delayfeedback(0.26)
  .room(0.28).pan(0.42).during("16-52");

export default song(
  { title: "Lamplight Index", bpm: 104, bars: 56, seed: 79, each: hall, master },
  {
    synth,
    arpSynth,
    aura,
    halo,
    pad,
    bell,
    arp,
    0.25: { body, sub, kalimba, shaker },
    0.35: { bass, kick, rim },
    0.5: { vibes, vibesBreak, crash },
  },
);
