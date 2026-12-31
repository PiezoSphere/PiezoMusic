// Dust on the Turntable — chill, A minor, 74 bpm, 44 bars (142.7 s).
//
// A dusty, swung boom-bap in A minor with vinyl crackle: an 11-bar minor progression
// (Am9 Dm9 Am9 Fmaj7 Am9 Dm9 Cmaj7 Fmaj7 Am9 E7sus4 E7) loops four times under a
// vibraphone lead hook with blue notes (Eb, the G natural, and a G# passing tone),
// answered by a grand-piano counter-melody, a bright pluck arpeggio and sparse glass
// accents. A syncopated soft kick, rim/snap backbeat, 16th shaker and bright hat carry
// the groove; the bass walks in swung eighths with chromatic approaches and rests.
// Bars 20-24 are a four-bar no-drums break (lead, grand, keys, pad, bass, glass, crackle);
// bars 40-44 are a drums/bass-free outro.
// Sections: 0-4 intro (keys, pad, vinyl, aura/halo), 4-12 bass + syncopated kit + glass enter,
// 12-20 vibes hook, 20-24 no-drums break, 24-32 full band with grand counter + pluck arp,
// 32-40 hook + full band + counter + arp, 40-44 outro (keys, pad, vinyl, glass, hook/grand tag).
import { chord, note, perlin, rand, saw, sine, song, sound, stack } from "walzerjs";

const loose = (p, t, v, o) =>
  p.swing(0.13, 4).nudge(rand.seed(o + 0.29).range(0, t)).accent(rand.seed(o + 0.61).range(1 - v, 1));

const room = (p) => p.roomsize(2.4).roomlp(3900).roomdim(1250).roompredelay(0.026);
const comp = { threshold: -20, ratio: 3.1, attack: 0.016, release: 0.19, makeup: 4.5 };
const master = { gain: 3.0, ceiling: -2.8, compressor: comp };

// A minor, eleven bars round: the worn-record changes.
const changes = "<Am9 Dm9 Am9 Fmaj7 Am9 Dm9 Cmaj7 Fmaj7 Am9 E7sus4 E7>";
const drumWindow = "4-20 24-40";

// Keys: two or three soft comps a bar, low and warm like a worn record.
const keys = room(loose(
  chord(changes).voicing("rootless").anchor("c5")
    .struct("<[x@2 ~ x@2 x ~ x] [~ x@2 ~ x x@2 ~]>")
    .sound("keys").velocity(".8 .9 .7 .86 .88").hpf(270).lpf(4400).gain(0.29),
  0.013, 0.18, 0.31)).room(.3).pan(.42);

// Pad: the room tone under the comp.
const pad = room(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(0.8, 0.9, 0.8, 1.5).gate(1.06).hpf(250).lpf(3000).gain(0.085),
).room(.4).pan(.52);

// Bass: swung eighth-note walk with chromatic approaches and rests; out in the outro.
const bass = loose(
  note(`<[a2 ~ ~ c3 e3 ~ g3 c#3]
    [d2 ~ ~ f2 a2 ~ c3 g#2]
    [a2 ~ ~ c3 e3 ~ g3 ~]
    [f2 ~ ~ a2 c3 ~ e3 g#2]
    [a2 ~ ~ c3 e3 ~ g3 c#3]
    [d2 ~ ~ f2 a2 ~ c3 g#2]
    [c2 ~ ~ e2 g2 ~ b2 f#2]
    [f2 ~ ~ a2 c3 ~ e3 b2]
    [a2 ~ ~ c3 e3 ~ g3 g#2]
    [e2 ~ ~ a2 b2 ~ d3 g#2]
    [e2 ~ ~ g#2 b2 ~ d3 e2]>`)
    .sound("bass").gate(0.72).adsr(0.007, 0.2, 0.5, 0.08)
    .hpf(34).lpf(perlin.seed(4).range(360, 520)).lpenv(1.3)
    .velocity("1 .82 .9 .84 .92 .86").gain(0.32),
  0.006, 0.1, 0.97).duck(.3, 0.16).during("4-40");

// Syncopated kick, rim/snap backbeat, 16th shaker and bright hat.
const kick = loose(
  sound("<[kickSoft ~ ~ ~ kickSoft ~ ~ kickSoft] [kickSoft ~ ~ kickSoft ~ ~ kickSoft kickSoft]>")
    .lpf(2200).velocity("1 .72 .8 .66").gain(0.40),
  0.008, 0.12, 1.21).during(drumWindow);

