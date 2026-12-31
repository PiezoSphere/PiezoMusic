// Neon Tea House — chill, D minor, 76 bpm, 40 bars (126.3 s).
//
// Late-night trip-hop in D minor at a half-time 76 bpm: a four-bar pad-and-sub intro, a
// 16-bar kalimba hook with rests (hook A 4-12, hook B 12-20 with vibraphone answers), a
// stripped no-kick break at 20-28 (pad, glass, gong and swell only), the full groove at
// 28-36 and a pad/glass/aura/halo outro at 36-40. A plucked bass syncopates against a held sub, a bright pluck
// arpeggio and glass accents sit above 6 kHz, and rimclick, sparse hat, shaker and halo
// mark the space instead of a busy kit.
// Sections: 0-4 pad/sub/body/glass/aura/halo intro, 4-12 hook A (kalimba, plucked bass,
// rim/hat/shaker/halo, arp, no kick), 12-20 hook B (vibes answers, soft half-time kick
// enters), 20-28 no-kick stripped break (pad, glass, gong and swell only; no
// sub/bass/arp/body/drums/hat), 28-36 full groove (hook + vibes + kick + arp + bass +
// hat/shaker/halo), 36-40 pad/body/glass/aura/halo outro (no bass/arp/hook/vibes/sub/drums;
// gong downbeat).
import { chord, note, perlin, rand, saw, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o + 0.17).range(0, t)).accent(rand.seed(o + 0.71).range(1 - v, 1));

const hall = (p) => p.roomsize(3.4).roomlp(4000).roomdim(1200).roompredelay(0.03);
const comp = { threshold: -19, ratio: 2.9, attack: 0.018, release: 0.2, makeup: 3.5 };
const master = { gain: 2.95, ceiling: -2.4, compressor: comp };

// D minor, one chord a bar, ten bars round: the late-night changes.
const changes = "<Dm9 Bbmaj7 Gm9 A7sus4 Fmaj7 Cmaj7 Gm9 A7 Dm9 A7sus4>";
const kickWindow = "12-20 28-36";
const grooveWindow = "4-20 28-36";

// Pad: the room's neon haze, wide and slow, its filter breathing across the loop.
const pad = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("pad")
    .adsr(0.9, 0.8, 0.85, 1.8).gate(1.05).hpf(260)
    .lpf(sine.slow(40).exp(1800, 5200)).chorus(0.3).gain(0.18),
).room(.48).pan(.5);

// Body: a warm pad an octave below the top, the room around the notes.
const body = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(1.1, 1, 0.9, 2).gate(1.05).lpf(3100).hpf(210).gain(0.085),
).room(.4).pan(.58).during("0-20 28-40");

// Sub: the root, held and swelling rather than pumping.
const sub = feel(
  chord(changes).rootNotes(2).struct("x@6 ~").sound("sub")
    .adsr(0.06, 0.4, 0.9, 0.6).gate(1).gain(0.17),
  0.01, 0.12, 0.97).duck(0.2, 0.3).during("0-20 28-36");

// Plucked bass: short offbeat root plucks that answer the sub, keeping the break moving.
const bass = feel(
  chord(changes).rootNotes(2).struct("<[~ x ~ x ~ ~ x ~] [~ x ~ x ~ x ~ ~]>")
    .sound("bass").gate(0.42).adsr(0.005, 0.1, 0.3, 0.05)
    .hpf(36).lpf(perlin.seed(4).range(380, 560)).lpenv(1.5)
    .velocity("1 .8 .9 .84 .92 .86").gain(0.28),
  0.008, 0.12, 0.97).duck(0.3, 0.18).during("4-20 28-36");

