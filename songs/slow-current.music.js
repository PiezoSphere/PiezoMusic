// Slow Current — focus, A minor, 100 bpm, 52 bars (124.8 s).
//
// A calm river groove in A minor over an eight-bar progression (Am9 Fmaj7 Cmaj7 G6 Dm9 Am9
// Fmaj9 Em7): a warmPad pad and brassChord body hold the room, a syncopated sixteenth-note
// kalimba ostinato turns over it, and a round syncopated bass with a quiet sub sits under a
// soft lo-fi kick/rim/shaker kit. The grand-piano lead is a lyrical stepwise melody built on
// syncopated 3+3+2 phrases with rests (eight-bar A then eight-bar B); it enters at 16 and
// returns as a lift reprise at 40. The break at 32 is a true textural drop: bass, sub, kick,
// rim, shaker and kalimba all leave, leaving warmPad, brassChord, a spacious vibraphone answer
// and bell markers. A supersaw aura and chime halo (instead of noise) and a cymbal-swell lift keep the top open.
// Sections: 0-4 warmPad/brassChord pad and bell intro, 4-16 kalimba ostinato, rim and bell,
// 8-32 bass, sub, kick, rim and shaker, 16-32 grand-piano lead A/B, 32-40 textural break
// (warmPad, brassChord, vibes answer, bell, aura, halo), 40-48 full lift (grand reprise, bass, sub,
// kick, rim, shaker, snap, cymbal swell), 48-52 warmPad, brassChord, bell, aura and halo outro.
import { chord, curve, note, perlin, rand, saw, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) =>
  p.roomsize(2.9).roomlp(4800).roomdim(1700).roompredelay(0.024);
const comp = { threshold: -18, ratio: 2.8, attack: 0.012, release: 0.15, makeup: 3.4 };
const master = { gain: 2.85, ceiling: -2.5, compressor: comp };

// Eight bars, one chord a bar: the river's circling changes in A minor.
const changes = "<Am9 Fmaj7 Cmaj7 G6 Dm9 Am9 Fmaj9 Em7>";
const open = curve([900, 1400, 2300, 3300, 3800, 3000, 2200, 1600]).slow(16);

// Main pad: warmPad, soft and wide.
const pad = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("warmPad")
    .adsr(1.3, 0.9, 0.9, 1.7).gate(1.05).hpf(220).lpf(open)
    .chorus(0.28).gain(0.15),
).room(.46).pan(.5);

// Body: brassChord close voicing an octave lower, warm support under the pad.
const body = hall(
  chord(changes).voicing("close").anchor("c4").sound("brassChord")
    .adsr(1.1, 0.9, 0.88, 1.6).gate(1.05).hpf(180).lpf(2300).gain(0.085),
).room(.38).pan(.44).during("4-52");

// Syncopated bass with a quiet sub floor under it.
const bass = feel(
  chord(changes).rootNotes(2).struct("[x ~ x x ~ ~ x ~ x ~ x x ~ ~ x ~]")
    .sound("bass").gate(0.62).adsr(0.006, 0.14, 0.42, 0.07)
    .hpf(38).lpf(open).lpenv(1.4).velocity("1 .78 .9 .84 .92").gain(0.4),
  0.005, 0.08, 0.97).duck(0.46, 0.14).during("8-32 40-48");

const sub = feel(
  chord(changes).rootNotes(1).struct("x@4").sound("sub")
    .adsr(0.12, 0.5, 0.9, 0.7).gate(1).lpf(130).velocity("1").gain(0.125),
  0.01, 0.1, 1.13).duck(0.2, 0.3).during("8-32 40-48");

// Main ostinato: a syncopated sixteenth-note kalimba ripple that follows the voicing.
const kalimba = hall(feel(
  chord(changes).voicing("close").anchor("e5")
    .struct("[x x ~ x x ~ x ~ x x ~ x x ~ x ~]")
    .arp("0 1 2 3 2 1 3 2 1 2 3 1 3 2 1")
    .sound("kalimba").gate(0.58).release(0.22).hpf(420)
    .lpf(perlin.seed(3).range(4800, 7200))
    .velocity("1 .55 .8 .62 .92 .55 .78 .64 .9 .55 .8 .62 .88 .55 .78")
    .gain(0.29),
  0.009, 0.13, 1.31)).delay(0.24).delaysync(3 / 8).delayfeedback(0.32)
  .room(.32).pan(.48).during("4-32 40-48");

