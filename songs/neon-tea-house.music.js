// Neon Tea House — chill, D minor, 76 bpm, 32 bars (101 s).
//
// Slow ambient: a warm pad, a plucked arpeggio that orbits it, a sub bass breathing on the
// bar line, and a kalimba tune that arrives late. No kit: a soft heartbeat kick, a shaker,
// and a gong at the two big corners.
// Sections: 0-8 pad and sub, 8-16 the arpeggio, 16-24 kalimba and the heartbeat,
// 24-32 everything, thinning out.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) =>
  p.roomsize(4.2).roomlp(3800).roomdim(1000).roompredelay(0.035);
const comp = { threshold: -20, ratio: 1.9, attack: 0.04, release: 0.3, makeup: 3 };
const master = { gain: 1.85, ceiling: -1.5, compressor: comp };

// D minor with a Bb borrowed from the relative major: two bars each, eight times round.
const changes = "<Dm9 Bbmaj7 Gm9 A7sus4>";
const hold = "0-8 24-32";
const middle = "8-24";

// Pad: the harmony, wide and slow, its filter opening across the loop and closing again.
const pad = hall(
  chord(changes).voicing().anchor("c5").sound("supersaw").unison(7).detune(0.2)
    .spread(0.95).adsr(1.2, 0.8, 0.85, 2.2).gate(1.05).hpf(300)
    .lpf(sine.slow(32).exp(1300, 4600)).phaser(0.09, 0.35, 900, 500).chorus(0.3)
    .gain(0.2),
).room(.5).pan(.5);

// Warm body an octave under the pad's top: the sound of the room, not the notes.
const body = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad").adsr(1.6, 1, 0.9, 2.4)
    .gate(1.05).lpf(2400).hpf(160).gain(0.12),
).room(.42).pan(.58).during("8-32");

// Sub: the root, held; it swells rather than pumps.
const sub = feel(
  chord(changes).rootNotes(1).struct("x@3 ~ x@2").sound("sub")
    .adsr(0.06, 0.4, 0.9, 0.5).gate(1).gain(0.28),
  0.01, 0.12, 0.97).duck(0.18, 0.3);

// Arpeggio: the voicing spread over the bar, in the middle of the stereo field, echoed
// onto a dotted eighth so the repeats land between the notes.
const arp = hall(
  feel(note(`<[d4 f4 a4 c5 d5 c5 a4 f4]>`).during(middle)
    .sound("pluck").gate(0.6).release(0.3).hpf(340).lpf(6500)
    .velocity("1 .55 .7 .5 .85 .5 .65 .5").gain(0.42),
  0.012, 0.2, 1.31)).delay(.3).delaysync(3 / 8).delayfeedback(.42).room(.4).pan(.42);

// A second, slower arpeggio from the other side in the last third.
const arp2 = hall(
  feel(note("<[a4 d5 f5 a5 f5 d5]>*2").during("24-32")
    .sound("glass").velocity(".8 .5 .65 .45 .6 .5").hpf(700).lpf(9000).gain(0.24),
  0.014, 0.24, 1.67)).delay(.26).delaysync(3 / 4).delayfeedback(.36).room(.46)
  .pan(.66);

// Sparkle: a high glass note now and then, the only bright thing in the mix.
const sparkle = hall(
  feel(note(`<~ a5 ~ d6 ~ f6 ~ ~> <~ c6 ~ a5 ~ d6 ~ e6>`).during("8-32")
    .sound("glass").gate(0.5).release(0.8).hpf(1400).lpf(11000)
    .velocity(".7 .9 .6 .8").gain(0.2),
  0.02, 0.3, 2.47)).delay(.34).delaysync(3 / 8).delayfeedback(.45).room(.5)
  .pan(.7);

// Kalimba: a four-note phrase, played twice, that answers itself an octave down.
const tune = hall(
  feel(note(`<[d5@2 f5@2 e5 a4@3] [~ g4 a4 d5@4] [bb4@2 d5@2 c5 g4@3]
    [a4@6 ~@2]>`).during("16-32")
    .sound("kalimba").gate(0.9).release(0.4).hpf(420).lpf(8000)
    .velocity("1 .8 .9 .7").gain(0.36),
  0.014, 0.16, 2.19)).delay(.2).delaysync(3 / 8).delayfeedback(.3).room(.44).pan(.56);

// Heartbeat: a kick on the one, twice a bar at the corners, and a shaker drifting.
const pulse = feel(
  stack(
    sound("<kickSoft@3 ~@3>").lpf(1600).velocity("1 .8").gain(0.36),
    sound("[~ ~ kickSoft@2 ~]*1").lpf(1400).velocity(".6").gain(0.3),
  ),
  0.008, 0.12, 1.21).during("8-32");
const shaker = feel(
  stack(
    sound("[~ shaker ~ shaker ~ shaker ~ ~]*1").velocity(".5 .8 .55 .7 .45 .75")
      .hpf(2000).lpf(13000).gain(0.55),
    // A quiet eighth-note tick far up: presence on a phone speaker, not a beat.
    sound("[hh:4 hh:2]*4").velocity(".4 .58").hpf(6300).lpf(15600).gain(0.42),
  ),
  0.02, 0.3, 1.53).pan(rand.seed(2.61).range(.6, .74)).room(.3).during("8-32");

// Corners: a gong at bar 8 and 24, a cymbal swell into the last section.
const gong = sound("<~!7 gong>").hpf(90).lpf(5200).gain(0.16).room(.55).pan(.5);
const swell = sound("<~!7 cymbalSwell>").hpf(1200).gain(0.1).room(.6).pan(.62)
  .during("16-24");

// Air: a slow pink wash and a whisper of crackle, so the quiet bars still move.
const air = feel(
  stack(
    sound("pink*4").hpf(perlin.seed(3).range(2600, 5200)).lpf(13000)
      .gain(perlin.seed(4).range(0.03, 0.08)),
    sound("[~ ~ crackle ~]*1").hpf(1400).lpf(9000).gain(0.16),
  ),
  0.04, 0.4, 2.71).pan(sine.slow(16).range(.3, .7));

export default song(
  { title: "Neon Tea House", bpm: 76, bars: 32, seed: 33, each: hall, master },
  {
    pad,
    sub,
    air,
    0.25: { arp, body, sparkle },
    0.4: { pulse, tune, gong },
    0.55: { arp2, shaker, swell },
  },
);
