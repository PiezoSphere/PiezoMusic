// Shuttle Run — workout, F minor, 132 bpm, 68 bars (124 s).
//
// Four on the floor, a sawtooth bass that pumps under the kick, minor-chord stabs, and a
// lead that only arrives at the second drop. Built as an arc: kick and hats, then the bass,
// then the stabs, then the lead, then a break with no kick at all before the last section.
// Sections: 0-8 kick and hats, 8-24 bass and stabs, 24-40 the lead, 40-48 break (no kick),
// 48-64 everything, 64-68 out on the loop.
import { chord, curve, note, perlin, rand, saw, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(1.6).roomlp(6000).roomdim(2600).roompredelay(0.012);
const comp = { threshold: -16, ratio: 3.2, attack: 0.008, release: 0.12, makeup: 3.6 };
const master = { gain: 2.9, ceiling: -2.6, compressor: comp };

// F minor, one chord a bar, and the loop is the riff.
const changes = "<Fm9 Db Ab Eb>";
const open = curve([700, 1200, 2400, 3200, 2600, 1800, 2800, 3400]).slow(8);

// Kick: four on the floor, a synth kick with a click on top.
const kick = feel(
  stack(
    sound("kickSynth*4").velocity("1 .88 1 .92").lpf(4200).gain(0.72),
    sound("~ ~ ~ kick808").velocity("~ ~ ~ .5").lpf(3000).gain(0.3),
  ),
  0.004, 0.06, 1.21);

// Clap on two and four, a synth snare behind it.
const clap = feel(
  stack(
    sound("~ clap ~ clap").velocity("~ .9 ~ .95").hpf(500).lpf(9000).gain(0.42),
    sound("~ snareSynth ~ snareSynth").velocity("~ .7 ~ .75").hpf(300).lpf(8600).gain(0.3),
  ),
  0.005, 0.08, 1.47).pan(.5).room(.16);

// Hats: sixteenths, open on the off-beat, and a bright tick above 6 kHz for the phone.
const hats = feel(
  stack(
    sound("[hatSynth*4 hatSynth*4]*2").velocity(".5 .8 .55 .85 .6").hpf(3200).lpf(15500).gain(0.34),
    sound("[hh:2 ~ hh:4 ~]*4").velocity(".3 .45").hpf(6800).lpf(15800).gain(0.34),
  ),
  0.006, 0.1, 1.61).pan(rand.seed(2.07).range(.56, .7)).room(.12);

// Bass: sixteenths under the kick, ducked hard so it pumps.
const bass = feel(
  chord(changes).rootNotes(2).struct("[x x ~ x x ~ x x x ~ x x ~ x x ~]")
    .sound("bass").gate(.55).adsr(0.004, 0.1, 0.3, 0.04)
    .hpf(38).lpf(open).lpenv(1.8).velocity("1 .8 .9 .85").gain(0.42),
  0.004, 0.06, 0.97).duck(0.75, 0.12).during("8-68");

// Stabs: a supersaw chord on the off-beats, short and wide.
const stabs = hall(feel(
  chord(changes).voicing("close").anchor("c5").struct("<~ x@2 ~ x@2 ~ x@2>")
    .sound("supersaw").unison(5).detune(0.12).spread(.8)
    .adsr(0.004, 0.12, 0.2, 0.1).gate(.5).hpf(500).lpf(7200)
    .velocity(".85 1 .9").gain(0.22),
  0.005, 0.08, 1.31)).duck(0.55, 0.1).room(.18).pan(.44).during("16-68");

// The lead: a square-wave hook, arriving at the second drop only.
const lead = hall(feel(
  note(`<[f5 ab5 c6 ab5 f5 c5 f5 ab5] [db5 f5 ab5 f5 db5 ab4 db5 f5]
  [c5 eb5 ab5 eb5 c5 ab4 c5 eb5] [eb5 g5 bb5 g5 eb5 bb4 eb5 g5]>`).during("24-40 48-66")
    .sound("lead").gate(.7).release(.1).hpf(420).lpf(8200)
    .velocity("1 .8 .9 .85 .95 .8 .9 .85").gain(0.24),
  0.005, 0.08, 1.73)).delay(.2).delaysync(3 / 8).delayfeedback(.22).room(.24).pan(.58);

// A noise riser into the drops, and a crash on the downbeat.
const riser = sound("<~!7 sawtooth*8>").unison(5).detune(0.2).spread(0.9).hpf(saw.exp(600, 9000)).lpf(7200).gain(0.12)
  .during("22-24 46-48").pan(.5).room(.2);
const crash = feel(
  sound("<crash!7 ~> <crash!7 ~>").velocity(".7").hpf(1600).lpf(15500).gain(0.18),
  0.02, 0.2, 2.19).room(.4).pan(.6).during("24-25 48-49");

// Break: a pad instead of the kick for eight bars, so the last drop lands.
const breakPad = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("supersaw").unison(7)
    .detune(0.14).spread(1).adsr(0.6, 0.8, 0.9, 1.2).gate(1.05).hpf(280)
    .lpf(3600).gain(0.2),
).room(.4).pan(.5).during("40-48");

