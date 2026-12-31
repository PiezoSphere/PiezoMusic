// Graph Paper Sky — focus, B minor, 92 bpm, 48 bars (125.2 s).
//
// Architectural minimalism in B minor over a six-bar progression (Bm9 Gmaj7 Dmaj9 A6 Em9
// F#7sus4). A measured sixteenth-note marimba grid draws the piece over a synth "pad" pad
// and soft "keys" chord body, with a spare half-time rim/shaker pulse and a back-loaded bass.
// The lead is a harp tune with an architectural wide-leap contour (rising and falling 4ths and
// 5ths) laid out in sparse geometric bars with long rests: hook A 8 bars at 16, hook B 10 bars
// at 30. The break at 24 is a true no-rhythm drop: bass, kick, rim, shaker and marimba all
// stop, leaving pad, keys, a sparse glass ping and a low harp root-fifth drone before hook B
// returns with the full band. A soft gong and a chime halo replace the common riser.
// Sections: 0-8 pad, marimba grid and glass, 8-16 keys body, bass, kick, rim, shaker, 16-24
// harp hook A, 24-30 true no-rhythm break (pad, glass, low harp drone, aura/halo), 30-40 keys body,
// full groove and harp hook B with a soft gong at 30, 40-48 pad, keys, glass and marimba outro.
import { chord, curve, note, perlin, rand, saw, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) =>
  p.roomsize(2.6).roomlp(5200).roomdim(1950).roompredelay(0.018);
const comp = { threshold: -18, ratio: 2.7, attack: 0.011, release: 0.14, makeup: 3.3 };
const master = { gain: 2.9, ceiling: -2.5, compressor: comp };

// Six bars, one chord a bar: a measured B-minor arc that never quite settles.
const changes = "<Bm9 Gmaj7 Dmaj9 A6 Em9 F#7sus4>";
const open = curve([1000, 1600, 2500, 3300, 3600, 2800, 2000, 1500]).slow(12);

// Main pad: the synth "pad" preset, rootless and slowly opening.
const pad = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("pad")
    .adsr(1.2, 0.9, 0.9, 1.6).gate(1.05).hpf(240).lpf(open)
    .chorus(0.24).gain(0.15),
).room(.46).pan(.52);

// Keys body: a soft close-voiced chord bed under the pad.
const body = hall(
  chord(changes).voicing("close").anchor("c4").sound("keys")
    .adsr(1, 0.9, 0.88, 1.6).gate(1.05).hpf(180).lpf(2350).gain(0.08),
).room(.38).pan(.46).during("8-24 30-48");

// A spare, back-loaded bass: three soft notes an eighth-note grid, leaving air around them.
const bass = feel(
  chord(changes).rootNotes(2).struct("[x ~ ~ x ~ ~ x ~]")
    .sound("bass").gate(0.66).adsr(0.006, 0.14, 0.42, 0.07)
    .hpf(38).lpf(open).lpenv(1.35).velocity("1 .8 .9").gain(0.39),
  0.005, 0.08, 0.97).duck(0.42, 0.14).during("8-24 30-40");

// The grid: an architectural sixteenth-note marimba ostinato in the close voicing.
const marimba = hall(feel(
  chord(changes).voicing("close").anchor("f#5")
    .struct("[x ~ x x ~ ~ x x x ~ x ~ x x ~ x]")
    .arp("0 2 1 3 2 0 3 1 2 1 3 0 2 1 3")
    .sound("marimba").gate(0.5).release(0.2).hpf(340)
    .lpf(perlin.seed(4).range(5200, 7600))
    .velocity("1 .5 .68 .55 .85 .5 .7 .58 .9 .5 .68 .55 .84 .5 .72 .6")
    .gain(0.29),
  0.007, 0.1, 1.31)).delay(0.18).delaysync(1 / 8).delayfeedback(0.22)
  .room(.3).pan(.46).during("0-24 30-48");

