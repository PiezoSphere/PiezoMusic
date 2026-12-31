// Steady Hands — focus, E minor, 108 bpm, 50 bars (111.1 s).
//
// A steady pulse in E minor over a twelve-bar progression (Em9 Cmaj9 Gmaj7 D6 Am9 Bm7 Em9
// Cmaj9 Am9 Bm7 Cmaj7 D6). A pluck arpeggio and kalimba offbeat shadow keep the hands moving
// over a keys pad and warmPad body, while a warm syncopated bass pulses beneath a soft
// four-on-the-floor kick, rim backbeat and shaker; a marimba counter answers on the right.
// The grand-piano lead is a bluesy, syncopated call-and-response tune in eight two-bar phrases
// (16 bars, with Bb blue notes and rests, call bars then answering response bars). The break at
// 32 is a true no-bass/no-drum drop for six bars: bass, sub, kick, rim, shaker, groove and
// marimba all leave, leaving keys, a sparse grand break fragment, bell, aura and halo before
// the full lift returns at 38. A soft filtered cymbal swell marks the lift instead of the common crash.
// Sections: 0-6 keys pad, pluck/kalimba groove, aura and halo intro, 6-16 warmPad body, bass, sub,
// soft kick/rim/shaker and marimba counter enter, 16-32 grand-piano lead call-and-response
// A/B, 32-38 break (keys, grand break, bell, aura, halo), 38-46 full lift (body, bass, sub, kick,
// rim, shaker, groove, marimba, grand lift, bell), 46-50 keys pad, bell, aura and halo outro.
import { chord, curve, note, perlin, rand, saw, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) =>
  p.roomsize(2.75).roomlp(5000).roomdim(1850).roompredelay(0.02);
const comp = { threshold: -17, ratio: 2.9, attack: 0.01, release: 0.14, makeup: 3.45 };
const master = { gain: 2.82, ceiling: -2.5, compressor: comp };

// Twelve bars, one chord a bar: a longer E-minor circle than the other focus pieces.
const changes = "<Em9 Cmaj9 Gmaj7 D6 Am9 Bm7 Em9 Cmaj9 Am9 Bm7 Cmaj7 D6>";
const open = curve([950, 1500, 2400, 3300, 3800, 3000, 2200, 1600]).slow(16);

// Main pad: the "keys" preset voiced rootless, held long and soft.
const pad = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("keys")
    .adsr(1.3, 0.9, 0.9, 1.7).gate(1.05).hpf(220).lpf(open)
    .chorus(0.24).gain(0.14),
).room(.46).pan(.5);

// Body: a quiet warmPad close voicing under the keys.
const body = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(1, 0.9, 0.88, 1.6).gate(1.05).hpf(180).lpf(2250).gain(0.08),
).room(.38).pan(.44).during("6-32 38-46");

// Warm bass: a four-note syncopated cell, round and steady under the soft pulse.
const bass = feel(
  chord(changes).rootNotes(2).struct("[x ~ x x ~ ~ x ~]")
    .sound("bass").gate(0.62).adsr(0.006, 0.14, 0.42, 0.07)
    .hpf(38).lpf(open).lpenv(1.35).velocity("1 .78 .9 .84").gain(0.39),
  0.005, 0.08, 0.97).duck(0.42, 0.13).during("6-32 38-46");

const sub = feel(
  chord(changes).rootNotes(1).struct("x@4").sound("sub")
    .adsr(0.12, 0.5, 0.9, 0.7).gate(1).lpf(130).velocity("1").gain(0.12),
  0.01, 0.1, 1.13).duck(0.18, 0.3).during("6-32 38-46");

// The groove: a pluck sixteenth-note figure with a sparse kalimba offbeat shadow.
const groove = hall(feel(
  stack(
    chord(changes).voicing("close").anchor("e5")
      .struct("[x ~ x x ~ x ~ x x ~ x x ~ x ~ x]")
      .arp("0 1 2 3 2 1 3 2 1 2 3 1 3 2 1 2")
      .sound("pluck").gate(0.55).release(0.2).hpf(420)
      .lpf(perlin.seed(6).range(5200, 7800))
      .velocity("1 .55 .8 .62 .92 .55 .78 .64 .9 .55 .8 .62 .88 .55 .78")
      .gain(0.26),
    chord(changes).voicing("close").anchor("e5")
      .struct("[~ x ~ x ~ x ~ x]")
      .arp("2 3 1 2")
      .sound("kalimba").gate(0.5).release(0.18).hpf(520).lpf(8600)
      .velocity(".72 .86 .78 .9").gain(0.15),
  ),
  0.009, 0.13, 1.31)).delay(0.24).delaysync(3 / 8).delayfeedback(0.3)
  .room(.34).pan(.46).during("0-32 38-46");

