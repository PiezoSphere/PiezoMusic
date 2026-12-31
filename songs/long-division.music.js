// Long Division — focus, D dorian, 84 bpm, 44 bars (125.7 s).
//
// A laid-back half-time study in D dorian over four-bar changes (Dm9 G9 Fmaj9 Cmaj9). A
// spacious sixteenth-note harp ostinato is the spine over a brassChord pad and a quiet warmPad
// body; a warm two-note bass, soft half-time kick/rim/snap and a kalimba counter settle in
// beside it. The lead is a marimba descending-sequence motif in 2-bar phrases (each phrase is
// an answering step lower), doubled one bar later a fourth below by a harp canon. The break at
// 30 is a true textural drop: bass, sub, kick, rim, snap, shaker, harp ostinato and kalimba all
// leave, leaving brassChord, glass, a sparse vibraphone root-and-fifth figure, aura and halo before
// the full return at 36 with a six-bar marimba sequence. A chime halo and a soft filtered tom
// hit mark the lift instead of the common riser and crash.
// Sections: 0-8 brassChord pad, harp ostinato, glass, aura and halo intro (warmPad body from 4),
// 8-16 warm bass, sub, half-time kit, kalimba counter, shaker, 16-28 marimba lead A (2-bar
// descending phrases), 17-29 harp canon a fourth below (bar-28 tail over the groove),
// 30-36 textural break (brassChord, vibes break, glass, aura, halo), 36-42 full lift with marimba
// lead B and soft tom at 36, 42-44 body, harp ostinato, glass, aura and halo outro.
import { chord, curve, note, perlin, rand, saw, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.08, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) =>
  p.roomsize(3.3).roomlp(4700).roomdim(1650).roompredelay(0.03);
const comp = { threshold: -19, ratio: 2.8, attack: 0.014, release: 0.17, makeup: 3.4 };
const master = { gain: 2.88, ceiling: -2.5, compressor: comp };

// Four bars, one chord a bar: the long division's calm D-dorian cycle.
const changes = "<Dm9 G9 Fmaj9 Cmaj9>";
const open = curve([900, 1400, 2300, 3200, 3700, 2900, 2100, 1500]).slow(11);

// Main pad: brassChord, warm and sustained, opening slowly.
const pad = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("brassChord")
    .adsr(1.2, 0.9, 0.9, 1.7).gate(1.05).hpf(210).lpf(open)
    .chorus(0.22).gain(0.135),
).room(.48).pan(.5);

// Body: a quiet warmPad close voicing under the brass.
const body = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(1, 0.9, 0.88, 1.6).gate(1.05).hpf(180).lpf(2200).gain(0.07),
).room(.4).pan(.55).during("4-30 36-44");

// Warm bass: two long root notes a bar, leaving the middle of the bar open.
const bass = feel(
  chord(changes).rootNotes(2).struct("[x ~ ~ ~ ~ x ~ ~]")
    .sound("bass").gate(0.78).adsr(0.008, 0.18, 0.52, 0.08)
    .hpf(36).lpf(open).lpenv(1.35).velocity("1 .84").gain(0.38),
  0.006, 0.1, 0.97).duck(0.36, 0.16).during("8-30 36-42");

const sub = feel(
  chord(changes).rootNotes(1).struct("x@4").sound("sub")
    .adsr(0.12, 0.5, 0.9, 0.8).gate(1).lpf(125).velocity("1").gain(0.13),
  0.01, 0.1, 1.13).duck(0.16, 0.3).during("8-30 36-42");

// The spine: a spacious harp ostinato with gaps that the lead can breathe through.
const harpArp = hall(feel(
  chord(changes).voicing("close").anchor("a5")
    .struct("[x ~ x x ~ ~ x ~ x ~ x x ~ x ~ x]")
    .arp("0 1 2 3 2 0 3 1 2 1 3 2 0 3 1")
    .sound("harp").gate(0.58).release(0.32).hpf(360).lpf(9200)
    .velocity("1 .62 .84 .68 .92 .62 .8 .66 .88 .62 .82").gain(0.24),
  0.009, 0.13, 1.31)).delay(0.2).delaysync(3 / 8).delayfeedback(0.26)
  .room(.38).pan(.42).during("0-30 36-44");

// Kalimba counter: a syncopated inner line tucked to the right.
const kalimba = hall(feel(
  chord(changes).voicing("close").anchor("a5").struct("[x ~ x x ~ x ~ x]")
    .arp("1 3 2 0 2 3 1").sound("kalimba").gate(0.55).release(0.22)
    .hpf(460).lpf(7600).velocity(".82 1 .85 .9 .78").gain(0.18),
  0.01, 0.14, 2.19)).delay(0.22).delaysync(3 / 8).delayfeedback(0.25)
  .room(.36).pan(.64).during("8-30 36-42");