const backbeat = loose(
  stack(
    sound("<[~ rimclick ~ snap ~ rimclick ~ snap] [~ rimclick ~ snap ~ snap ~ rimclick]>")
      .velocity("~ .88 ~ .58 ~ .8 ~ .62").hpf(450).lpf(10000).gain(0.46),
    sound("<[~ ~ snap ~ snap ~ ~ snap] [~ ~ snap ~ snap ~ snap ~]>")
      .velocity("~ ~ .42 ~ .46 ~ .38 ~").hpf(800).lpf(12000).gain(0.20),
  ),
  0.013, 0.18, 1.47).pan(.44).room(.2).during(drumWindow);

const shaker = loose(
  stack(
    sound("<[~ shaker shaker ~ shaker ~ shaker shaker] [shaker shaker ~ shaker ~ shaker ~ shaker]>")
      .velocity(".5 .66 .44 .72 .5 .64 .42 .7").hpf(3200).lpf(12000).gain(0.19),
    sound("<[hh:2 ~ hh:4 ~ hh:1 ~ hh:3 ~] [hh:4 ~ hh:1 ~ hh:2 ~ hh:3 ~]>")
      .velocity(".32 .46 .34 .48 .3 .44 .36 .5").hpf(7000).lpf(14000).gain(0.22),
  ),
  0.015, 0.24, 1.61).pan(rand.seed(2.27).range(.58, .72)).room(.22)
  .during(drumWindow);

// Vibes hook: eleven bars, held, with Eb/G blue-note colour and rests.
const vibes = room(loose(
  note(`<[e5 a5 c6 ~ eb5 ~ a5 ~]
    [f5 a5 d6 ~ c6 ~ a5 ~]
    [c5 e5 a5 ~ eb5 ~ e5 ~]
    [a5 c6 e6 ~ d6 c6 a5 ~]
    [e5 g5 a5 ~ c6 ~ eb5 ~]
    [d5 f5 a5 ~ c6 ~ a5 ~]
    [g5 b5 d6 ~ c6 ~ b5 ~]
    [f5 a5 c6 ~ e6 ~ c6 ~]
    [a5 ~ c6 ~ eb5 ~ e5 ~]
    [e5 a5 b5 ~ d6 ~ b5 ~]
    [e5 g#5 b5 ~ d6 ~ b5 ~]>`).during("12-44")
    .sound("vibraphone").gate(0.9).release(.55).hpf(380).lpf(11500)
    .velocity("1 .82 .94 .78 .9").gain(0.30),
  0.016, 0.18, 2.19)).delay(.22).delaysync(3 / 8).delayfeedback(.3)
  .room(.44).pan(.6);

// Grand counter-melody: answers the vibes in the gaps, entering for the break.
const grand = room(loose(
  note(`<[e6 ~ c6 ~ ~ a5 ~ ~]
    [f6 ~ d6 ~ ~ a5 ~ ~]
    [e6 ~ c6 ~ ~ g5 ~ ~]
    [a5 ~ e6 ~ ~ c6 ~ ~]
    [c6 ~ a5 ~ ~ e5 ~ ~]
    [a5 ~ f6 ~ ~ d6 ~ ~]
    [g5 ~ e6 ~ ~ c6 ~ ~]
    [c6 ~ a5 ~ ~ f5 ~ ~]
    [e6 ~ a5 ~ ~ c6 ~ ~]
    [b5 ~ e6 ~ ~ a5 ~ ~]
    [g#5 ~ b5 ~ ~ d6 ~ ~]>`).during("20-44")
    .sound("grand").gate(.7).release(.35).hpf(600).lpf(10500)
    .velocity(".8 .95 .7 .9").gain(0.27),
  0.016, 0.2, 2.53)).delay(.28).delaysync(3 / 8).delayfeedback(.36)
  .room(.42).pan(.68);

// Soft pluck arpeggio: the chord spread over the bar in the full sections.
const arp = room(loose(
  chord(changes).voicing("rootless").anchor("c5")
    .struct("<[x ~ x x ~ x x ~] [x x ~ x ~ x x ~]>")
    .arp("0 1 2 3 2 1 0 2").sound("pluck").gate(.5).release(.2)
    .hpf(520).lpf(11000).velocity("1 .55 .72 .5 .88 .55 .68 .5").gain(0.18),
  0.012, 0.18, 1.31)).delay(.24).delaysync(3 / 8).delayfeedback(.3)
  .room(.36).pan(.38).during("24-40");