// Grand lead: 16 bars (A 8, B 8), a lyrical stepwise tune built on syncopated 3+3+2 phrases
// (attacks at eighths 0, 3 and 6) with a rest in each phrase tail.
const grandLead = hall(feel(
  note(`<[e5@3 d5@2 ~ c5@2] [b4@3 c5@2 ~ ~@3] [g4@3 a4@2 ~ c5@2] [b4@3 a4@2 ~ ~@3]
  [d5@3 e5@2 ~ f5@2] [e5@3 d5@2 ~ ~@3] [f5@3 e5@2 ~ d5@2] [c5@3 d5@2 ~ e5@2]
  [a4@3 b4@2 ~ c5@2] [d5@3 c5@2 ~ ~@3] [e5@3 f5@2 ~ g5@2] [e5@3 d5@2 ~ ~@3]
  [d5@3 f5@2 ~ e5@2] [c5@3 b4@2 ~ a4@2] [c5@3 d5@2 ~ e5@2] [d5@3 b4@2 ~ ~@3]>`)
    .during("16-32").sound("grand").gate(0.9).release(0.38)
    .hpf(280).lpf(7600).velocity("1 .82 .94 .86 .98 .82 .94 .86").gain(0.31),
  0.011, 0.15, 1.99)).delay(0.18).delaysync(3 / 8).delayfeedback(0.24)
  .room(.38).pan(.42);

// Break answer: a spacious vibraphone tune in the same 3+3+2 pulse, floating through 32-40.
const vibesBreak = hall(feel(
  note(`<[a5@3 c6@2 ~ b5@2] [a5@3 g5@2 ~ e5@2] [f5@3 a5@2 ~ c6@2] [b5@3 a5@2 ~ ~@3]
  [e5@3 a5@2 ~ c6@2] [b5@3 g5@2 ~ e5@2] [d5@3 f5@2 ~ a5@2] [e5@3 g5@2 ~ ~@3]>`)
    .during("32-40").sound("vibraphone").gate(0.88).release(0.55)
    .hpf(320).lpf(8200).velocity("1 .82 .94 .86").gain(0.27),
  0.012, 0.16, 2.19)).delay(0.22).delaysync(3 / 8).delayfeedback(0.3)
  .room(.42).pan(.48);

// Lift reprise: eight bars of the B tune returning over the full groove.
const grandLift = hall(feel(
  note(`<[a4@3 b4@2 ~ c5@2] [d5@3 c5@2 ~ ~@3] [e5@3 f5@2 ~ g5@2] [e5@3 d5@2 ~ ~@3]
  [f5@3 e5@2 ~ d5@2] [e5@3 d5@2 ~ c5@2] [b4@3 c5@2 ~ d5@2] [c5@3 a4@2 ~ ~@3]>`)
    .during("40-48").sound("grand").gate(0.9).release(0.38)
    .hpf(280).lpf(8000).velocity("1 .82 .94 .86 .98 .82 .94 .86").gain(0.31),
  0.011, 0.15, 2.53)).delay(0.18).delaysync(3 / 8).delayfeedback(0.24)
  .room(.38).pan(.54);

// Bell: sparse high A-minor markers, present in the intro, break and outro.
const bell = hall(feel(
  note(`<[~ ~ e6 ~ a5 ~ ~ ~] [~ ~ c6 ~ g5 ~ ~ ~] [~ ~ a5 ~ e5 ~ ~ ~]
  [~ ~ b5 ~ g5 ~ ~ ~] [~ ~ d6 ~ a5 ~ ~ ~] [~ ~ e6 ~ c6 ~ ~ ~]
  [~ ~ c6 ~ a5 ~ ~ ~] [~ ~ b5 ~ e5 ~ ~ ~]>`)
    .during("0-52").sound("bell").gate(0.3).release(1.35)
    .hpf(1300).lpf(12600).velocity(".55 .7").gain(0.13),
  0.02, 0.24, 2.53)).delay(0.32).delaysync(3 / 4).delayfeedback(0.4)
  .room(.48).pan(.68);

// Soft lo-fi kit: a dragging kick, a rim off the grid, offbeat shaker and a bright tick.
const kick = feel(
  stack(
    sound("<[kickSoft ~ ~ ~ ~ ~ kickSoft ~ ~ ~ kickSoft ~ ~ ~ ~ ~] [kickSoft ~ ~ ~ ~ ~ kickSoft ~ ~ ~ kickSoft ~ ~ ~ kickSoft ~]>")
      .lpf(1900).velocity("1 .8 .72 .7").gain(0.28).during("8-32"),
    sound("<[kickSoft ~ ~ ~ ~ ~ kickSoft ~ ~ ~ kickSoft ~ ~ ~ ~ ~] [kickSoft ~ ~ ~ ~ ~ kickSoft ~ ~ ~ kickSoft ~ ~ ~ kickSoft ~]>")
      .lpf(2050).velocity("1 .82 .74 .72").gain(0.31).during("40-48"),
  ),
  0.007, 0.09, 1.21);

