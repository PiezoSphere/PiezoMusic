// Ferry Lantern — chill, B-flat major, 84 bpm, 48 bars (137.1 s).
//
// The last crossing of the night in B-flat major: a twelve-bar progression under a warm
// pad, high shimmer and a slow sub; a plucked arpeggio rocks on the eighths, a warm bass
// answers with a half-time lilt, and a Tanzanian kalimba lead melody is shadowed by a
// harp counter-melody. Brushed rimclick, shaker and a bright hat above 6 kHz carry time
// without any boom-bap kick. Bars 30-38 are a harp-and-glass no-drums break (bass, sub
// and arp drop too); the full lift returns at 38-45 and a three-bar outro closes on pad,
// harp, glass and water.
// Sections: 0-6 pad/shimmer/sub/water intro (pluck arp at 4, glass accents), 6-14 brushed
// rim/shaker + warm bass + pluck, 14-22 kalimba lead, 22-30 full band with harp counter +
// glass, 30-38 harp+glass no-drums break, 38-45 final lift (lead + harp + arp + bass +
// rim/shaker), 45-48 outro (pad, harp, glass, water; no bass/drums).
import { chord, note, perlin, rand, saw, sine, song, sound, stack } from "walzerjs";

const drift = (p, t, v, o) =>
  p.swing(0.07, 4).nudge(rand.seed(o + 0.13).range(0, t)).accent(rand.seed(o + 0.59).range(1 - v, 1));

const hall = (p) => p.roomsize(3.1).roomlp(4100).roomdim(1300).roompredelay(0.03);
const comp = { threshold: -20, ratio: 2.8, attack: 0.018, release: 0.2, makeup: 3.5 };
const master = { gain: 3.0, ceiling: -2.4, compressor: comp };

// B flat major, one chord a bar, twelve bars round: the crossing's changes.
const changes = "<Bbmaj9 Gm9 Ebmaj9 F7sus4 Dm9 Gm9 Cm9 F7 Bbmaj9 Ebmaj9 Cm9 F7>";
const brushWindow = "6-30 38-45";

// Pad: the hull. Long, warm, and it keeps the sparse bars from reading as gaps.
const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(1.1, 1, 0.85, 2).gate(1.06).hpf(170).lpf(2300).gain(0.14),
).room(.46).pan(.48);

// Shimmer: a quiet high pad voicing, filtered slow, the light on the water.
const shimmer = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("warmPad")
    .adsr(1.3, 1, 0.85, 2.2).gate(1.06).hpf(300).lpf(sine.slow(40).exp(1500, 3600))
    .gain(0.09),
).room(.5).pan(.62).during("0-30 38-45");

// Pluck: syncopated notes a bar, rocking through the chord, climbing and falling.
const pluck = hall(drift(
  chord(changes).voicing("close").anchor("c5")
    .struct("<[x ~ x ~ x x ~ x] [x x ~ x ~ x ~ x]>")
    .arp("0 2 1 2 3 2 1 2").sound("pluck").gate(0.55).release(.25).hpf(400)
    .lpf(perlin.seed(3).range(3600, 6800)).velocity("1 .5 .7 .45 .85 .5 .65 .45").gain(0.25),
  0.011, 0.16, 1.31)).delay(.24).delaysync(3 / 8).delayfeedback(.32)
  .room(.34).pan(.44).during("4-30 38-45");

// Sub: the engine, one note a bar, felt rather than heard.
const sub = drift(
  chord(changes).rootNotes(2).struct("x@6 ~").sound("sub")
    .adsr(0.08, 0.5, 0.9, 0.7).gate(1).velocity(".9 1").gain(0.16),
  0.01, 0.1, 0.97).duck(0.2, 0.3).during("0-30 38-45");

// Warm bass: syncopated half-time root/fifth figure, one bar per chord.
const bass = drift(
  note(`<[bb2 ~ ~ f3 ~ bb2 d3 ~]
    [g2 ~ ~ d3 ~ g2 bb2 ~]
    [eb2 ~ ~ bb2 ~ eb2 g2 ~]
    [f2 ~ ~ c3 ~ f2 bb2 ~]
    [d2 ~ ~ a2 ~ d2 f2 ~]
    [g2 ~ ~ d3 ~ g2 bb2 ~]
    [c2 ~ ~ g2 ~ c2 eb2 ~]
    [f2 ~ ~ c3 ~ f2 a2 ~]
    [bb2 ~ ~ f3 ~ bb2 d3 ~]
    [eb2 ~ ~ bb2 ~ eb2 g2 ~]
    [c2 ~ ~ g2 ~ c2 eb2 ~]
    [f2 ~ ~ c3 ~ f2 a2 ~]>`)
    .sound("bass").gate(0.75).adsr(0.008, 0.16, 0.55, 0.08)
    .hpf(34).lpf(perlin.seed(4).range(360, 520)).lpenv(1.4)
    .velocity("1 .82 .9 .84").gain(0.33),
  0.008, 0.12, 0.97).duck(.32, 0.18).during("6-30 38-45");

