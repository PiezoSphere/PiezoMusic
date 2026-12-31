// Cold Start Sprint — workout, A minor, 136 bpm, 74 bars (131 s).
//
// The first minute of a run, when everything hurts and then stops hurting: a hard synth kick,
// a snare on two and four, a bass that pumps against it, and a supersaw chord that opens
// across the whole piece with a filter. Two drops, a break, one more drop.
// Sections: 0-12 intro (kick, hats, riser), 12-28 bass and chords, 28-44 drop with the lead,
// 44-52 break, 52-70 the last drop, 70-74 out.
import { chord, curve, note, perlin, rand, saw, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(1.7).roomlp(5800).roomdim(2500).roompredelay(0.013);
const comp = { threshold: -16, ratio: 3.4, attack: 0.008, release: 0.12, makeup: 3.8 };
const master = { gain: 2.9, ceiling: -2.6, compressor: comp };

const changes = "<Am9 F C G>";
const open = curve([800, 1400, 2600, 3600, 3000, 2000, 3200, 4000]).slow(10);

const kick = feel(
  stack(
    sound("kickSynth*4").velocity("1 .92 1 .95").lpf(4600).gain(0.74),
    sound("~ ~ kick ~").velocity("~ ~ .5 ~").lpf(2400).gain(0.2),
  ),
  0.004, 0.06, 1.21);

const snare = feel(
  stack(
    sound("~ snareSynth ~ snareSynth").velocity("~ .9 ~ .95").hpf(320).lpf(9400).gain(0.44),
    sound("~ clap ~ clap").velocity("~ .7 ~ .75").hpf(520).lpf(8800).gain(0.3),
  ),
  0.005, 0.08, 1.47).pan(.52).room(.18);

const hats = feel(
  stack(
    sound("[hatSynth*4 hatSynth*4]*2").velocity(".5 .82 .55 .88 .6").hpf(3300).lpf(15600).gain(0.34),
    sound("[hh:1 ~ hh:4 ~]*4").velocity(".3 .46").hpf(6800).lpf(15800).gain(0.34),
  ),
  0.006, 0.1, 1.61).pan(rand.seed(2.27).range(.56, .7)).room(.12);

const bass = feel(
  chord(changes).rootNotes(2).struct("[x x ~ x x ~ x x x ~ x x ~ x x ~]")
    .sound("bass").gate(.5).adsr(0.004, 0.1, 0.3, 0.04)
    .hpf(38).lpf(open).lpenv(1.9).velocity("1 .8 .9 .85").gain(0.44),
  0.004, 0.06, 0.97).duck(0.78, 0.11).during("12-74");

const chords = hall(feel(
  chord(changes).voicing("rootless").anchor("c5").struct("<x@3 ~ x@3 ~> <x@4 ~@4>")
    .sound("supersaw").unison(7).detune(0.14).spread(1)
    .adsr(0.02, 0.3, 0.5, 0.2).gate(.85).hpf(340).lpf(open)
    .velocity("1 .9").gain(0.2),
  0.005, 0.08, 1.31)).duck(0.6, 0.12).room(.24).pan(.44).during("16-74");

// The lead: two bars of A minor pentatonic, then the answer a fourth down.
const lead = hall(feel(
  note(`<[a5 c6 e6 c6 a5 e5 a5 c6] [g5 e5 c5 e5 g5 c5 e5 g5]>`).during("28-44 52-72")
    .sound("lead").gate(.7).release(.1).hpf(420).lpf(9400)
    .velocity("1 .82 .94 .86 .98 .82 .94 .86").gain(0.24),
  0.005, 0.08, 1.73)).delay(.2).delaysync(3 / 8).delayfeedback(.24).room(.26).pan(.58);

// Break: pad and arp only, eight bars, with a rising noise sweep into the last drop.
const breakPad = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("supersaw").unison(7)
    .detune(0.16).spread(1).adsr(0.8, 0.9, 0.9, 1.4).gate(1.05)
    .hpf(280).lpf(3400).gain(0.22),
).room(.44).pan(.5).during("44-52");
const breakArp = hall(feel(
  chord(changes).voicing("close").anchor("c5").struct("[x ~ x x ~ x x ~]")
    .arp("0 1 2 3 2 1").sound("pluck").gate(.5).release(.2)
    .hpf(600).lpf(7600).velocity(".9 1 .85").gain(0.2),
  0.006, 0.1, 2.19)).delay(.22).delaysync(3 / 8).delayfeedback(.3).room(.36)
  .pan(.6).during("44-52");