const rim = feel(
  sound("<[~ ~ ~ ~ rim ~ ~ ~ ~ ~ ~ rim ~ ~ rim ~] [~ ~ ~ ~ rim ~ ~ ~ ~ ~ rim ~ ~ rim ~ ~]>")
    .velocity(".75 .55 .7 .6").hpf(460).lpf(7200).gain(0.2),
  0.011, 0.18, 1.47).room(.24).pan(.42).during("4-32 40-48");

const shaker = feel(
  stack(
    sound("[~ shaker ~ shaker ~ shaker ~ shaker ~ shaker ~ shaker ~ shaker ~ shaker]")
      .velocity(".45 .62 .48 .66 .45 .62 .48 .68").hpf(2500).lpf(13000)
      .gain(0.28),
    sound("[hh:2 ~ hh:4 ~]*4").velocity(".26 .4").hpf(6200).lpf(15000).gain(0.3),
  ),
  0.013, 0.24, 1.61).pan(rand.seed(2.27).range(.56, .7)).room(.2).during("8-32 40-48");

const snap = feel(
  sound("~ snap ~ snap").velocity("~ .55 ~ .6").hpf(900).lpf(8200).gain(0.13),
  0.012, 0.2, 2.07).pan(.52).room(.26).during("40-48");

// Transition: a soft filtered cymbal swell one bar before the break and the lift.
const swell = feel(
  sound("<~!7 cymbalSwell>").velocity(".55").hpf(1000).lpf(10000).gain(0.1),
  0.02, 0.2, 2.77).room(.42).pan(.56).during("30-32 38-40");

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(7).range(1200, 2300)).chorus(0.28)
  .gain(0.055).room(.5).pan(.56);

const halo = chord(changes).voicing("rootless").anchor("c6")
  .struct("<[~ x ~ ~ x ~ ~ ~] [~ ~ x ~ ~ x ~ ~]>").arp("0 2 1 3")
  .sound("sine").fm(1.7).fmh(3.01).fmattack(0.002).fmdecay(0.42).fmsustain(0.12)
  .adsr(0.009, 0.85, 0.06, 1.7).hpf(1700).lpf(perlin.seed(10).range(8000, 11000))
  .velocity(".62 .84 .7 .9").gain(0.065)
  .delay(0.3).delaysync(3 / 4).delayfeedback(0.36).room(.54).pan(.64);

const synth = chord(changes).voicing("rootless").anchor("e5")
  .struct("<[x ~ x x ~ x ~ x] [x ~ x ~ x x ~ x]>").arp("0 1 2 3 2 1 2 0 1 2 3 2 1 0 1 2")
  .sound("sine").fm(1.45).fmh(2.01).fmattack(0.002).fmdecay(0.32).fmsustain(0.14)
  .adsr(0.007, 0.55, 0.18, 0.85).hpf(420)
  .lpf(perlin.seed(199).range(5200, 8200))
  .gate(0.86).release(0.24).velocity("1 .78 .9 .82 .94 .8 .88 .9").gain(0.125)
  .delay(0.24).delaysync(3 / 8).delayfeedback(0.32).room(0.4).pan(0.6)
  .during("8-48");

const arpSynth = chord(changes).voicing("close").anchor("c5")
  .struct("[x ~ x x ~ x ~ x x ~ x x ~ x ~ x]").arp("1 2 3 2 1 0 2 1 0 2 3 2 1 2 3 1")
  .sound("pulse").pw(0.32).pwsweep(0.1).adsr(0.004, 0.12, 0.32, 0.08)
  .ftype("ladder").hpf(520).lpf(perlin.seed(200).range(2600, 5600))
  .lpenv(1.3).lpdecay(0.1).gate(0.55).release(0.12)
  .velocity("1 .54 .78 .6 .88 .56 .76 .62 .9 .55 .8 .6 .86 .56 .78 .6")
  .gain(0.1).duck(0.3, 0.1).delay(0.2).delaysync(3 / 16).delayfeedback(0.26)
  .room(0.28).pan(0.42).during("16-48");

export default song(
  { title: "Slow Current", bpm: 100, bars: 52, seed: 41, each: hall, master },
  {
    synth,
    arpSynth,
    aura,
    halo,
    pad,
    bell,
    body,
    sub,
    kalimba,
    0.35: { bass, kick, rim },
    0.5: { grandLead, vibesBreak, shaker, grandLift, snap, swell },
  },
);
