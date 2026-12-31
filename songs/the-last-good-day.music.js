// The Last Good Day — sad, E minor, 64 bpm, 30 bars (112.5 s).
//
// A remembered afternoon that was not a bad one: the grand rolls a syncopated 3+3+2 figure
// under a warm, singing right-hand melody, while vibraphone and harp add gentle
// counter-figures, a wordless choir holds the middle, and a soft afternoon pulse (a late
// kick, an offbeat shaker, a rare rim) keeps time before dropping out for four bars. E minor
// turns through Emadd9, Cmaj7, G6, Am9, D6, B7sus4, F#m7b5 and B7b9 with a D/F# passing bass;
// the fifteen-bar progression comes around twice (30 bars).
// Sections: 0-4 warm opening (grand rolling figure, pad, aura/halo); 4-12 singing melody (grand
// melody and sub enter; soft pulse enters at 8); 12-19 counter chorus (vibes, choir and bass
// enter); 19-24 held breath (grand, pad, sub, choir, harp and vibes; no melody, bass or
// pulse); 24-30 last light (melody, bass and pulse return, with the tail folding home).
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(4.7).roomlp(3800).roomdim(1050).roompredelay(0.043);
const comp = { threshold: -22, ratio: 2.5, attack: 0.028, release: 0.3, makeup: 3.3 };
const master = { gain: 3.05, ceiling: -2.6, compressor: comp };

// E minor, fifteen bars: i, III, III6, iv, bVII6, Vsus4, i, III, iiø, V7b9, III6, bVII/3,
// III, iv, Vsus4.
const changes =
  "<Emadd9 Cmaj7 G6 Am9 D6 B7sus4 Em9 Cmaj7 F#m7b5 B7b9 G6 D/F# Cmaj7 Am7 B7sus4>";

// Grand, left hand: a syncopated 3+3+2 broken chord, six notes with air at the end of each group.
const grandArp = hall(feel(
  chord(changes).voicing("rootless").anchor("c5").struct("<x x x ~ x x x ~>")
    .arp("0 1 2 3 2 1").sound("grand").gate(.86).release(.55)
    .hpf(170).lpf(6400).velocity("1 .74 .88 .78 .92 .74").gain(0.26),
  0.014, 0.2, 0.31)).room(.5).pan(.44);

// Grand, right hand: the singing fifteen-bar melody, a rising arc that settles back to b4.
const melody = hall(feel(
  note(`<[e5@4 g5@2 b5@2 a5@2 g5@2 e5@4] [e5@4 g5@2 c6@2 b5@2 c6@2 g5@4]
  [d5@4 g5@2 b5@2 a5@2 b5@2 d6@4] [c6@6 b5@2 a5@2 g5@2 e5@4]
  [d5@4 f#5@2 a5@2 b5@2 a5@2 f#5@4] [b4@4 e5@2 f#5@2 g5@2 f#5@2 e5@4]
  [e5@4 g5@2 b5@2 c6@2 b5@2 g5@4] [g5@4 e5@2 d5@2 e5@2 g5@2 e5@4]
  [f#5@4 a5@2 c6@2 b5@2 a5@2 f#5@4] [d#5@4 f#5@2 a5@2 g5@2 f#5@2 d#5@4]
  [g5@4 b5@2 d6@2 c6@2 b5@2 g5@4] [d5@4 f#5@2 a5@2 g5@2 f#5@2 d5@4]
  [c5@4 e5@2 g5@2 a5@2 g5@2 e5@4] [a4@4 c5@2 e5@2 f#5@2 e5@2 c5@4]
  [b4@4 e5@2 d5@2 b4@4 d5@4]>`)
    .sound("grand").gate(1).release(1.3).hpf(220).lpf(7500)
    .velocity("1 .83 .93 .8 .95 .84 .9 .8").gain(0.39),
  0.017, 0.23, 1.31)).room(.55).pan(.56).during("4-19 24-30");

// Pad: the warm afternoon under the piano.
const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(1.4, 1.05, 0.88, 2.5).gate(1.06).hpf(180).lpf(2250)
    .chorus(0.22).gain(0.16),
).room(.58).pan(.5);

// Choir: a soft wordless vowel that opens at the counter chorus and stays to the end.
const choir = hall(
  chord(changes).voicing("close").anchor("c5").sound("voxOo")
    .adsr(1.9, 1.25, 0.86, 2.7).gate(1.06).hpf(260).lpf(2450).gain(0.09),
).room(.63).pan(.55).during("12-30");

