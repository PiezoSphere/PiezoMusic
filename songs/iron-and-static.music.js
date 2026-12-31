// Iron and Static — workout, D minor, 140 bpm, 78 bars (134 s).
//
// Weights, not running: the fastest thing in the catalog, a kick like a dropped plate, a
// snare with a distortion stage, one minor chord held for two bars at a time, and a bass
// that only ever plays the root. A single square lead arrives at the end and is not pretty.
// Sections: 0-12 intro (kick, hats, grit), 12-30 the bass and the chord, 30-48 the lead,
// 48-56 break, 56-74 the last push, 74-78 out.
import { chord, curve, note, perlin, rand, saw, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(1.5).roomlp(6200).roomdim(2800).roompredelay(0.01);
const comp = { threshold: -15, ratio: 3.6, attack: 0.007, release: 0.11, makeup: 3.9 };
const master = { gain: 2.85, ceiling: -2.6, compressor: comp };

const changes = "<Dm9!2 Bb!2 F!2 C!2>";
const open = curve([900, 1600, 2800, 3800, 3200, 2200, 3400, 4200]).slow(11);

const kick = feel(
  stack(
    sound("kickSynth*4").velocity("1 .94 1 .96").lpf(5000).drive(0.25).gain(0.76),
    sound("kick808*4").velocity(".42 .38 .42 .4").lpf(2800).gain(0.2),
  ),
  0.004, 0.05, 1.21);

const snare = feel(
  stack(
    sound("~ snareSynth ~ snareSynth").velocity("~ .95 ~ 1").hpf(300).lpf(9800).gain(0.48),
    sound("~ snareElectronic ~ snareElectronic").velocity("~ .5 ~ .55").hpf(700).lpf(9200).gain(0.2),
  ),
  0.005, 0.07, 1.47).pan(.52).room(.16);

const hats = feel(
  stack(
    sound("[hatSynth*8]*1").velocity(".5 .85 .55 .9 .6 .88 .55 .92").hpf(3400).lpf(15700).gain(0.34),
    sound("[hh:4 ~ hh:2 ~]*4").velocity(".3 .46").hpf(6900).lpf(15800).gain(0.32),
  ),
  0.005, 0.09, 1.61).pan(rand.seed(2.61).range(.56, .7)).room(.1);

const bass = feel(
  chord(changes).rootNotes(2).struct("[x x x x x x x x x x x x x x x x]")
    .sound("bass").gate(.42).adsr(0.003, 0.08, 0.25, 0.03)
    .hpf(40).lpf(open).lpenv(2.2).velocity("1 .84 .94 .88 .96 .84 .92 .9").gain(0.44),
  0.004, 0.05, 0.97).duck(0.8, 0.1).during("12-78");

// One chord, held for two bars, distorted at the edge.
const stab = hall(feel(
  chord(changes).voicing("close").anchor("c5").struct("<x@7 ~> <x@7 ~>")
    .sound("sawtooth").unison(5).detune(0.1).spread(.7)
    .adsr(0.006, 0.5, 0.4, 0.35).gate(.9).hpf(360).lpf(open).drive(0.3)
    .velocity("1 .95").gain(0.2),
  0.005, 0.08, 1.31)).duck(0.55, 0.12).room(.22).pan(.44).during("16-78");

// The lead: a square wave, four notes, no vibrato, and it does not resolve.
const lead = hall(feel(
  note(`<[d5 f5 a5 f5 d5 a4 d5 f5] [d5 g5 bb5 g5 d5 bb4 d5 g5]>`).during("30-48 56-76")
    .sound("lead").gate(.55).release(.08).hpf(450).lpf(9200).drive(0.2).vib(5.2, 0.08).chorus(0.14)
    .velocity("1 .86 .94 .88 .98 .86 .94 .88").gain(0.24),
  0.004, 0.07, 1.73)).delay(.16).delaysync(3 / 8).delayfeedback(.2).room(.24).pan(.58);

// Grit: a distorted pulse figure where static used to be, always musical.
const grit = feel(
  chord(changes).rootNotes(2)
    .struct("<[~ x ~ ~ x ~ ~ x] [x ~ x ~ ~ x ~ ~]>")
    .sound("pulse").pw(0.18).pwsweep(0.12).gate(0.42)
    .adsr(0.004, 0.08, 0.25, 0.05).hpf(1700)
    .lpf(perlin.seed(7).range(2600, 5600)).drive(0.35)
    .velocity(".5 .72 .62 .8").gain(0.055),
  0.03, 0.12, 2.87).pan(sine.slow(6).range(.34, .66));

const breakPad = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("supersaw").unison(7)
    .detune(0.15).spread(1).adsr(0.9, 1, 0.9, 1.5).gate(1.05)
    .hpf(300).lpf(3200).gain(0.22),
).room(.46).pan(.5).during("48-56");