// Marimba counter: an offbeat arpeggio tucked to the right, entering with the groove.
const marimba = hall(feel(
  chord(changes).voicing("close").anchor("e5").struct("[x ~ x x ~ x ~ x]")
    .arp("3 1 2 0 2 1 3").sound("marimba").gate(0.55).release(0.22)
    .hpf(360).lpf(7600).velocity(".82 1 .85 .9 .78").gain(0.18),
  0.01, 0.14, 2.19)).delay(0.22).delaysync(3 / 8).delayfeedback(0.25)
  .room(.36).pan(.64).during("6-32 38-46");

// Grand lead: 16 bars of bluesy call-and-response in eight two-bar phrases (E minor with Bb
// blue notes); each call bar has its own syncopated rhythm and each response bar answers it.
const grandLead = hall(feel(
  note(`<[a4 ~ c5 b4 ~ a4 g4 ~] [~ b4 ~ a4 g4 ~ e4 ~]
  [e5 ~ g5 f#5 ~ e5 d5 ~] [~ c5 ~ b4 a4 ~ g4 ~]
  [a4 ~ c5 d5 ~ e5 c5 ~] [~ d5 ~ b4 a4 ~ f#4 ~]
  [g4 ~ b4 c5 ~ e5 d5 ~] [~ d5 ~ a4 g4 ~ e4 ~]
  [e5 ~ g5 a5 ~ bb5 a5 ~] [~ e5 ~ d5 c5 ~ g4 ~]
  [g4 ~ b4 d5 ~ e5 d5 ~] [~ d5 ~ a4 f#4 ~ a4 ~]
  [a4 ~ c5 e5 ~ g5 e5 ~] [~ f#4 ~ b4 a4 ~ f#4 ~]
  [e5 ~ g5 b5 ~ a5 g5 ~] [~ e5 ~ c5 b4 ~ e4 ~]>`)
    .during("16-32").sound("grand").gate(0.88).release(0.36)
    .hpf(280).lpf(7800).velocity("1 .82 .94 .86").gain(0.31),
  0.011, 0.15, 1.99)).delay(0.18).delaysync(3 / 8).delayfeedback(0.24)
  .room(.38).pan(.42);

// Break fragment: six sparse call/response bars carrying the drop at 32-38.
const grandBreak = hall(feel(
  note(`<[a4 ~ c5 b4 ~ a4 g4 ~] [~ b4 ~ a4 g4 ~ e4 ~]
  [e5 ~ g5 a5 ~ bb5 a5 ~] [~ e5 ~ d5 c5 ~ g4 ~]
  [a4 ~ c5 d5 ~ e5 c5 ~] [~ d5 ~ b4 a4 ~ e4 ~]>`)
    .during("32-38").sound("grand").gate(0.88).release(0.42)
    .hpf(280).lpf(8200).velocity("1 .82 .94 .86").gain(0.3),
  0.012, 0.16, 2.19)).delay(0.2).delaysync(3 / 8).delayfeedback(0.28)
  .room(.42).pan(.44);

// Lift reprise: eight bars of the call-and-response tune over the full groove.
const grandLift = hall(feel(
  note(`<[e5 ~ g5 a5 ~ b5 g5 ~] [~ d5 ~ b4 a4 ~ g4 ~]
  [c5 ~ e5 g5 ~ a5 g5 ~] [~ e5 ~ d5 c5 ~ e4 ~]
  [a4 ~ c5 e5 ~ g5 e5 ~] [~ f#4 ~ b4 a4 ~ f#4 ~]
  [e5 ~ g5 b5 ~ a5 g5 ~] [~ e5 ~ c5 b4 ~ e4 ~]>`)
    .during("38-46").sound("grand").gate(0.88).release(0.36)
    .hpf(280).lpf(8200).velocity("1 .82 .94 .86").gain(0.31),
  0.011, 0.15, 2.31)).delay(0.18).delaysync(3 / 8).delayfeedback(0.24)
  .room(.38).pan(.56);