// Lead A notes: 12 bars of two-bar descending phrases in D dorian. Each phrase answers the
// previous one a step lower, with five attacks and a two-eighth rest in every bar.
const leadANotes = note(`<[d5@2 c5 a4 g4 a4 ~ ~] [c5@2 a4 g4 f4 g4 ~ ~]
  [a4@2 g4 f4 e4 f4 ~ ~] [g4@2 f4 e4 d4 e4 ~ ~]
  [a4@2 g4 f4 d4 e4 ~ ~] [f4@2 e4 d4 c4 d4 ~ ~]
  [g5@2 f5 e5 d5 e5 ~ ~] [e5@2 d5 c5 b4 c5 ~ ~]
  [d5@2 c5 a4 f4 g4 ~ ~] [c5@2 a4 g4 e4 f4 ~ ~]
  [a4@2 g4 f4 d4 e4 ~ ~] [g4@2 e4 d4 c4 d4 ~ ~]>`);

// Lead A (marimba): 16-28, the descending sequence in 2-bar phrases.
const leadA = hall(feel(
  leadANotes.during("16-28").sound("marimba").gate(0.92).release(0.42)
    .hpf(300).lpf(8600).velocity("1 .82 .94 .86 .98").gain(0.3),
  0.011, 0.15, 1.99)).delay(0.2).delaysync(3 / 8).delayfeedback(0.26)
  .room(.42).pan(.44);

// Lead A canon (harp): the same motif one bar later, a fourth below.
const canonA = hall(feel(
  leadANotes.during("17-29").sound("harp").add(-5).gate(0.95).release(0.45)
    .hpf(240).lpf(5800).velocity("1 .8 .92 .84 .96").gain(0.15),
  0.012, 0.16, 2.23)).delay(0.22).delaysync(3 / 8).delayfeedback(0.28)
  .room(.44).pan(.58);

// Lead B (marimba): six bars of the descending sequence for the 36-42 lift.
const leadB = hall(feel(
  note(`<[a5@2 g5 f5 e5 f5 ~ ~] [g5@2 f5 e5 d5 e5 ~ ~] [f5@2 e5 d5 c5 d5 ~ ~]
  [e5@2 d5 c5 a4 c5 ~ ~] [d5@2 c5 a4 g4 a4 ~ ~] [c5@2 a4 g4 f4 g4 ~ ~]>`)
    .during("36-42").sound("marimba").gate(0.92).release(0.42)
    .hpf(300).lpf(9000).velocity("1 .82 .94 .86 .98").gain(0.3),
  0.011, 0.15, 2.31)).delay(0.2).delaysync(3 / 8).delayfeedback(0.26)
  .room(.42).pan(.56);

// Break figure: sparse vibraphone root-and-fifth pairs floating through 30-36.
const breakVibes = hall(feel(
  note(`<[d5@4 a5@4] [g4@4 d5@4] [e5@4 b4@4] [a4@4 e5@4] [d5@4 f5@4] [g4@4 b4@4]>`)
    .during("30-36").sound("vibraphone").gate(0.9).release(0.65)
    .hpf(260).lpf(7600).velocity(".9 .8").gain(0.19),
  0.012, 0.16, 2.11)).delay(0.22).delaysync(1 / 2).delayfeedback(0.24)
  .room(.44).pan(.48);

// Glass: sparse high D-dorian sparkle, present through the break.
const glass = hall(feel(
  note(`<[~ ~ a5 ~ d6 ~ ~ ~] [~ ~ ~ f6 ~ b5 ~ ~] [~ ~ c6 ~ ~ ~ a5 ~] [~ ~ ~ e6 ~ a5 ~ ~]>`)
    .during("4-44").sound("glass").gate(0.35).release(1.35)
    .hpf(1400).lpf(12800).velocity(".55 .7").gain(0.13),
  0.02, 0.24, 2.53)).delay(0.3).delaysync(3 / 4).delayfeedback(0.4)
  .room(.48).pan(.68);

// Laid-back half-time kit: kick on one and a late pickup, rim on three, snap on two.
const kick = feel(
  stack(
    sound("<[kickSoft ~ ~ ~ ~ ~ ~ kickSoft] [kickSoft ~ ~ ~ ~ ~ kickSoft ~]>")
      .lpf(1900).velocity("1 .74").gain(0.27).during("8-30"),
    sound("<[kickSoft ~ ~ ~ ~ ~ ~ kickSoft] [kickSoft ~ ~ ~ ~ ~ kickSoft ~]>")
      .lpf(2050).velocity("1 .78").gain(0.3).during("36-42"),
  ),
  0.007, 0.1, 1.21);