const riser = sound("<~!9 sawtooth*8>").unison(5).detune(0.2).spread(0.9)
  .hpf(saw.exp(700, 9500)).lpf(7200).gain(0.11)
  .during("42-44 50-52").pan(.5).room(.24);

const crash = feel(
  sound("<crash!7 ~> <~ crash:1!7>").velocity(".7").hpf(1700).lpf(15600).gain(0.17),
  0.02, 0.2, 2.53).room(.4).pan(.62).during("28-29 52-53");

const halo = chord(changes).voicing("rootless").anchor("c6")
  .struct("<[~ x ~ ~ x ~ ~ ~] [~ ~ x ~ ~ x ~ ~]>").arp("0 2 1 3")
  .sound("sine").fm(1.7).fmh(3.01).fmattack(0.002).fmdecay(0.42).fmsustain(0.12)
  .adsr(0.009, 0.85, 0.06, 1.7).hpf(1700).lpf(perlin.seed(8).range(8000, 11000))
  .velocity(".62 .84 .7 .9").gain(0.055)
  .delay(0.3).delaysync(3 / 4).delayfeedback(0.36).room(.54).pan(.64);

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(5).range(1200, 2300)).chorus(0.28)
  .gain(0.06).room(.5).pan(.56);

const spark = chord(changes).voicing("close").anchor("c5")
  .struct("<[x ~ x x ~ x ~ x] [x ~ x x ~ x x ~]>").arp("0 2 1 3 2 1 3 2")
  .sound("pluck").gate(0.4).release(0.15).hpf(900)
  .lpf(perlin.seed(9).range(4200, 8800))
  .velocity(".7 .54 .86 .58 .78 .6").gain(0.075)
  .delay(0.18).delaysync(3 / 16).delayfeedback(0.24).room(.28).pan(.62);

const synth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[~ x x ~ x ~ x x] [~ x ~ x x ~ x ~]>").arp("1 2 3 2 0 1 2 3 2 1 0 2 1 2 3 2")
  .sound("sawtooth").unison(4).detune(0.14).spread(0.72)
  .ftype("ladder").drive(0.7).hpf(340)
  .lpf(sine.slow(8).exp(1800, 6200)).lpenv(1.8).lpdecay(0.1)
  .adsr(0.004, 0.16, 0.52, 0.1).gate(0.74).release(0.1).vib(5.2, 0.06)
  .chorus(0.14).velocity("1 .78 .9 .84 .96 .8 .88 .9").gain(0.125)
  .delay(0.18).delaysync(3 / 8).delayfeedback(0.24).room(0.24).pan(0.58)
  .during("16-72");

const stabSynth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[x@2 ~ x@2 ~ ~ x@2] [~ ~ x@2 ~ x@2 ~]>")
  .sound("supersaw").unison(5).detune(0.16).spread(0.85)
  .adsr(0.006, 0.16, 0.34, 0.12).gate(0.55).hpf(300)
  .lpf(perlin.seed(39).range(1800, 5200)).chorus(0.22)
  .velocity(".84 1 .9").gain(0.105).duck(0.35, 0.12).room(0.24).pan(0.5)
  .during("28-44 52-72");

const synthBass = chord(changes).rootNotes(2)
  .struct("[x ~ x x ~ x ~ x x ~ x ~ x x ~ x]")
  .sound("sawtooth").unison(2).detune(0.08).spread(0.35)
  .ftype("ladder").drive(0.55).adsr(0.004, 0.1, 0.32, 0.05)
  .gate(0.5).hpf(45).lpf(perlin.seed(40).range(420, 920))
  .lpenv(1.8).lpdecay(0.1).gain(0.145).duck(0.6, 0.12).room(0.12)
  .during("16-72");

export default song(
  { title: "Cold Start Sprint", bpm: 136, bars: 74, seed: 173, each: hall, master },
  {
    synth,
    stabSynth,
    synthBass,
    aura,
    halo,
    spark,
    kick,
    hats,
    0.25: { snare, bass },
    0.4: { chords, crash },
    0.55: { lead },
    0.7: { riser, breakPad, breakArp },
  },
);
