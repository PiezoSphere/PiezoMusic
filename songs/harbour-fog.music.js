// Harbour Fog — sleep, C major, 56 bpm, 24 bars (103 s).
//
// Almost nothing happens, which is the job: a warm pad that swells for four bars and settles
// for four, a held "oo" vowel from a choir with no words in it, a sub, and one glass note
// every six bars. No drum, no transient, no attack anywhere.
// Sections: 0-8 pad and sub, 8-16 the vowel, 16-22 the glass, 22-24 a fade back to the pad.
import { chord, curve, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(6.4).roomlp(2600).roomdim(700).roompredelay(0.06);
const comp = { threshold: -28, ratio: 1.8, attack: 0.08, release: 0.5, makeup: 3.6 };
// The fade: the pad breathes in and out across the whole piece, never sharply.
const breath = curve([0.6, 0.95, 1, 0.9, 1, 0.8, 0.55]).slow(3);
const master = { gain: 2.4, ceiling: -2.6, compressor: comp };

const changes = "<Cmaj9!2 Am9!2 Fmaj9!2 G6!2>";

// Pad: four bars to arrive, four to leave. Nothing in this track starts suddenly.
const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("supersaw").unison(7)
    .detune(0.12).spread(1).adsr(3.2, 2, 0.9, 5).gate(1.1).hpf(150)
    .lpf(curve([900, 1400, 2000, 1600, 1100]).slow(6)).gain(0.16),
).room(.7).pan(.5);

const body = hall(
  chord(changes).voicing("close").anchor("c3").sound("warmPad")
    .adsr(3, 2, 0.9, 4.5).gate(1.1).hpf(140).lpf(1500).gain(breath.range(0.11, 0.17)),
).room(.66).pan(.46);

// The vowel: a held "oo", tuned to the chord, no words. It reads as a room, not a singer.
const vowel = hall(
  chord(changes).voicing("close").anchor("c5").sound("voxOo")
    .adsr(2.5, 2, 0.9, 4).gate(1.1).hpf(260).lpf(2400).gain(0.1),
).room(.72).pan(.56).during("8-24");

const sub = feel(
  chord(changes).rootNotes(2).struct("x@15 ~").sound("sub")
    .adsr(1.2, 1.6, 0.9, 3).gate(1).velocity(".7 .8").gain(0.2),
  0.03, 0.2, 0.97).duck(0.06, 0.5);

// Glass: one note every six bars, with a two-second release.
const glass = hall(feel(
  note("<~!5 g6> <~!5 e6> <~!5 d6>").during("16-24").sound("glass")
    .gate(.2).release(2.6).hpf(1500).lpf(12000)
    .velocity(".28 .36").gain(0.09),
  0.03, 0.4, 2.19)).delay(.34).delaysync(3 / 4).delayfeedback(.5).room(.66).pan(.7);

// Air: a very quiet band above 6 kHz, so the track is soft rather than muffled.
const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6300, 7400)).lpf(12500)
    .gain(perlin.seed(8).range(0.24, 0.34)),
  0.04, 0.4, 2.87).pan(sine.slow(30).range(.42, .58));

export default song(
  { title: "Harbour Fog", bpm: 56, bars: 24, seed: 199, each: hall, master },
  {
    pad,
    body,
    sub,
    air,
    0.35: { vowel },
    0.6: { glass },
  },
);