const halo = chord(changes).voicing("rootless").anchor("c6")
  .struct("<[~ x ~ ~ x ~ ~ ~] [~ ~ x ~ ~ x ~ ~]>").arp("0 2 1 3")
  .sound("sine").fm(1.7).fmh(3.01).fmattack(0.002).fmdecay(0.42).fmsustain(0.12)
  .adsr(0.009, 0.85, 0.06, 1.7).hpf(1700).lpf(perlin.seed(10).range(8000, 11000))
  .velocity(".62 .84 .7 .9").gain(0.055)
  .delay(0.3).delaysync(3 / 4).delayfeedback(0.36).room(.54).pan(.64);

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(6).range(1200, 2300)).chorus(0.28)
  .gain(0.06).room(.5).pan(.56);

const spark = chord(changes).voicing("close").anchor("c5")
  .struct("<[x ~ x x ~ x ~ x] [x ~ x x ~ x x ~]>").arp("0 2 1 3 2 1 3 2")
  .sound("pluck").gate(0.4).release(0.15).hpf(900)
  .lpf(perlin.seed(9).range(4200, 8800))
  .velocity(".7 .54 .86 .58 .78 .6").gain(0.075)
  .delay(0.18).delaysync(3 / 16).delayfeedback(0.24).room(.28).pan(.62);

const synth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[~ x ~ x x ~ x ~] [x ~ x x ~ x ~ x]>").arp("1 0 2 3 2 1 3 2 0 1 2 3 1 2 0 1")
  .sound("sawtooth").unison(4).detune(0.14).spread(0.72)
  .ftype("ladder").drive(0.7).hpf(340)
  .lpf(sine.slow(8).exp(1800, 6200)).lpenv(1.8).lpdecay(0.1)
  .adsr(0.004, 0.16, 0.52, 0.1).gate(0.74).release(0.1).vib(5.2, 0.06)
  .chorus(0.14).velocity("1 .78 .9 .84 .96 .8 .88 .9").gain(0.125)
  .delay(0.18).delaysync(3 / 8).delayfeedback(0.24).room(0.24).pan(0.58)
  .during("8-66");

const stabSynth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[x@2 ~ x@2 ~ ~ x@2] [~ ~ x@2 ~ x@2 ~]>")
  .sound("supersaw").unison(5).detune(0.16).spread(0.85)
  .adsr(0.006, 0.16, 0.34, 0.12).gate(0.55).hpf(300)
  .lpf(perlin.seed(193).range(1800, 5200)).chorus(0.22)
  .velocity(".84 1 .9").gain(0.105).duck(0.35, 0.12).room(0.24).pan(0.5)
  .during("24-66");

const synthBass = chord(changes).rootNotes(2)
  .struct("[x ~ x x ~ x ~ x x ~ x ~ x x ~ x]")
  .sound("sawtooth").unison(2).detune(0.08).spread(0.35)
  .ftype("ladder").drive(0.55).adsr(0.004, 0.1, 0.32, 0.05)
  .gate(0.5).hpf(45).lpf(perlin.seed(194).range(420, 920))
  .lpenv(1.8).lpdecay(0.1).gain(0.145).duck(0.6, 0.12).room(0.12)
  .during("8-66");

export default song(
  { title: "Shuttle Run", bpm: 132, bars: 68, seed: 163, each: hall, master },
  {
    synth,
    stabSynth,
    synthBass,
    aura,
    halo,
    spark,
    kick,
    hats,
    0.25: { clap, bass },
    0.4: { stabs },
    0.55: { lead },
    0.7: { riser, crash, breakPad },
  },
);
