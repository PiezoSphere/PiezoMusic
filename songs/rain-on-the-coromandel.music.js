// Rain on the Coromandel — chill, F major, 88 bpm, 44 bars (120 s).
//
// A rainy-window lo-fi loop: dusty FM keys and a soft grand, a lazy swung rim, a bass that
// leans back, and a five-note tune that only arrives in the second half.
// Sections: 0-4 keys and rain, 4-12 the beat, 12-24 the tune, 24-36 the full band,
// 36-40 a break, 40-44 out. Instrumental, bundled sounds only (see /credits).
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

// A loose, human feel: eighth-note swing, a few milliseconds of drift, uneven levels.
const feel = (p, t, v, o) =>
  p.swing(0.1, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) =>
  p.roomsize(2.2).roomlp(3600).roomdim(1200).roompredelay(0.024);
const comp = {
  threshold: -18, ratio: 2.2, attack: 0.025, release: 0.22, makeup: 2.5,
};
const master = { gain: 2.75, ceiling: -1.5, compressor: comp };

// F major, the four-chord loop of a rainy afternoon; one chord a bar, eleven times round.
const changes = "<Fmaj7 Dm9 Gm7 C7>";
const tune = "24-40";

// Keys: the rootless voicing, so the bass owns the bottom. Two short comps a bar, a long one
// where the phrase breathes.
const keys = hall(feel(
  chord(changes).voicing("rootless").anchor("c5")
    .struct("<x@2 x@3 x x@2 [x@2 x@2 x@4]>")
    .sound("keys").velocity(".85 1 .7 .9").hpf(200).lpf(3600).gain(.36),
  0.009, 0.14, 0.31)).room(.24).pan(.46);

// Grand piano doubling the top voice an octave up: the "recorded in a room" layer.
const grand = hall(feel(
  chord(changes).voicing("rootless").anchor("c6").add(12)
    .struct("<~ x@2 ~ x@2 ~ x@3>")
    .sound("grand").velocity(".5 .7 .55").hpf(300).lpf(6200).gain(.6),
  0.012, 0.2, 0.63)).room(.3).pan(.6);

// Bass: root on the one, a fifth on the three-and, a walk-up into the next bar.
const bass = feel(
  chord(changes).rootNotes(2).struct("x ~ x ~ ~ x ~ [x x]")
    .sound("bass").gate(.9).adsr(0.006, 0.16, 0.55, 0.07)
    .hpf(34).lpf(430).lpenv(1.4).velocity("1 .85 .8 .9").gain(.3),
  0.006, 0.1, 0.97).duck(.34, 0.16);

// Drums: a soft kick on 1 and 3-and, a rim on 2 and 4, brushed hats.
const kick = feel(
  stack(
    sound("kickSoft@3 kickSoft@2 <kickSoft@3 [~ kickSoft]@2 kickSoft>").lpf(2200)
      .velocity("1 .72").gain(.4),
    sound("<~@3 bd@2 ~@2 ~>").hpf(40).lpf(700).gain(.2),
  ),
  0.007, 0.1, 1.21).during("4-40");
const rim = feel(
  stack(
    sound("~ rimclick ~ <rimclick [~ rimclick] ~ rim>").velocity("~ .9 ~ <.85 .7 .8 .6>")
      .hpf(360).lpf(6800).gain(.62),
    sound("~ ~ ~ shaker").velocity("~ ~ ~ .55").hpf(2200).gain(.3),
  ),
  0.01, 0.16, 1.47).speed(rand.seed(2.07).range(0.97, 1.03)).pan(.42)
  .room(.2).during("4-40");
const hats = feel(
  sound("[~ hh:1 ~ shaker]*4").velocity(".5 .7 .5 1").hpf(2600).lpf(10500).gain(.76),
  0.011, 0.24, 1.83).pan(rand.seed(2.43).range(.56, .66)).room(.14)
  .during("12-38");

// Too-quiet brush that only appears in the full section: a second hat line, wider.
const air = feel(sound("[hh:3 hh hh:2 hh:1]*2").velocity(".3 .45 .35 .5").hpf(4600).lpf(9500)
  .gain(.4), 0.02, 0.3, 2.11).pan(rand.seed(3.17).range(.62, .78)).room(.3)
  .during("24-38");

// The tune: F major pentatonic, five notes that never quite land on the beat.
const lead = hall(feel(
  note(`<[a4@3 c5@3 d5@2 c5@2 a4@3] [f4@2 a4@2 c5@4] [g4@3 a4@3 c5@2 d5@2]
    [~@2 a4@2 c5@2 f5@2]>`).during(tune)
    .sound("grand").gate(.92).release(.2).hpf(300).lpf(6400).pan(.55)
    .velocity("1 .8 .9 .78").gain(.5),
  0.012, 0.16, 2.53)).delay(.2).delaysync(3 / 8).delayfeedback(.28).room(.34);

// The rain: filtered noise and a sparse crackle bed under everything.
const rain = feel(
  stack(
    sound("white*8").hpf(perlin.seed(1).range(1400, 3400)).lpf(8200)
      .gain(perlin.seed(2).range(0.02, 0.06)),
    sound("[crackle ~ ~ crackle ~ crackle ~ ~]*2").hpf(900).lpf(8800).gain(.17),
  ),
  0.03, 0.4, 2.71).pan(sine.range(.3, .7));

export default song(
  { title: "Rain on the Coromandel", bpm: 88, bars: 44, seed: 21, each: hall, master },
  {
    keys,
    bass,
    0.25: { grand, kick, rim },
    0.4: { hats, rain },
    0.55: { lead, air },
  },
);