// Glass accents: sparse high notes above the core, the sheen on the record.
const glass = room(loose(
  note(`<[~ ~ a5 ~ e6 ~ c6 ~]
    [~ ~ g5 ~ d6 ~ b5 ~]
    [~ ~ a5 ~ c6 ~ e6 ~]
    [~ ~ f5 ~ c6 ~ a5 ~]>`).during("4-44")
    .sound("glass").gate(.45).release(.85).hpf(2100).lpf(13500)
    .velocity(".7 .9 .6 .8").gain(0.12),
  0.02, 0.28, 2.47)).delay(.3).delaysync(3 / 8).delayfeedback(.42)
  .room(.48).pan(.72);

// Vinyl: crackle only, the surface of the record, always there; no noise wash.
const vinyl = loose(
  sound("[crackle ~ ~ crackle ~ ~ ~ crackle]*1").hpf(800).lpf(8500).gain(0.11),
  0.03, 0.3, 2.87).pan(sine.slow(18).range(.36, .64));

// Soft crashes mark the break end and the final lift.
const crash = loose(
  sound("<~!7 crash>").velocity(".55").hpf(1700).lpf(10000).gain(0.07),
  0.02, 0.2, 2.53).room(.4).pan(.62).during("24-25 32-33");
const riser = sound("<~!7 sawtooth*8>").unison(4).detune(0.18).spread(0.9).hpf(saw.exp(700, 7000)).lpf(5600).gain(0.08)
  .during("23-24 31-32").pan(.5).room(.2);

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(6).range(1200, 2300)).chorus(0.28)
  .gain(0.06).room(.5).pan(.56);

const halo = chord(changes).voicing("rootless").anchor("c6")
  .struct("<[~ x ~ ~ x ~ ~ ~] [~ ~ x ~ ~ x ~ ~]>").arp("0 2 1 3")
  .sound("sine").fm(1.7).fmh(3.01).fmattack(0.002).fmdecay(0.42).fmsustain(0.12)
  .adsr(0.009, 0.85, 0.06, 1.7).hpf(1700).lpf(perlin.seed(9).range(8000, 11000))
  .velocity(".62 .84 .7 .9").gain(0.06)
  .delay(0.3).delaysync(3 / 4).delayfeedback(0.36).room(.54).pan(.64);

const synth = chord(changes).voicing("rootless").anchor("e5")
  .struct("<[x ~ x x ~ x ~ x] [x ~ x ~ x x ~ x]>").arp("3 2 1 0 1 2 3 2 1 0 2 1 3 2 1 0")
  .sound("sine").fm(1.45).fmh(2.01).fmattack(0.002).fmdecay(0.32).fmsustain(0.14)
  .adsr(0.007, 0.55, 0.18, 0.85).hpf(420)
  .lpf(perlin.seed(59).range(5200, 8200))
  .gate(0.86).release(0.24).velocity("1 .78 .9 .82 .94 .8 .88 .9").gain(0.125)
  .delay(0.24).delaysync(3 / 8).delayfeedback(0.32).room(0.4).pan(0.6)
  .during("12-40");

const arpSynth = chord(changes).voicing("close").anchor("c5")
  .struct("[x ~ x x ~ x ~ x x ~ x x ~ x ~ x]").arp("0 1 2 3 2 1 0 2 1 2 3 2 0 1 2 3")
  .sound("pulse").pw(0.32).pwsweep(0.1).adsr(0.004, 0.12, 0.32, 0.08)
  .ftype("ladder").hpf(520).lpf(perlin.seed(60).range(2600, 5600))
  .lpenv(1.3).lpdecay(0.1).gate(0.55).release(0.12)
  .velocity("1 .54 .78 .6 .88 .56 .76 .62 .9 .55 .8 .6 .86 .56 .78 .6")
  .gain(0.1).duck(0.3, 0.1).delay(0.2).delaysync(3 / 16).delayfeedback(0.26)
  .room(0.28).pan(0.42).during("24-40");

export default song(
  { title: "Dust on the Turntable", bpm: 74, bars: 44, seed: 71, each: room, master },
  {
    synth,
    arpSynth,
    aura,
    halo,
    keys,
    pad,
    vinyl,
    bass,
    kick,
    backbeat,
    shaker,
    0.25: { vibes },
    0.4: { grand },
    0.55: { arp, glass, crash, riser },
  },
);