const riser = sound("<~!7 sawtooth*8>").unison(5).detune(0.2).spread(0.9).hpf(saw.exp(800, 9800)).lpf(7600).gain(0.13)
  .during("46-48 54-56").pan(.5).room(.18);
const crash = feel(
  sound("<crash!7 ~> <~ crash!7>").velocity(".72").hpf(1800).lpf(15700).gain(0.18),
  0.02, 0.2, 2.53).room(.42).pan(.6).during("30-31 56-57");

const halo = chord(changes).voicing("rootless").anchor("c6")
  .struct("<[~ x ~ ~ x ~ ~ ~] [~ ~ x ~ ~ x ~ ~]>").arp("0 2 1 3")
  .sound("sine").fm(1.7).fmh(3.01).fmattack(0.002).fmdecay(0.42).fmsustain(0.12)
  .adsr(0.009, 0.85, 0.06, 1.7).hpf(1700).lpf(perlin.seed(13).range(8000, 11000))
  .velocity(".62 .84 .7 .9").gain(0.055)
  .delay(0.3).delaysync(3 / 4).delayfeedback(0.36).room(.54).pan(.64);

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(8).range(1200, 2300)).chorus(0.28)
  .gain(0.06).room(.5).pan(.56);

const spark = chord(changes).voicing("close").anchor("c5")
  .struct("<[x ~ x x ~ x ~ x] [x ~ x x ~ x x ~]>").arp("0 2 1 3 2 1 3 2")
  .sound("pluck").gate(0.4).release(0.15).hpf(900)
  .lpf(perlin.seed(12).range(4200, 8800))
  .velocity(".7 .54 .86 .58 .78 .6").gain(0.08)
  .delay(0.18).delaysync(3 / 16).delayfeedback(0.24).room(.28).pan(.62);

const synth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[~ x x ~ x ~ x x] [~ x ~ x x ~ x ~]>").arp("1 0 2 3 2 1 3 2 0 1 2 3 1 2 0 1")
  .sound("sawtooth").unison(4).detune(0.14).spread(0.72)
  .ftype("ladder").drive(0.7).hpf(340)
  .lpf(sine.slow(8).exp(1800, 6200)).lpenv(1.8).lpdecay(0.1)
  .adsr(0.004, 0.16, 0.52, 0.1).gate(0.74).release(0.1).vib(5.2, 0.06)
  .chorus(0.14).velocity("1 .78 .9 .84 .96 .8 .88 .9").gain(0.125)
  .delay(0.18).delaysync(3 / 8).delayfeedback(0.24).room(0.24).pan(0.58)
  .during("12-76");

const stabSynth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[x@2 ~ x@2 ~ ~ x@2] [~ ~ x@2 ~ x@2 ~]>")
  .sound("supersaw").unison(5).detune(0.16).spread(0.85)
  .adsr(0.006, 0.16, 0.34, 0.12).gate(0.55).hpf(300)
  .lpf(perlin.seed(109).range(1800, 5200)).chorus(0.22)
  .velocity(".84 1 .9").gain(0.105).duck(0.35, 0.12).room(0.24).pan(0.5)
  .during("30-76");

const synthBass = chord(changes).rootNotes(2)
  .struct("[x ~ x x ~ x ~ x x ~ x ~ x x ~ x]")
  .sound("sawtooth").unison(2).detune(0.08).spread(0.35)
  .ftype("ladder").drive(0.55).adsr(0.004, 0.1, 0.32, 0.05)
  .gate(0.5).hpf(45).lpf(perlin.seed(110).range(420, 920))
  .lpenv(1.8).lpdecay(0.1).gain(0.145).duck(0.6, 0.12).room(0.12)
  .during("12-76");

export default song(
  { title: "Iron and Static", bpm: 140, bars: 78, seed: 179, each: hall, master },
  {
    synth,
    stabSynth,
    synthBass,
    kick,
    hats,
    grit,
    aura,
    spark,
    halo,
    0.25: { snare, bass },
    0.4: { stab, crash },
    0.55: { lead },
    0.7: { riser, breakPad },
  },
);