// Brushed rim and shaker, no kick: a quiet half-time pulse plus bright hat and halo.
const rim = drift(
  stack(
    sound("<[~ rimclick ~ ~ rimclick ~ ~ ~] [~ rimclick ~ ~ rimclick ~ rimclick ~]>")
      .velocity("~ .88 ~ .8 ~ .86 ~ .76").hpf(380).lpf(7000).gain(0.48),
    sound("<[shaker ~ shaker shaker ~ shaker ~ ~] [~ shaker ~ shaker shaker ~ shaker ~]>")
      .velocity(".55 .7 .5 .8 .52 .72").hpf(2600).lpf(14000).gain(0.34),
  ),
  0.013, 0.18, 1.47).speed(rand.seed(3.07).range(0.97, 1.03)).pan(.4)
  .room(.2).during(brushWindow);

const tick = drift(
  sound("<[hh:3 ~ ~ hh:1 ~ hh:4 ~ hh:2] [~ hh:2 ~ hh:3 hh:1 ~ hh:4 ~]>")
    .velocity(".34 .46 .32 .44 .3 .42 .36 .48").hpf(6500).lpf(15500).gain(0.44),
  0.02, 0.3, 1.83).pan(rand.seed(2.43).range(.64, .78)).room(.24)
  .during(brushWindow);

// Kalimba: a twelve-bar lead melody with passing tones, arriving at bar 16.
const tune = hall(drift(
  note(`<[d5 f5 bb5 ~ a5 f5 d5 ~]
    [d5 g5 bb5 ~ a5 g5 f5 ~]
    [eb5 g5 bb5 ~ d6 bb5 g5 ~]
    [f5 bb5 c6 ~ bb5 f5 ~ ~]
    [d5 f5 a5 ~ c6 a5 f5 ~]
    [g5 bb5 d6 ~ c6 bb5 g5 ~]
    [d5 eb5 g5 ~ bb5 g5 eb5 ~]
    [f5 a5 c6 ~ d6 c6 a5 ~]
    [bb5 ~ d6 ~ a5 ~ d6 ~]
    [g5 bb5 d6 ~ c6 d6 bb5 ~]
    [eb5 g5 c6 ~ d6 c6 g5 ~]
    [f5 a5 c6 ~ d6 c6 a5 f5]>`).during("14-30 38-45")
    .sound("kalimba_tanzania").gate(0.82).release(.4).hpf(420).lpf(8400)
    .velocity("1 .8 .92 .72 .88").gain(0.37),
  0.014, 0.16, 2.19)).delay(.22).delaysync(3 / 8).delayfeedback(.34)
  .room(.42).pan(.58);

// Harp counter-melody: high answers from the far side, entering at bar 24.
const harpPart = hall(drift(
  note(`<[~ ~ f6 ~ d6 ~ bb5 ~]
    [~ ~ d6 ~ bb5 ~ g5 ~]
    [~ ~ bb5 ~ g5 ~ eb6 ~]
    [~ ~ c6 ~ a5 ~ f5 ~]
    [~ ~ a5 ~ f6 ~ d6 ~]
    [~ ~ bb5 ~ d6 ~ g5 ~]
    [~ ~ g6 ~ eb6 ~ c6 ~]
    [~ ~ a5 ~ c6 ~ f5 ~]
    [~ ~ f6 ~ d6 ~ bb5 ~]
    [~ ~ g5 ~ bb5 ~ eb6 ~]
    [~ ~ c6 ~ g5 ~ eb5 ~]
    [~ ~ a5 ~ f6 ~ c6 ~]>`).during("22-48")
    .sound("harp").gate(.8).release(.5).hpf(420).lpf(9500)
    .velocity(".8 .95 .7 .86").gain(0.26),
  0.016, 0.2, 2.53)).delay(.28).delaysync(3 / 8).delayfeedback(.36)
  .room(.44).pan(.68);