const rim = feel(
  sound("<[~ ~ ~ ~ rim ~ ~ ~] [~ ~ ~ ~ rim ~ ~ ~]>")
    .velocity(".8 .62").hpf(440).lpf(7000).gain(0.23),
  0.011, 0.18, 1.47).room(.24).pan(.44).during("8-30 36-42");

const snap = feel(
  sound("<[~ ~ snap ~ ~ ~ ~ ~] [~ ~ snap ~ ~ ~ snap ~]>")
    .velocity("~ ~ .55 ~ ~ ~ .45 ~").hpf(900).lpf(8400).gain(0.14),
  0.012, 0.2, 2.07).pan(.54).room(.26).during("8-30 36-42");

const shaker = feel(
  stack(
    sound("<[shaker ~ ~ shaker ~ shaker ~ ~] [shaker ~ ~ shaker ~ shaker ~ shaker]>")
      .velocity(".44 .58 .48 .6").hpf(2600).lpf(13200).gain(0.26),
    sound("[hh:3 ~ hh:1 ~]*4").velocity(".22 .36").hpf(6400).lpf(15200).gain(0.28),
  ),
  0.013, 0.24, 1.61).pan(rand.seed(2.27).range(.56, .7)).room(.2).during("8-30 36-42");

// Transition: a soft filtered tom hit on the lift only (no riser).
const tom = feel(
  sound("tom").velocity(".4").hpf(130).lpf(3000).gain(0.12),
  0.02, 0.2, 2.77).room(.42).pan(.58).during("36-37");

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(6).range(1200, 2300)).chorus(0.28)
  .gain(0.055).room(.5).pan(.56);

const halo = chord(changes).voicing("rootless").anchor("c6")
  .struct("<[~ x ~ ~ x ~ ~ ~] [~ ~ x ~ ~ x ~ ~]>").arp("0 2 1 3")
  .sound("sine").fm(1.7).fmh(3.01).fmattack(0.002).fmdecay(0.42).fmsustain(0.12)
  .adsr(0.009, 0.85, 0.06, 1.7).hpf(1700).lpf(perlin.seed(9).range(8000, 11000))
  .velocity(".62 .84 .7 .9").gain(0.065)
  .delay(0.3).delaysync(3 / 4).delayfeedback(0.36).room(.54).pan(.64);

const synth = chord(changes).voicing("rootless").anchor("e5")
  .struct("<[x ~ x x ~ x ~ x] [x ~ x ~ x x ~ x]>").arp("0 2 3 2 1 3 2 1 0 2 1 3 2 3 1 0")
  .sound("sine").fm(1.45).fmh(2.01).fmattack(0.002).fmdecay(0.32).fmsustain(0.14)
  .adsr(0.007, 0.55, 0.18, 0.85).hpf(420)
  .lpf(perlin.seed(136).range(5200, 8200))
  .gate(0.86).release(0.24).velocity("1 .78 .9 .82 .94 .8 .88 .9").gain(0.125)
  .delay(0.24).delaysync(3 / 8).delayfeedback(0.32).room(0.4).pan(0.6)
  .during("8-42");

const arpSynth = chord(changes).voicing("close").anchor("c5")
  .struct("[x ~ x x ~ x ~ x x ~ x x ~ x ~ x]").arp("1 2 3 2 1 0 2 1 0 2 3 2 1 2 3 1")
  .sound("pulse").pw(0.32).pwsweep(0.1).adsr(0.004, 0.12, 0.32, 0.08)
  .ftype("ladder").hpf(520).lpf(perlin.seed(137).range(2600, 5600))
  .lpenv(1.3).lpdecay(0.1).gate(0.55).release(0.12)
  .velocity("1 .54 .78 .6 .88 .56 .76 .62 .9 .55 .8 .6 .86 .56 .78 .6")
  .gain(0.1).duck(0.3, 0.1).delay(0.2).delaysync(3 / 16).delayfeedback(0.26)
  .room(0.28).pan(0.42).during("16-42");

export default song(
  { title: "Long Division", bpm: 84, bars: 44, seed: 97, each: hall, master },
  {
    synth,
    arpSynth,
    aura,
    halo,
    pad,
    glass,
    harpArp,
    breakVibes,
    0.25: { body, sub, kalimba, shaker },
    0.35: { bass, kick, rim, snap },
    0.5: { leadA, canonA, leadB, tom },
  },
);
