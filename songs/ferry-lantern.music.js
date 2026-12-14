// Ferry Lantern — chill, B flat major, 84 bpm, 42 bars (120 s).
//
// The last crossing of the night: a plucked figure that rocks between two chords, a sub that
// holds, a brushed rim, and a Tanzanian kalimba tune that comes in like someone humming on
// the deck. The white air layer is the water, and it is also the top end.
// Sections: 0-8 pluck and sub, 8-16 rim and shaker, 16-28 the kalimba, 28-38 the sparkle
// on top, 38-42 out.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.1, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(3.1).roomlp(4000).roomdim(1300).roompredelay(0.03);
const comp = { threshold: -22, ratio: 2.3, attack: 0.02, release: 0.2, makeup: 3 };
const master = { gain: 3.3, ceiling: -2.5, compressor: comp };

// B flat major, two bars a chord, so the loop breathes in halves.
const changes = "<Bbmaj9!2 Gm9!2 Ebmaj9!2 F7sus4!2>";

// Pad: the hull. Long, dark, and it keeps the sparse bars from reading as gaps.
const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(1.1, 1, 0.85, 2).gate(1.06).hpf(170).lpf(2200).gain(0.14),
).room(.46).pan(.48);

// Pluck: eight notes a bar, up and back, the one thing that never stops.
const pluck = hall(feel(
  chord(changes).voicing("rootless").anchor("c5")
    .struct("[x x x x x x x x]").arp("0 1 2 3 2 1 2 3")
    .sound("pluck").gate(.55).release(.25).hpf(400)
    .lpf(perlin.seed(3).range(3600, 6800)).velocity("1 .5 .7 .45 .85 .5 .65 .45").gain(0.3),
  0.011, 0.16, 1.31)).delay(.24).delaysync(3 / 8).delayfeedback(.32).room(.34).pan(.44);

// Sub: the engine, one note a bar, felt rather than heard.
const sub = feel(
  chord(changes).rootNotes(2).struct("x@6 ~").sound("sub")
    .adsr(0.08, 0.5, 0.9, 0.7).gate(1).velocity(".9 1").gain(0.27),
  0.01, 0.1, 0.97).duck(0.16, 0.3);

// Rim and shaker: a brushed pattern that leans back on the four.
const rim = feel(
  stack(
    sound("<~ rimclick ~ ~> <~ rimclick ~ [~ rimclick]>").velocity("~ .8 ~ .65")
      .hpf(380).lpf(7000).gain(0.5),
    sound("[shaker ~ shaker ~ shaker ~ shaker shaker]*1").velocity(".55 .7 .5 .8")
      .hpf(2600).lpf(14000).gain(0.4),
  ),
  0.013, 0.18, 1.47).speed(rand.seed(2.07).range(0.97, 1.03)).pan(.4)
  .room(.2).during("8-38");

// A quiet hat off to the side: straight eighths, the pulse you feel rather than hear.
const tick = feel(
  sound("[hh:2 ~ hh:2 ~ hh:3 ~ hh:2 ~]*1").velocity(".3 .4 .32 .44")
    .hpf(5800).lpf(15200).gain(0.42),
  0.02, 0.3, 1.83).pan(rand.seed(2.43).range(.64, .78)).room(.24).during("16-38");

// Kalimba: the tune. Six notes, played twice, the second time an answer.
const tune = hall(feel(
  note(`<[~ f5 g5 bb5@2] [~@2 d5 f5 g5@2] [~ bb5 c6 d6@2] [~@2 c6 bb5 g5]>`)
    .during("16-36").sound("kalimba_tanzania").gate(.8).release(.4)
    .hpf(420).lpf(8200).velocity("1 .8 .9 .72").gain(0.34),
  0.014, 0.16, 2.19)).delay(.22).delaysync(3 / 8).delayfeedback(.34).room(.44).pan(.58);

// Sparkle: a glass note in the last third, high and far away.
const sparkle = hall(feel(
  note(`<~ f6 ~ d6> <~ bb5 ~ c6>`).during("28-38").sound("glass")
    .gate(.4).release(.9).hpf(1600).lpf(13000)
    .velocity(".6 .75 .55 .7").gain(0.2),
  0.02, 0.28, 2.53)).delay(.3).delaysync(3 / 4).delayfeedback(.42).room(.5).pan(.7);

// Water: white noise above 6 kHz, moving slowly, and a little crackle under it.
const water = feel(
  stack(
    sound("white*4").hpf(perlin.seed(7).range(6200, 7400)).lpf(13200)
      .gain(perlin.seed(8).range(0.1, 0.15)),
    sound("[~ ~ crackle ~ ~ crackle ~ ~]*1").hpf(900).lpf(7000).gain(0.12),
  ),
  0.03, 0.3, 2.87).pan(sine.slow(22).range(.34, .66));

export default song(
  { title: "Ferry Lantern", bpm: 84, bars: 42, seed: 63, each: hall, master },
  {
    pad,
    pluck,
    sub,
    water,
    0.25: { rim },
    0.4: { tick, tune },
    0.55: { sparkle },
  },
);
