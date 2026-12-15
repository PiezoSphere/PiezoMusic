// Copper Kettle Hour — chill, G major, 80 bpm, 44 bars (132 s).
//
// A swung jazzy afternoon in G major over a four-bar turnaround: a keys (electric-piano
// preset) lead melody with blue neighbours, a kalimba answer in the gaps, a strict walking
// jazz bass playing root-3-5-7 in quarter notes, and a brushed kit of feathered kick, brush
// snare, swung shaker and bright ride tick. A quiet four-bar breakdown at 28-32 drops bass
// and drums to keys, pad, kalimba and vinyl; the full lift returns at 32-40 and a drums/
// bass-free outro at 40-44 loops back into the intro.
// Sections: 0-4 keys/pad/vinyl intro, 4-12 keys lead (walking bass + brushed kit),
// 12-20 kalimba answer (lead rests, same rhythm section), 20-28 full band (lead + kalimba),
// 28-32 quiet breakdown (no bass or drums), 32-40 final lift (lead + kalimba + rhythm),
// 40-44 outro (keys, pad, kalimba, vinyl; no bass or drums).
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const swingFeel = (p, t, v, o) =>
  p.swing(0.16, 4).nudge(rand.seed(o + 0.23).range(0, t)).accent(rand.seed(o + 0.67).range(1 - v, 1));

const room = (p) => p.roomsize(2.6).roomlp(4200).roomdim(1400).roompredelay(0.028);
const comp = { threshold: -20, ratio: 2.9, attack: 0.016, release: 0.19, makeup: 3.5 };
const master = { gain: 3.0, ceiling: -2.4, compressor: comp };

// G major, one chord a bar, four bars round: a compact jazz turnaround.
const changes = "<Gmaj7 Bm7 Am9 D7>";
const rhythmWindow = "4-28 32-40";

// Keys comp: short, low, two or three soft chords a bar with room to breathe.
const keys = room(swingFeel(
  chord(changes).voicing("rootless").anchor("c5")
    .struct("<[x@2 ~ x@2 ~ x] [~ x@2 x ~ x@2] [x ~ x@2 x@2 ~] [~ x@2 x@2 ~ x]>")
    .sound("keys").velocity(".8 .95 .7 .85 .88").hpf(220).lpf(3200).gain(0.3),
  0.011, 0.16, 0.31)).room(.28).pan(.44);

// Bed: a warm pad under everything, so the quiet bars add up to a track.
const bed = room(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(0.9, 0.9, 0.85, 1.7).gate(1.05).hpf(180).lpf(2300).gain(0.13),
).room(.4).pan(.5);

// Walking bass: strict quarter-note root-3-5-7, one chord a bar.
const bass = swingFeel(
  note(`<[g2 b2 d3 f#3] [b2 d3 f#3 a3] [a2 c3 e3 g3] [d2 f#2 a2 c3]>`)
    .sound("bass").gate(0.82).adsr(0.008, 0.18, 0.52, 0.08)
    .hpf(34).lpf(perlin.seed(4).range(360, 520)).lpenv(1.4)
    .velocity("1 .82 .9 .84").gain(0.36),
  0.006, 0.1, 0.97).duck(.3, 0.18).during(rhythmWindow);

// Lead: an eight-bar keys melody with neighbour tones, arriving at bar 4.
const lead = room(swingFeel(
  note(`<[g4 b4 d5 ~ c5 b4 ~ ~]
    [f#4 a4 b4 ~ d5 b4 ~ ~]
    [e4 g4 a4 c5 ~ b4 a4 ~]
    [d4 f#4 a4 ~ c5 ~ a4 ~]
    [d5 g5 ~ f#5 d5 b4 ~ ~]
    [b4 d5 f#5 ~ e5 d5 ~ ~]
    [c5 e5 g5 ~ e5 c5 a4 ~]
    [d5 f#5 a5 ~ g5 f#5 e5 d5]>`).during("4-12 20-28 32-40")
    .sound("keys").gate(0.78).release(0.24).hpf(380).lpf(5200)
    .velocity("1 .8 .92 .74 .88").gain(0.34),
  0.012, 0.16, 2.19)).delay(.18).delaysync(3 / 8).delayfeedback(.26)
  .room(.38).pan(.56);