// Bell: bright E-minor markers through the break and lift, plus the outro.
const bell = hall(feel(
  note(`<[~ ~ b6 ~ e6 ~ ~ ~] [~ ~ d6 ~ g6 ~ ~ ~] [~ ~ e6 ~ b5 ~ ~ ~]
  [~ ~ a6 ~ f#6 ~ ~ ~]>`)
    .during("32-50").sound("bell").gate(0.3).release(1.4)
    .hpf(1300).lpf(12800).velocity(".55 .7").gain(0.13),
  0.02, 0.24, 2.53)).delay(0.3).delaysync(3 / 4).delayfeedback(0.4)
  .room(.48).pan(.68);

// Steady kit: soft four-on-the-floor kick, rim on two and four, straight shaker and hh tick.
const kick = feel(
  stack(
    sound("[kickSoft ~ kickSoft ~ kickSoft ~ kickSoft ~]")
      .lpf(1800).velocity("1 .78 1 .8").gain(0.26).during("6-32"),
    sound("[kickSoft ~ kickSoft ~ kickSoft ~ kickSoft ~]")
      .lpf(2000).velocity("1 .8 1 .82").gain(0.29).during("38-46"),
  ),
  0.007, 0.09, 1.21);

const rim = feel(
  sound("<[~ ~ rim ~ ~ ~ rim ~] [~ ~ rim ~ ~ rim rim ~]>")
    .velocity(".78 .6 .72 .62").hpf(460).lpf(7200).gain(0.21),
  0.011, 0.18, 1.47).room(.24).pan(.42).during("6-32 38-46");

const shaker = feel(
  stack(
    sound("[shaker shaker shaker shaker shaker shaker shaker shaker shaker shaker shaker shaker shaker shaker shaker shaker]")
      .velocity(".42 .58 .46 .62 .44 .58 .48 .64").hpf(2600).lpf(13500).gain(0.27),
    sound("[hh:1 ~ hh:3 ~]*4").velocity(".24 .38").hpf(6400).lpf(15200).gain(0.29),
  ),
  0.013, 0.24, 1.61).pan(rand.seed(2.61).range(.56, .7)).room(.2).during("6-32 38-46");

// Transition: a soft filtered cymbal swell one bar before the break and the lift (no crash).
const swell = feel(
  sound("<~!7 cymbalSwell>").velocity(".5").hpf(1400).lpf(9500).gain(0.09),
  0.02, 0.2, 2.77).room(.38).pan(.56).during("30-32 36-38");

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
  .struct("<[x ~ x ~ x x ~ x] [x x ~ x ~ x ~ x]>").arp("0 2 3 2 1 3 2 1 0 2 1 3 2 3 1 0")
  .sound("sine").fm(1.45).fmh(2.01).fmattack(0.002).fmdecay(0.32).fmsustain(0.14)
  .adsr(0.007, 0.55, 0.18, 0.85).hpf(420)
  .lpf(perlin.seed(220).range(5200, 8200))
  .gate(0.86).release(0.24).velocity("1 .78 .9 .82 .94 .8 .88 .9").gain(0.125)
  .delay(0.24).delaysync(3 / 8).delayfeedback(0.32).room(0.4).pan(0.6)
  .during("6-46");

const arpSynth = chord(changes).voicing("close").anchor("c5")
  .struct("[x ~ x x ~ x ~ x x ~ x x ~ x ~ x]").arp("1 2 3 2 1 0 2 1 0 2 3 2 1 2 3 1")
  .sound("pulse").pw(0.32).pwsweep(0.1).adsr(0.004, 0.12, 0.32, 0.08)
  .ftype("ladder").hpf(520).lpf(perlin.seed(221).range(2600, 5600))
  .lpenv(1.3).lpdecay(0.1).gate(0.55).release(0.12)
  .velocity("1 .54 .78 .6 .88 .56 .76 .62 .9 .55 .8 .6 .86 .56 .78 .6")
  .gain(0.1).duck(0.3, 0.1).delay(0.2).delaysync(3 / 16).delayfeedback(0.26)
  .room(0.28).pan(0.42).during("16-46");

export default song(
  { title: "Steady Hands", bpm: 108, bars: 50, seed: 83, each: hall, master },
  {
    synth,
    arpSynth,
    aura,
    halo,
    pad,
    bell,
    groove,
    0.25: { body, sub, marimba },
    0.35: { bass, kick, rim, shaker },
    0.5: { grandLead, grandBreak, grandLift, swell },
  },
);