// Harp hook A: eight geometric bars of wide leaps (4ths/5ths) separated by long rests.
const harpA = hall(feel(
  note(`<[f#4 ~ ~ b4 ~ ~ ~ e5 ~ ~ ~ a5 ~ ~ ~ ~] [g4 ~ ~ ~ d5 ~ ~ ~ g5 ~ ~ ~ b5 ~ ~ ~]
  [d4 ~ ~ ~ a4 ~ ~ ~ d5 ~ ~ ~ f#5 ~ ~ ~] [a4 ~ ~ ~ e5 ~ ~ ~ a5 ~ ~ ~ c#6 ~ ~ ~]
  [e5 ~ ~ a4 ~ ~ ~ d5 ~ ~ ~ g4 ~ ~ ~ ~] [f#4 ~ ~ ~ b4 ~ ~ ~ c#5 ~ ~ ~ f#5 ~ ~ ~]
  [b4 ~ ~ f#5 ~ ~ ~ b4 ~ ~ ~ e5 ~ ~ ~ ~] [g4 ~ ~ ~ d5 ~ ~ ~ g5 ~ ~ ~ ~ ~ ~ ~]>`)
    .during("16-24").sound("harp").gate(0.95).release(0.5)
    .hpf(300).lpf(9200).velocity("1 .82 .94 .86 .98 .82 .94 .86").gain(0.3),
  0.011, 0.15, 1.99)).delay(0.18).delaysync(3 / 8).delayfeedback(0.24)
  .room(.38).pan(.42);

// Harp hook B: ten bars that climb to the loop's high point and open the leaps wider.
const harpB = hall(feel(
  note(`<[b4 ~ ~ ~ f#5 ~ ~ ~ b5 ~ ~ ~ f#5 ~ ~ ~] [g4 ~ ~ ~ d5 ~ ~ ~ b5 ~ ~ ~ g5 ~ ~ ~]
  [d5 ~ ~ ~ a4 ~ ~ ~ d5 ~ ~ ~ a5 ~ ~ ~] [a4 ~ ~ e5 ~ ~ ~ a5 ~ ~ ~ c#6 ~ ~ ~ ~]
  [e5 ~ ~ b4 ~ ~ ~ g5 ~ ~ ~ d5 ~ ~ ~ ~] [f#4 ~ ~ ~ c#5 ~ ~ ~ f#5 ~ ~ ~ b5 ~ ~ ~]
  [b4 ~ ~ e5 ~ ~ ~ a5 ~ ~ ~ f#5 ~ ~ ~ ~] [g5 ~ ~ ~ d5 ~ ~ ~ g4 ~ ~ ~ b4 ~ ~ ~]
  [d4 ~ ~ f#4 ~ ~ ~ a4 ~ ~ ~ d5 ~ ~ ~ ~] [a4 ~ ~ ~ e5 ~ ~ ~ a5 ~ ~ ~ ~ ~ ~ ~]>`)
    .during("30-40").sound("harp").gate(0.95).release(0.5)
    .hpf(300).lpf(9600).velocity("1 .82 .94 .86 .98 .82 .94 .86").gain(0.31),
  0.011, 0.15, 2.31)).delay(0.18).delaysync(3 / 8).delayfeedback(0.24)
  .room(.38).pan(.56);

// Break drone: low harp root-and-fifth pairs that hold the harmony through 24-30.
const harpBreak = hall(feel(
  note(`<[b3@4 f#4@4] [g3@4 d4@4] [d4@4 a4@4] [a3@4 e4@4] [e4@4 b4@4] [f#3@4 c#4@4]>`)
    .during("24-30").sound("harp").gate(1).release(0.9)
    .hpf(180).lpf(3200).velocity(".9 .8").gain(0.18),
  0.012, 0.16, 2.11)).delay(0.2).delaysync(1 / 2).delayfeedback(0.2)
  .room(.44).pan(.46);

// Glass: one sparse high ping a bar on a shifting geometric step, present through the break.
const glass = hall(feel(
  note(`<[~ ~ ~ f#6 ~ ~ ~ ~] [~ ~ ~ ~ ~ d6 ~ ~] [~ ~ b6 ~ ~ ~ ~ ~]
  [~ ~ ~ ~ e6 ~ ~ ~] [~ ~ ~ ~ ~ ~ g6 ~] [~ ~ c#6 ~ ~ ~ ~ ~]>`)
    .during("0-48").sound("glass").gate(0.3).release(1.5)
    .hpf(1500).lpf(13000).velocity(".55 .7").gain(0.135),
  0.02, 0.24, 2.53)).delay(0.3).delaysync(3 / 4).delayfeedback(0.4)
  .room(.48).pan(.68);

// Half-time kit: kick on one and four, rim on three and the last offbeat, quiet shaker.
const kick = feel(
  stack(
    sound("<[kickSoft ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ kickSoft ~ ~ ~] [kickSoft ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ kickSoft ~ ~ ~]>")
      .lpf(1850).velocity("1 .78").gain(0.27).during("8-24"),
    sound("<[kickSoft ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ kickSoft ~ ~ ~] [kickSoft ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ kickSoft ~ ~ ~]>")
      .lpf(2000).velocity("1 .82").gain(0.3).during("30-40"),
  ),
  0.007, 0.09, 1.21);

