// Letters in the Piano Bench — romantic, A flat major, 76 bpm, 30 bars (95 s).
//
// Old letters, found in a piano bench: a grand playing slow broken chords, a warm pad holding
// the harmony underneath, a harp answering in the gaps, and a rim so soft it is almost a
// mistake. Long reverb, long releases, nothing in a hurry.
// Sections: 0-6 grand alone, 6-14 pad and rim, 14-22 the harp answers, 22-28 everything,
// 28-30 the grand alone again.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.09, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(4.8).roomlp(3800).roomdim(1000).roompredelay(0.042);
const comp = { threshold: -23, ratio: 2.1, attack: 0.035, release: 0.3, makeup: 3 };
const master = { gain: 3.4, ceiling: -2.6, compressor: comp };

// A flat major: the key of every slow song that was ever written on a piano.
const changes = "<Abmaj7!2 Fm9!2 Dbmaj9!2 Eb7sus4!2>";

// Grand: broken chords, low, with the top voice left to ring.
const grand = hall(feel(
  chord(changes).voicing("full").anchor("c5").struct("<x ~ x@2 x ~ x@2>")
    .arp("0 2 1 3 2 1").sound("grand").gate(1).release(.55)
    .hpf(120).lpf(6400).velocity("1 .8 .9 .75").gain(0.4),
  0.012, 0.16, 0.31)).room(.5).pan(.46);

// Pad: the harmony, wide and slow, no attack at all.
const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(1.6, 1.2, 0.88, 2.6).gate(1.06).hpf(190).lpf(2400)
    .chorus(0.22).gain(0.16),
).room(.55).pan(.52);

// Bass: the root, held across the bar, swelling rather than plucking.
const bass = feel(
  chord(changes).rootNotes(2).struct("x@6 ~").sound("sub")
    .adsr(0.2, 0.7, 0.9, 1).gate(1).velocity(".9 1").gain(0.24),
  0.012, 0.12, 0.97).duck(0.14, 0.35).during("6-30");

// Rim: one click a bar, on the three, and never louder than the piano.
const rim = feel(
  sound("<~ ~ rimclick ~>").velocity("~ ~ .62 ~").hpf(420).lpf(6600).gain(0.34),
  0.016, 0.22, 1.47).pan(.42).room(.3).during("14-28");

// Harp: the answer, in the gaps the grand leaves. Two octaves up, so it is the top end.
const harp = hall(feel(
  note(`<[~@2 ab5 ~ eb5@2] [~@2 c6 ~ ab5@2] [~@2 f5 ~ db6@2] [~@2 eb6 ~ bb5@2]>`)
    .during("14-28").sound("harp").gate(.85).release(.7)
    .hpf(380).lpf(11500).velocity("1 .8 .9 .75").gain(0.32),
  0.014, 0.2, 1.73)).delay(.26).delaysync(3 / 8).delayfeedback(.34).room(.5).pan(.62);

// A glass note, once every four bars, far away and very quiet.
const glass = hall(feel(
  note("<~!3 ab6> <~!3 c7>").during("22-30").sound("glass")
    .gate(.25).release(1.4).hpf(1600).lpf(13500).velocity(".45 .6").gain(0.12),
  0.02, 0.26, 2.19)).delay(.34).delaysync(3 / 4).delayfeedback(.44).room(.56).pan(.72);

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6200, 7400)).lpf(13000)
    .gain(perlin.seed(8).range(0.15, 0.22)),
  0.03, 0.32, 2.87).pan(sine.slow(22).range(.4, .6));

export default song(
  { title: "Letters in the Piano Bench", bpm: 76, bars: 30, seed: 113, each: hall, master },
  {
    grand,
    pad,
    air,
    0.25: { bass, rim },
    0.4: { harp },
    0.55: { glass },
  },
);