// Arpeggio: the rootless voicing spread over the bar, climbing and coming back down.
const arp = hall(feel(
  chord(changes).voicing("rootless").anchor("c5")
    .struct("<[x ~ x x ~ x ~ x] [x ~ x x ~ x x ~]>")
    .arp("0 2 1 3 2 1 2 0").sound("pluck")
    .gate(0.55).release(0.24).hpf(440).lpf(10500)
    .velocity("1 .55 .7 .5 .86 .55 .66 .5").gain(0.20),
  0.012, 0.18, 1.31)).delay(.3).delaysync(3 / 8).delayfeedback(.36).room(.38)
  .pan(.4).during("4-20 28-36");

// Kalimba hook: sixteen bars with rests, hook A then hook B.
const hook = hall(feel(
  note(`<[~ d5 g5 ~ bb5 ~ g5 ~]
    [~ e5 a5 ~ g5 e5 ~ ~]
    [d5 f5 a5 ~ f5 ~ d5 ~]
    [~ a4 d5 ~ e5 ~ a4 ~]
    [a4 c5 d5 ~ f5 ~ d5 ~]
    [c5 e5 g5 ~ e5 ~ c5 ~]
    [bb4 d5 g5 ~ f5 d5 ~ ~]
    [a4 e5 ~ d5 c5 a4 ~ ~]
    [d5 f5 a5 ~ f5 ~ d5 ~]
    [a4 d5 e5 ~ d5 ~ a4 ~]
    [f5 a5 ~ g5 f5 d5 ~ ~]
    [bb4 d5 f5 ~ g5 f5 d5 ~]
    [~ d5 g5 ~ bb5 ~ g5 ~]
    [~ e5 a5 ~ g5 e5 ~ ~]
    [a5 ~ c6 ~ a5 f5 ~ ~]
    [g5 ~ e5 c5 ~ d5 e5 ~]>`).during("4-20 28-36")
    .sound("kalimba").gate(0.88).release(0.4).hpf(480).lpf(11500)
    .velocity("1 .82 .92 .78 .9").gain(0.38),
  0.014, 0.16, 2.19)).delay(.22).delaysync(3 / 8).delayfeedback(.3)
  .room(.42).pan(.56);

// Vibraphone answers: high, sparse answers to hook B and the full groove.
const vibes = hall(feel(
  note(`<[~ ~ d6 ~ a5 ~ ~ f6]
    [~ ~ f6 ~ d6 ~ ~ a5]
    [~ ~ g5 ~ d6 ~ ~ bb5]
    [~ ~ d6 ~ a5 ~ ~ e6]
    [~ ~ a5 ~ f6 ~ ~ c6]
    [~ ~ g5 ~ e6 ~ ~ c6]
    [~ ~ d6 ~ bb5 ~ ~ g5]
    [~ ~ a5 ~ e6 ~ ~ d6]>`).during("12-20 28-36")
    .sound("vibraphone").gate(.75).release(.5).hpf(560).lpf(13500)
    .velocity(".8 .95 .7 .85").gain(0.23),
  0.016, 0.22, 2.53)).delay(.3).delaysync(3 / 8).delayfeedback(.4)
  .room(.46).pan(.66);

// Sparkle: sparse glass accents, the brightest thing in the mix.
const glass = hall(feel(
  note(`<[~ ~ d6 ~ a5 ~ f6 ~]
    [~ ~ bb5 ~ d6 ~ a5 ~]
    [~ ~ c6 ~ g5 ~ e6 ~]
    [~ ~ a5 ~ d6 ~ f6 ~]>`).during("0-40")
    .sound("glass").gate(.5).release(.8).hpf(1900).lpf(14500)
    .velocity(".7 .9 .6 .8").gain(0.17),
  0.02, 0.3, 2.47)).delay(.34).delaysync(3 / 8).delayfeedback(.44).room(.5)
  .pan(.72);

// Half-time kit: soft kick on one and the and-of-three, rim on three, bright hat.
const kick = feel(
  stack(
    sound("<[kickSoft ~ ~ ~ ~ ~ kickSoft ~] [kickSoft ~ ~ ~ ~ ~ ~ ~]>")
      .lpf(2000).velocity("1 .72 .8 .66").gain(0.38),
    sound("[~ ~ kickSoft@2 ~ ~ ~ ~ ~]*1").lpf(1300).velocity(".55").gain(0.22),
  ),
  0.009, 0.14, 1.21).during(kickWindow);