// Sub: two long roots a bar, with a small syncopated lift into the next chord.
const sub = feel(
  chord(changes).rootNotes(2).struct("x@4 ~ x@3").sound("sub")
    .adsr(0.28, 0.85, 0.9, 1.15).gate(.98).velocity(".86 1").gain(0.23),
  0.012, 0.14, 0.97).during("4-30");

// Bass: a warm syncopated root, silent for the held breath.
const bass = feel(
  chord(changes).rootNotes(2).struct("x ~ x x ~ ~ x@2").sound("bass")
    .gate(.7).adsr(0.01, 0.2, 0.52, 0.09).hpf(36).lpf(540).lpenv(1.2)
    .velocity("1 .84 .92").gain(0.19),
  0.011, 0.13, 0.97).duck(0.28, 0.18).during("12-19 24-30");

// Vibes: a three-note answer every bar, rising and falling under the melody.
const vibes = hall(feel(
  note(`<[~ e6 ~ b5 ~ g5 ~ ~] [~ d6 ~ a5 ~ f#5 ~ ~]
  [~ c6 ~ g5 ~ e5 ~ ~] [~ b5 ~ f#5 ~ e5 ~ ~]>`)
    .sound("vibraphone").gate(.9).release(1.7).hpf(320).lpf(10400)
    .velocity(".78 1 .86").gain(0.23),
  0.02, 0.26, 1.73)).delay(.26).delaysync(3 / 8).delayfeedback(.36)
  .room(.52).pan(.64).during("12-30");

// Harp: a gentle four-note answering figure that enters for the held breath and stays.
const harp = hall(feel(
  chord(changes).voicing("rootless").anchor("e5").struct("<x ~ x ~ ~ x x ~>")
    .arp("0 1 2 3").sound("harp").gate(.8).release(.55)
    .hpf(360).lpf(11000).velocity("1 .82 .9 .76").gain(0.21),
  0.013, 0.18, 1.61)).delay(.22).delaysync(3 / 8).delayfeedback(.34)
  .room(.48).pan(.62).during("19-30");

// A soft afternoon pulse: kick on the late beat, offbeat shaker, rare rim.
const pulse = feel(
  stack(
    sound("<kickSoft ~ ~ ~ ~ ~ kickSoft ~>").velocity(".8 .66").lpf(1720).gain(0.26),
    sound("<~ shaker ~ ~ ~ shaker ~ ~>").velocity(".4 .5").hpf(3900).lpf(14200).gain(0.13),
    sound("<[~ ~ rimclick ~ ~ ~ ~ ~] [~ ~ ~ ~ ~ ~ ~ ~]>").velocity(".44")
      .hpf(850).lpf(7000).gain(0.2),
  ),
  0.011, 0.14, 1.47).pan(.44).room(.24).during("8-19 24-30");

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(7).range(1200, 2300)).chorus(0.28)
  .gain(0.05).room(.5).pan(.56);

const halo = chord(changes).voicing("rootless").anchor("c6")
  .struct("<[~ x ~ ~ x ~ ~ ~] [~ ~ x ~ ~ x ~ ~]>").arp("0 2 1 3")
  .sound("sine").fm(1.7).fmh(3.01).fmattack(0.002).fmdecay(0.42).fmsustain(0.12)
  .adsr(0.009, 0.85, 0.06, 1.7).hpf(1700).lpf(perlin.seed(10).range(8000, 11000))
  .velocity(".62 .84 .7 .9").gain(0.06)
  .delay(0.3).delaysync(3 / 4).delayfeedback(0.36).room(.54).pan(.64);

const synth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[x@3 ~ x@2 ~ x@2 ~] [~ x@3 ~ x@2 x@2 ~]>").arp("0 1 2 3 2 1 2 0 1 2 3 2 1 0 1 2")
  .sound("warmPad").adsr(0.22, 0.45, 0.78, 0.85).gate(1.02)
  .hpf(340).lpf(perlin.seed(241).range(1900, 3400))
  .chorus(0.26).vib(4.8, 0.06)
  .velocity("1 .84 .92 .8").gain(0.115).room(0.48).pan(0.44)
  .during("4-30");

const strings = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(4).detune(0.08).spread(0.8)
  .adsr(1.2, 0.9, 0.86, 1.8).gate(1.05).hpf(320)
  .lpf(perlin.seed(242).range(1400, 2600)).chorus(0.26)
  .gain(0.07).room(0.5).pan(0.52).during("12-30");

export default song(
  { title: "The Last Good Day", bpm: 64, bars: 30, seed: 151, each: hall, master },
  {
    synth,
    strings,
    aura,
    halo,
    grandArp,
    pad,
    0.25: { sub, melody },
    0.4: { choir, vibes, pulse },
    0.55: { bass, harp },
  },
);
