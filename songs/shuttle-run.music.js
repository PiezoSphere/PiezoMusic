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
const riser = sound("<~!7 white*8>").hpf(saw.exp(600, 9000)).gain(0.16)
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

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6400, 7400)).lpf(15000)
    .gain(perlin.seed(8).range(0.05, 0.08)),
  0.02, 0.2, 2.87).pan(sine.slow(8).range(.42, .58));

export default song(
  { title: "Shuttle Run", bpm: 132, bars: 68, seed: 163, each: hall, master },
  {
    kick,
    hats,
    air,
    0.25: { clap, bass },
    0.4: { stabs },
    0.55: { lead },
    0.7: { riser, crash, breakPad },
  },
);