// Glass accents: sparse notes in the intro, second half, break and outro.
const sparkle = hall(drift(
  note(`<[~ ~ f6 ~ d6 ~ ~ bb5] [~ ~ g5 ~ bb5 ~ ~ eb6]
    [~ ~ c6 ~ eb6 ~ ~ g5] [~ ~ f6 ~ d6 ~ ~ a5]>`).during("0-6 22-48")
    .sound("glass").gate(.4).release(.9).hpf(1600).lpf(13000)
    .velocity(".6 .75 .55 .7").gain(0.19),
  0.02, 0.28, 2.53)).delay(.3).delaysync(3 / 4).delayfeedback(.42)
  .room(.5).pan(.72);

// Water: a little crackle and no noise wash; the glow is the chime halo.
const water = drift(
  sound("[~ ~ crackle ~ ~ crackle ~ ~]*1").hpf(900).lpf(7000).gain(0.1),
  0.03, 0.3, 2.87).pan(sine.slow(22).range(.34, .66));

// A quiet riser into the lift and soft crashes on the full sections.
const riser = sound("<~!7 sawtooth*8>").unison(4).detune(0.18).spread(0.9).hpf(saw.exp(700, 9000)).lpf(6500).gain(0.1)
  .during("29-30 37-38").pan(.5).room(.2);
const crash = drift(
  sound("<~!7 crash>").velocity(".55").hpf(1700).lpf(15600).gain(0.13),
  0.02, 0.2, 2.53).room(.4).pan(.62).during("22-23 38-39");

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(7).range(1200, 2300)).chorus(0.28)
  .gain(0.06).room(.5).pan(.56);

const halo = chord(changes).voicing("rootless").anchor("c6")
  .struct("<[~ x ~ ~ x ~ ~ ~] [~ ~ x ~ ~ x ~ ~]>").arp("0 2 1 3")
  .sound("sine").fm(1.7).fmh(3.01).fmattack(0.002).fmdecay(0.42).fmsustain(0.12)
  .adsr(0.009, 0.85, 0.06, 1.7).hpf(1700).lpf(perlin.seed(10).range(8000, 11000))
  .velocity(".62 .84 .7 .9").gain(0.065)
  .delay(0.3).delaysync(3 / 4).delayfeedback(0.36).room(.54).pan(.64);

const synth = chord(changes).voicing("rootless").anchor("e5")
  .struct("<[~ x x ~ x ~ x x] [~ x ~ x x ~ x ~]>").arp("0 1 2 3 2 1 2 0 1 2 3 2 1 0 1 2")
  .sound("sine").fm(1.45).fmh(2.01).fmattack(0.002).fmdecay(0.32).fmsustain(0.14)
  .adsr(0.007, 0.55, 0.18, 0.85).hpf(420)
  .lpf(perlin.seed(73).range(5200, 8200))
  .gate(0.86).release(0.24).velocity("1 .78 .9 .82 .94 .8 .88 .9").gain(0.125)
  .delay(0.24).delaysync(3 / 8).delayfeedback(0.32).room(0.4).pan(0.6)
  .during("14-45");

const arpSynth = chord(changes).voicing("close").anchor("c5")
  .struct("[x ~ x x ~ x ~ x x ~ x x ~ x ~ x]").arp("1 2 3 2 1 0 2 1 0 2 3 2 1 2 3 1")
  .sound("pulse").pw(0.32).pwsweep(0.1).adsr(0.004, 0.12, 0.32, 0.08)
  .ftype("ladder").hpf(520).lpf(perlin.seed(74).range(2600, 5600))
  .lpenv(1.3).lpdecay(0.1).gate(0.55).release(0.12)
  .velocity("1 .54 .78 .6 .88 .56 .76 .62 .9 .55 .8 .6 .86 .56 .78 .6")
  .gain(0.1).duck(0.3, 0.1).delay(0.2).delaysync(3 / 16).delayfeedback(0.26)
  .room(0.28).pan(0.42).during("22-45");

export default song(
  { title: "Ferry Lantern", bpm: 84, bars: 48, seed: 63, each: hall, master },
  {
    synth,
    arpSynth,
    aura,
    halo,
    pad,
    sub,
    water,
    bass,
    rim,
    pluck,
    tick,
    0.25: { shimmer, tune },
    0.4: { harpPart, sparkle },
    0.55: { riser, crash },
  },
);