// Kalimba answer: eighth-note fills in the gaps and a short tag in the outro.
const answer = room(swingFeel(
  note(`<[~ ~ b5 ~ g5 ~ ~ d5]
    [~ ~ d6 ~ b5 ~ ~ f#5]
    [~ ~ e5 ~ c6 ~ ~ a5]
    [~ ~ a5 ~ f#5 ~ ~ d5]
    [~ ~ d6 ~ b5 ~ ~ g5]
    [~ ~ f#5 ~ d6 ~ ~ a5]
    [~ ~ g5 ~ e5 ~ ~ c5]
    [~ ~ a5 ~ f#5 ~ ~ d5]>`).during("12-44")
    .sound("kalimba").gate(0.88).release(0.35).hpf(420).lpf(8800)
    .velocity("1 .8 .92 .72 .88").gain(0.35),
  0.014, 0.16, 2.53)).delay(.2).delaysync(3 / 8).delayfeedback(.3)
  .room(.4).pan(.52);

// Brushed kit: feathered kick, brush snare, swung shaker and a far ride tick.
const kick = swingFeel(
  sound("<[kickSoft ~ ~ ~ kickSoft ~ ~ ~] [kickSoft ~ ~ ~ kickSoft ~ ~ ~]>")
    .lpf(1900).velocity("1 .72 .8 .66").gain(0.36),
  0.008, 0.12, 1.21).during(rhythmWindow);

const brush = swingFeel(
  stack(
    sound("<[~ snareSoft ~ snareSoft ~ ~ snareSoft ~] [~ snareSoft ~ snareSoft ~ snareSoft ~ ~]>")
      .velocity("~ .8 ~ .72 ~ .76 ~").hpf(520).lpf(4600).gain(0.24),
    sound("<[~ ~ rimclick ~ rimclick ~ ~ rimclick] [~ rimclick ~ ~ rimclick ~ rimclick ~]>")
      .velocity("~ .6 ~ .52 ~ .56 ~").hpf(420).lpf(6000).gain(0.22),
  ),
  0.012, 0.18, 1.47).speed(rand.seed(3.07).range(0.97, 1.03)).pan(.42)
  .room(.2).during(rhythmWindow);

const shaker = swingFeel(
  sound("<[shaker ~ shaker ~ shaker ~ shaker shaker] [shaker ~ shaker shaker ~ shaker ~ shaker]>")
    .velocity(".55 .7 .5 .8 .52 .72").hpf(2600).lpf(14000).gain(0.34),
  0.013, 0.18, 1.61).pan(rand.seed(2.27).range(.58, .72)).room(.22)
  .during(rhythmWindow);

// Ride tick and hiss: the open window above 6 kHz.
const ride = swingFeel(
  stack(
    sound("<[~ hh:3 ~ hh:3 ~ hh:3 ~ hh:3] [~ hh:3 ~ hh:3 ~ hh:3 hh:3 ~]>")
      .velocity(".34 .46 .32 .44 .3 .42 .36 .48").hpf(6500).lpf(15500).gain(0.42),
    sound("white*4").hpf(perlin.seed(7).range(6200, 7400)).lpf(13800)
      .gain(perlin.seed(8).range(0.06, 0.095)),
  ),
  0.02, 0.28, 1.83).pan(rand.seed(2.43).range(.62, .76)).room(.28)
  .during(rhythmWindow);

// Vinyl and a thin wash, the afternoon room tone under everything.
const vinyl = swingFeel(
  stack(
    sound("[crackle ~ ~ crackle ~ ~ crackle ~]*2").hpf(760).lpf(7200).gain(0.13),
    sound("white*4").hpf(perlin.seed(5).range(1600, 3200)).lpf(9000)
      .gain(perlin.seed(6).range(0.02, 0.045)),
    sound("white*4").hpf(perlin.seed(9).range(6400, 7500)).lpf(14200)
      .gain(perlin.seed(10).range(0.045, 0.075)),
  ),
  0.03, 0.4, 2.71).pan(sine.slow(20).range(.3, .7));

// A soft crash marks the final lift.
const crash = swingFeel(
  sound("<~!7 crash>").velocity(".55").hpf(1700).lpf(15600).gain(0.12),
  0.02, 0.2, 2.53).room(.4).pan(.62).during("32-33");

export default song(
  { title: "Copper Kettle Hour", bpm: 80, bars: 44, seed: 57, each: room, master },
  {
    keys,
    bed,
    vinyl,
    bass,
    kick,
    brush,
    shaker,
    ride,
    0.25: { lead },
    0.4: { answer },
    0.55: { crash },
  },
);
