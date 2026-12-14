// Hill Repeat — workout, G minor, 128 bpm, 64 bars (120 s).
//
// The same hill, eight times: a four-on-the-floor kick, a rolling sixteenth bass that ducks
// under it, a plucked arpeggio that climbs the chord and comes back down, and a synth-brass
// stab that answers every fourth bar. The arc is trim: it keeps adding one layer at a time.
// Sections: 0-8 kick and hats, 8-20 the bass, 20-32 the arp, 32-44 the stabs, 44-56 the
// hook, 56-64 out.
import { chord, curve, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(1.8).roomlp(5600).roomdim(2400).roompredelay(0.014);
const comp = { threshold: -17, ratio: 3, attack: 0.01, release: 0.13, makeup: 3.5 };
const master = { gain: 2.95, ceiling: -2.6, compressor: comp };

const changes = "<Gm9 Eb Bb F>";
const open = curve([600, 1100, 2200, 3000, 3600, 2800, 3200]).slow(9);

const kick = feel(
  stack(
    sound("kickSynth*4").velocity("1 .9 1 .94").lpf(4000).gain(0.7),
    sound("kick*4").velocity(".4 .35 .4 .38").lpf(2600).gain(0.22),
  ),
  0.004, 0.06, 1.21);

const clap = feel(
  stack(
    sound("~ clap ~ clap:1").velocity("~ .88 ~ .92").hpf(520).lpf(9200).gain(0.4),
    sound("~ snap ~ snap").velocity("~ .55 ~ .6").hpf(900).lpf(8600).gain(0.18),
  ),
  0.005, 0.08, 1.47).pan(.52).room(.16);

const hats = feel(
  stack(
    sound("[hatSynth*2]*4").velocity(".45 .75 .5 .8 .55 .78").hpf(3400).lpf(15500).gain(0.32),
    sound("[hh:3 ~ hh:1 ~]*4").velocity(".28 .42").hpf(6900).lpf(15800).gain(0.32),
  ),
  0.006, 0.1, 1.61).pan(rand.seed(2.61).range(.56, .7)).room(.12);

const bass = feel(
  chord(changes).rootNotes(2).struct("[x ~ x x ~ x x ~ x ~ x x ~ x x ~]")
    .sound("bass").gate(.5).adsr(0.004, 0.09, 0.28, 0.04)
    .hpf(38).lpf(open).lpenv(2).velocity("1 .82 .92 .86").gain(0.44),
  0.004, 0.06, 0.97).duck(0.7, 0.11).during("8-64");

// The arp: plucked, six notes climbing the chord and back, one bar of each chord.
const arp = hall(feel(
  chord(changes).voicing("close").anchor("c5").struct("[x x x x x x x x]")
    .arp("0 1 2 3 2 1 2 3").sound("pluck")
    .gate(.45).release(.12).hpf(500).lpf(8600)
    .velocity("1 .7 .85 .65 .9 .7").gain(0.24),
  0.005, 0.08, 1.31)).duck(0.4, 0.1).delay(.18).delaysync(3 / 8).delayfeedback(.2)
  .room(.2).pan(.46).during("20-64");

// Stabs: synth brass, on the third beat of every fourth bar, wide.
const stabs = hall(feel(
  chord(changes).voicing("close").anchor("c5").struct("<[~ ~ x@2 ~] [~ ~ x@2 ~] [~ ~ x@2 ~] [~ ~ x@2 x@2]>")
    .sound("brassChord").adsr(0.01, 0.2, 0.3, 0.14).gate(.6)
    .hpf(420).lpf(6800).velocity(".9 1").gain(0.16),
  0.006, 0.1, 1.73)).duck(0.45, 0.1).room(.26).pan(.56).during("32-64");

// The hook: a square lead, four bars, played twice with the second one up an octave.
const hook = hall(feel(
  note(`<[g5 bb5 d6 bb5 g5 d5 g5 bb5] [eb5 g5 bb5 g5 eb5 bb4 eb5 g5]
  [f5 bb5 d6 bb5 f5 d5 f5 bb5] [f5 a5 c6 a5 f5 c5 f5 a5]>`).during("44-62")
    .sound("lead").gate(.65).release(.12).hpf(450).lpf(9000)
    .velocity("1 .82 .92 .86 .96 .82 .92 .86").gain(0.24),
  0.005, 0.08, 2.19)).delay(.2).delaysync(3 / 8).delayfeedback(.24).room(.24).pan(.6);

// A break with no kick: the arp, the pad and the hats left alone.
const breakPad = hall(
  chord(changes).voicing("rootless").anchor("c5").sound("supersaw").unison(6)
    .detune(0.13).spread(1).adsr(0.5, 0.7, 0.9, 1).gate(1.05).hpf(300).lpf(3800).gain(0.2),
).room(.42).pan(.5).during("44-48");
const crash = feel(
  sound("<crash!7 ~> <~ crash!7>").velocity(".65").hpf(1800).lpf(15500).gain(0.16),
  0.02, 0.2, 2.53).room(.38).pan(.62).during("20-21 44-45");

const air = feel(
  sound("white*4").hpf(perlin.seed(7).range(6400, 7400)).lpf(15000)
    .gain(perlin.seed(8).range(0.068, 0.105)),
  0.02, 0.2, 2.87).pan(sine.slow(8).range(.42, .58));

export default song(
  { title: "Hill Repeat", bpm: 128, bars: 64, seed: 167, each: hall, master },
  {
    kick,
    hats,
    air,
    0.25: { clap, bass },
    0.4: { arp },
    0.55: { stabs, crash },
    0.7: { hook, breakPad },
  },
);
