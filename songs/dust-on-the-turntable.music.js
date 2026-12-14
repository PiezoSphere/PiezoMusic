// Dust on the Turntable — chill, A minor, 74 bpm, 30 bars (97 s).
//
// A record that has been played a lot: a warm electric-piano comp, a vibraphone hook that
// hangs in the air, a bass that walks two notes a bar, and a rim that is almost apologetic.
// The crackle is the surface noise; the white band above 6 kHz is what stops it sounding
// muffled on a phone speaker.
// Sections: 0-6 keys and crackle, 6-14 bass and rim, 14-22 the vibes, 22-28 everything,
// 28-30 keys alone again.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.13, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const room = (p) => p.roomsize(2.4).roomlp(3900).roomdim(1250).roompredelay(0.026);
const comp = { threshold: -23, ratio: 2.4, attack: 0.02, release: 0.2, makeup: 3.2 };
const master = { gain: 3.9, ceiling: -3.2, compressor: comp };

// A minor with a major-lift in the second chord, the oldest trick in the book.
const changes = "<Am9 Fmaj7!2 Dm9 Em7!2>";

// Keys: two comps a bar, low and soft, with the top rolled off like a worn record.
const keys = room(feel(
  chord(changes).voicing("rootless").anchor("c5").struct("<x@2 ~ x x@2 ~>")
    .sound("keys").velocity(".8 .9 .7").hpf(230).lpf(3100).gain(0.34),
  0.012, 0.18, 0.31)).room(.3).pan(.42);

// Pad: the room tone under the comp, one chord a bar.
const pad = room(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(0.8, 0.9, 0.8, 1.4).gate(1.06).hpf(190).lpf(2000).gain(0.12),
).room(.4).pan(.52);

// Bass: root, then a fifth late in the bar, walking into the next chord.
const bass = feel(
  chord(changes).rootNotes(2).struct("x ~ ~ x ~ ~ x ~")
    .sound("bass").gate(.8).adsr(0.007, 0.2, 0.5, 0.08)
    .hpf(34).lpf(380).lpenv(1.1).velocity("1 .82 .88").gain(0.32),
  0.006, 0.1, 0.97).duck(0.26, 0.16);

// Rim: one soft click on the two and a brush on the four.
const rim = feel(
  sound("<~ rimclick ~ [~ rimclick]>").velocity("~ .82 ~ .68")
    .hpf(400).lpf(6800).gain(0.5),
  0.012, 0.18, 1.47).pan(.44).room(.2).during("6-28");

// Shaker: straight sixteenths at low level, the top of the groove.
const shaker = feel(
  sound("[shaker ~ shaker shaker ~ shaker ~ shaker]*1").velocity(".5 .66 .44 .72")
    .hpf(2800).lpf(13800).gain(0.34),
  0.015, 0.24, 1.61).pan(rand.seed(2.27).range(.58, .72)).room(.22).during("14-28");

// Vibes: the hook. Four notes, held, the brightest thing in the track.
const vibes = room(feel(
  note(`<[e5@2 ~ a5 g5@2] [~@2 c6 g5 e5@2] [f5@2 ~ a5 c6@2] [~@2 b5 g5 e5]>`)
    .during("14-28").sound("vibraphone").gate(.9).release(.6)
    .hpf(300).lpf(9500).velocity("1 .8 .9 .75").gain(0.3),
  0.016, 0.18, 2.19)).delay(.22).delaysync(3 / 8).delayfeedback(.3).room(.44).pan(.6);

// Air: white above 6 kHz, the surface of the record, always there.
const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6100, 7300)).lpf(13000)
    .gain(perlin.seed(8).range(0.1, 0.14)),
  0.03, 0.3, 2.87).pan(sine.slow(18).range(.4, .6));

// Vinyl: crackle, unevenly, as if the record were not quite flat.
const vinyl = feel(
  sound("[crackle ~ ~ crackle ~ ~ ~ crackle]*1").hpf(800).lpf(6800).gain(0.16),
  0.02, 0.3, 2.71).pan(rand.seed(3.1).range(.3, .7));

export default song(
  { title: "Dust on the Turntable", bpm: 74, bars: 30, seed: 71, each: room, master },
  {
    keys,
    pad,
    bass,
    air,
    vinyl,
    0.25: { rim },
    0.4: { vibes },
    0.55: { shaker },
  },
);