const rim = feel(
  sound("<[~ ~ ~ rimclick ~ ~ ~ rimclick] [~ ~ ~ rimclick ~ ~ ~ ~]>")
    .velocity("~ .9 ~ .82 ~ .88 ~ .78").hpf(450).lpf(9500).gain(0.46),
  0.012, 0.18, 1.47).pan(.44).room(.22).during(grooveWindow);

// Hat and halo above 6 kHz: bright ticks and shaker, no noise wash.
const hat = feel(
  stack(
    sound("<[hh:1 ~ ~ hh:3 ~ hh:2 ~ hh:4] [~ hh:2 ~ hh:1 hh:4 ~ hh:3 ~]>")
      .velocity(".3 .44 .32 .46 .28 .42 .34 .48").hpf(6800).lpf(15800).gain(0.44),
    sound("<[shaker ~ shaker shaker ~ shaker ~ shaker] [shaker shaker ~ shaker ~ shaker shaker ~]>")
      .velocity(".55 .78 .5 .74 .58 .8 .52 .76").hpf(3200).lpf(14000).gain(0.17),
  ),
  0.022, 0.28, 1.61).pan(rand.seed(2.61).range(.58, .74)).room(.24)
  .during(grooveWindow);

// Corners: a gong on the intro, break and outro downbeats, and a cymbal swell into the lift.
const gong = feel(
  sound("<gong!7 ~>").hpf(90).lpf(7000).gain(0.13),
  0.02, 0.2, 2.19).room(.55).pan(.5).during("0-1 20-21 36-37");
const swell = sound("<~!7 cymbalSwell>").hpf(1200).gain(0.08).room(.6).pan(.62)
  .during("27-28");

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
  .struct("<[x ~ x ~ x x ~ x] [x x ~ x ~ x ~ x]>").arp("1 0 2 3 2 1 3 2 0 1 2 3 1 2 0 1")
  .sound("sine").fm(1.45).fmh(2.01).fmattack(0.002).fmdecay(0.32).fmsustain(0.14)
  .adsr(0.007, 0.55, 0.18, 0.85).hpf(420)
  .lpf(perlin.seed(150).range(5200, 8200))
  .gate(0.86).release(0.24).velocity("1 .78 .9 .82 .94 .8 .88 .9").gain(0.125)
  .delay(0.24).delaysync(3 / 8).delayfeedback(0.32).room(0.4).pan(0.6)
  .during("4-36");

const arpSynth = chord(changes).voicing("close").anchor("c5")
  .struct("[x ~ x x ~ x ~ x x ~ x x ~ x ~ x]").arp("2 1 3 2 0 1 3 2 1 0 2 3 1 2 0 1")
  .sound("pulse").pw(0.32).pwsweep(0.1).adsr(0.004, 0.12, 0.32, 0.08)
  .ftype("ladder").hpf(520).lpf(perlin.seed(151).range(2600, 5600))
  .lpenv(1.3).lpdecay(0.1).gate(0.55).release(0.12)
  .velocity("1 .54 .78 .6 .88 .56 .76 .62 .9 .55 .8 .6 .86 .56 .78 .6")
  .gain(0.1).duck(0.3, 0.1).delay(0.2).delaysync(3 / 16).delayfeedback(0.26)
  .room(0.28).pan(0.42).during("12-36");

export default song(
  { title: "Neon Tea House", bpm: 76, bars: 40, seed: 33, each: hall, master },
  {
    synth,
    arpSynth,
    aura,
    halo,
    pad,
    body,
    sub,
    hat,
    0.25: { arp, glass, bass, rim },
    0.4: { hook, gong },
    0.55: { kick, vibes, swell },
  },
);
