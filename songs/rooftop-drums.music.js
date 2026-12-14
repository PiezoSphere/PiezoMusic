// Rooftop Drums — festive, A major, 118 bpm, 52 bars (106 s).
//
// A party on a roof: a shaker and a tambourine-ish hi-hat doing the work, a low drum on the
// pulse, a rounded synth bass, and a two-bar bell hook that everyone can hum. The middle
// section drops to hand drums alone, which is where the syncopation gets to breathe.
// Sections: 0-10 drums and bass, 10-22 the bell hook, 22-30 drums alone, 30-46 everything
// with claps and marimba, 46-52 out.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.08, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(2).roomlp(5200).roomdim(2000).roompredelay(0.018);
const comp = { threshold: -19, ratio: 2.8, attack: 0.011, release: 0.14, makeup: 3.4 };
const master = { gain: 2.75, ceiling: -2.6, compressor: comp };

const changes = "<A6 F#m7 D6 E7>";

const low = feel(
  stack(
    sound("tom(4,16) ~").velocity(".95 .8").hpf(55).lpf(3200).gain(0.42),
    sound("kick@3 ~ kick@2 ~").velocity("1 .85").lpf(2400).gain(0.26),
  ),
  0.006, 0.1, 1.21);
const hand = feel(
  stack(
    sound("mt(5,16)").velocity(".7 .88 .6").hpf(150).lpf(7400).gain(0.3),
    sound("cb(3,8)").velocity(".55 .7").hpf(80).lpf(4400).gain(0.22),
  ),
  0.008, 0.12, 1.47).pan(.36).room(.18);
const shaker = feel(
  stack(
    sound("[shaker shaker ~ shaker shaker ~ shaker shaker]*1").velocity(".6 .86 .55 .8")
      .hpf(2900).lpf(15000).gain(0.32),
    sound("[hh:1 ~ hh:4 hh:2 ~ hh:3 ~]*1").velocity(".3 .48 .4").hpf(6600).lpf(15800).gain(0.34),
  ),
  0.01, 0.16, 1.61).pan(rand.seed(2.61).range(.58, .74)).room(.16);

// The bell hook: two bars, four notes, and it repeats for the length of the track.
const bells = hall(feel(
  note(`<[e6 ~ c#6 a5 c#6 ~ e6 ~] [b5 ~ f#5 d5 f#5 ~ b5 ~]>`).during("10-22 30-50")
    .sound("bell").gate(.35).release(.5).hpf(1350).lpf(14800)
    .velocity("1 .82 .9 .75").gain(0.24),
  0.008, 0.12, 1.73)).delay(.2).delaysync(3 / 8).delayfeedback(.26).room(.3).pan(.56);

// Marimba: the hook's answer, lower, on the off-beats.
const marimba = hall(feel(
  note(`<[~ e5 ~ c#5 a4 ~ c#5 ~] [~ d5 ~ b4 f#4 ~ b4 ~]>`).during("30-48")
    .sound("marimba").gate(.65).release(.28).hpf(320).lpf(9000)
    .velocity(".85 1 .8").gain(0.26),
  0.011, 0.16, 2.19)).delay(.22).delaysync(3 / 8).delayfeedback(.28).room(.34).pan(.44);

// Bass: rounded, syncopated, and always behind the drum.
const bass = feel(
  chord(changes).rootNotes(2).struct("<x ~ x x ~ x ~ x> <x ~ x ~ x x ~ x>")
    .sound("bass").gate(.7).adsr(0.006, 0.16, 0.45, 0.06)
    .hpf(42).lpf(520).lpenv(1.5).velocity("1 .86 .93 .82").gain(0.3),
  0.005, 0.08, 0.97).duck(0.26, 0.13);

const claps = feel(
  stack(
    sound("<~ cp ~ ~ cp ~ ~ cp>").velocity("~ .82 ~ .78 ~ .86").hpf(650).lpf(9800).gain(0.26),
    sound("[~ rim ~ rim]*1").velocity("~ .8 ~ .88").hpf(480).lpf(8800).gain(0.26),
  ),
  0.01, 0.16, 2.53).pan(.56).room(.22).during("30-50");

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6200, 7300)).lpf(15100)
    .gain(perlin.seed(8).range(0.055, 0.085)),
  0.02, 0.2, 2.87).pan(sine.slow(10).range(.4, .6));

export default song(
  { title: "Rooftop Drums", bpm: 118, bars: 52, seed: 191, each: hall, master },
  {
    low,
    hand,
    shaker,
    bass,
    air,
    0.25: { bells },
    0.4: { marimba },
    0.55: { claps },
  },
);