const rim = feel(
  stack(
    sound("<[~ ~ ~ ~ ~ ~ ~ ~ rim ~ ~ ~ ~ ~ rim ~] [~ ~ ~ ~ ~ ~ ~ ~ rim ~ ~ ~ ~ rim ~ ~]>")
      .velocity(".78 .58 .68 .5").hpf(460).lpf(7400).gain(0.21),
    sound("<[~ ~ ~ ~ ~ ~ ~ ~ rimclick ~ ~ ~ ~ ~ ~ ~] [~ ~ ~ ~ ~ ~ ~ ~ rimclick ~ ~ ~ ~ ~ ~ ~]>")
      .velocity(".55").hpf(600).lpf(7200).gain(0.15),
  ),
  0.011, 0.18, 1.47).room(.24).pan(.42).during("8-24 30-40");

const shaker = feel(
  stack(
    sound("<[~ ~ ~ shaker ~ ~ ~ shaker ~ ~ ~ shaker ~ ~ ~ shaker] [~ ~ ~ shaker ~ ~ ~ shaker ~ ~ ~ shaker ~ ~ shaker ~ shaker]>")
      .velocity(".42 .58 .44 .62 .46 .6 .44 .56").hpf(2600).lpf(13500).gain(0.27),
    sound("[hh:4 ~ hh:2 ~]*4").velocity(".22 .34").hpf(6500).lpf(15200).gain(0.28),
  ),
  0.013, 0.24, 1.61).pan(rand.seed(2.07).range(.56, .7)).room(.2).during("8-24 30-40");

// Transition: a soft gong on the lift only (no riser or crash).
const swell = hall(feel(
  sound("<~!7 gong>").velocity(".4").hpf(150).lpf(4200).gain(0.1),
  0.02, 0.2, 2.77)).room(.42).pan(.58).during("29-31");

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(5).range(1200, 2300)).chorus(0.28)
  .gain(0.055).room(.5).pan(.56);

const halo = chord(changes).voicing("rootless").anchor("c6")
  .struct("<[~ x ~ ~ x ~ ~ ~] [~ ~ x ~ ~ x ~ ~]>").arp("0 2 1 3")
  .sound("sine").fm(1.7).fmh(3.01).fmattack(0.002).fmdecay(0.42).fmsustain(0.12)
  .adsr(0.009, 0.85, 0.06, 1.7).hpf(1700).lpf(perlin.seed(8).range(8000, 11000))
  .velocity(".62 .84 .7 .9").gain(0.07)
  .delay(0.3).delaysync(3 / 4).delayfeedback(0.36).room(.54).pan(.64);

const synth = chord(changes).voicing("rootless").anchor("e5")
  .struct("<[~ x ~ x x ~ x ~] [x ~ x x ~ x ~ x]>").arp("2 3 2 1 0 1 2 3 2 1 0 1 2 1 3 2")
  .sound("sine").fm(1.45).fmh(2.01).fmattack(0.002).fmdecay(0.32).fmsustain(0.14)
  .adsr(0.007, 0.55, 0.18, 0.85).hpf(420)
  .lpf(perlin.seed(87).range(5200, 8200))
  .gate(0.86).release(0.24).velocity("1 .78 .9 .82 .94 .8 .88 .9").gain(0.125)
  .delay(0.24).delaysync(3 / 8).delayfeedback(0.32).room(0.4).pan(0.6)
  .during("8-40");

const arpSynth = chord(changes).voicing("close").anchor("c5")
  .struct("[x ~ x x ~ x ~ x x ~ x x ~ x ~ x]").arp("2 1 3 2 0 1 3 2 1 0 2 3 1 2 0 1")
  .sound("pulse").pw(0.32).pwsweep(0.1).adsr(0.004, 0.12, 0.32, 0.08)
  .ftype("ladder").hpf(520).lpf(perlin.seed(88).range(2600, 5600))
  .lpenv(1.3).lpdecay(0.1).gate(0.55).release(0.12)
  .velocity("1 .54 .78 .6 .88 .56 .76 .62 .9 .55 .8 .6 .86 .56 .78 .6")
  .gain(0.1).duck(0.3, 0.1).delay(0.2).delaysync(3 / 16).delayfeedback(0.26)
  .room(0.28).pan(0.42).during("16-40");

export default song(
  { title: "Graph Paper Sky", bpm: 92, bars: 48, seed: 89, each: hall, master },
  {
    synth,
    arpSynth,
    aura,
    halo,
    pad,
    glass,
    harpBreak,
    0.25: { body, marimba },
    0.35: { bass, kick, rim, shaker },
    0.5: { harpA, harpB, swell },
  },
);
