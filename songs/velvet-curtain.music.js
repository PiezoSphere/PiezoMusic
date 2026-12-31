// Velvet Curtain — romantic, E flat major, 74 bpm, 40 bars (130 s).
//
// The wide theatrical ballad: a brass-chord bed and warm strings under an eight-bar
// E-flat-major cycle
// (Ebmaj9–Cm9–Abmaj9–Bb7sus4–Gm7–Cm9–Fm9–Bb7b13).
// The grand piano sings long breathing phrases with suspensions and neighbour
// tones; a flowing harp arpeggio turns beneath, vibraphone answers in a
// different off-beat pattern, a soft bass pulse with a long sub holds the pit
// together, and the soft kick/rim/off-beat shaker leave room for the gong and
// cymbal swells. Glass, aura and halo keep the top open above 6 kHz.
// Sections: 0-4 overture (brass, pad, gong, aura/halo), 4-10 stage opens (broken
// grand, harp, bass and sub enter; soft kit at 8), 10-20 theme A in long
// phrases (vibes from 12), 20-24 vibes-and-harp interlude with a brass swell
// over the continuing comp and soft pulse, 24-34 theme B climax with the full
// ensemble, 34-37 hush (no kit, no bass or sub: grand, pad, brass, harp, aura, halo),
// 37-40 final cadence and turnaround back into the loop.
import { chord, note, perlin, rand, sine, song, sound, stack } from "walzerjs";

const phrase = (part, loosen, depth, seedOffset) =>
  part
    .swing(0.08, 4)
    .nudge(rand.seed(seedOffset).range(0, loosen))
    .accent(rand.seed(seedOffset + 0.37).range(1 - depth, 1));

const stage = (part) =>
  part.roomsize(4).roomlp(4000).roomdim(1200).roompredelay(0.034);

const dynamics = {
  threshold: -20.2,
  ratio: 2.95,
  attack: 0.022,
  release: 0.23,
  makeup: 3.6,
};
const master = { gain: 2.95, ceiling: -2.35, compressor: dynamics };

// Eight bars in E flat major: the curtain's changes.
const changes = "<Ebmaj9 Cm9 Abmaj9 Bb7sus4 Gm7 Cm9 Fm9 Bb7b13>";

// Brass bed: the theatre pit, filtered so it swells rather than blares.
const brass = stage(
  chord(changes)
    .voicing("close")
    .anchor("c4")
    .sound("brassChord")
    .adsr(1.45, 1.2, 0.85, 2.8)
    .gate(1.06)
    .hpf(170)
    .lpf(perlin.seed(5).range(1300, 2450))
    .gain(0.14),
).room(0.5).pan(0.5);

// Body: a warm pad an octave lower, the velvet of the room.
const body = stage(
  chord(changes)
    .voicing("close")
    .anchor("c3")
    .sound("warmPad")
    .adsr(1.5, 1.2, 0.88, 2.6)
    .gate(1.06)
    .hpf(150)
    .lpf(1950)
    .chorus(0.17)
    .gain(0.12),
).room(0.46).pan(0.46);

// Grand comp: slow broken chords, three notes a bar.
const grandComp = stage(
  phrase(
    chord(changes)
      .voicing("rootless")
      .anchor("c5")
      .struct("<[x@2 ~ x x@2] [x ~ x@2 x@2]>")
      .arp("0 2 1")
      .sound("grand")
      .gate(1)
      .release(0.55)
      .hpf(160)
      .lpf(5400)
      .velocity(".72 .86 .68 .82 .76 .88")
      .gain(0.29),
    0.012,
    0.18,
    0.31,
  ),
).room(0.36).pan(0.44).during("4-40");

// Theme A: long breathing grand phrases, chord index 0..7 (bars 10-20).
// Held notes, neighbour tones and 4-3 suspensions across every bar line.
const themeA = stage(
  phrase(
    note(`<[bb4@3 eb5@5 g5@4 f5@2 eb5@4]
      [~ eb5@4 g5@4 bb5@6 ab5@2]
      [ab5@5 g5@2 f5@2 eb5@6]
      [f5@4 bb5@4 ab5@3 g5@2 f5@3]
      [~ d5@4 g5@5 bb5@5 a5@2]
      [bb5@4 c6@3 bb5@2 ab5@4 g5@5]
      [ab5@4 g5@2 f5@2 c5@4 f5@4]
      [~ bb5@4 g5@4 eb5@4 db5@4]>`)
      .during("10-20")
      .sound("grand")
      .gate(0.98)
      .release(0.45)
      .hpf(220)
      .lpf(7000)
      .velocity("1 .82 .95 .86 .98 .84 .94 .88 .97 .86")
      .gain(0.48),
    0.014,
    0.16,
    1.59,
  ),
)
  .delay(0.19)
  .delaysync(3 / 8)
  .delayfeedback(0.22)
  .room(0.42)
  .pan(0.58);

// Theme B: the climax, chord index 0..7 (bars 24-34), high and open.
const themeB = stage(
  phrase(
    note(`<[eb6@6 d6@2 c6@4 bb5@4]
      [c6@4 eb6@4 d6@3 c6@2 bb5@3]
      [ab5@4 c6@4 eb6@4 db6@4]
      [bb5@6 ab5@3 g5@3 f5@4]
      [g5@5 bb5@3 d6@6 c6@2]
      [c6@4 eb6@4 d6@3 c6@2 bb5@3]
      [ab5@4 c6@4 eb6@6 db6@2]
      [bb5@4 db6@4 c6@3 bb5@2 ab5@3]>`)
      .during("24-34")
      .sound("grand")
      .gate(0.98)
      .release(0.45)
      .hpf(230)
      .lpf(7200)
      .velocity("1 .84 .96 .88 .99 .84 .96 .88 .98 .86")
      .gain(0.52),
    0.014,
    0.16,
    1.71,
  ),
)
  .delay(0.19)
  .delaysync(3 / 8)
  .delayfeedback(0.24)
  .room(0.44)
  .pan(0.58);

// Hush: three bars of quiet grand breathing while the kit and bass rest.
const hush = stage(
  phrase(
    note(`<~
      ~
      [~ c6@5 ab5@5 eb5@6]
      [~ bb5@5 g5@5 f5@6]
      [~ d5@5 g5@5 bb5@6]
      ~
      ~
      ~>`)
      .during("34-37")
      .sound("grand")
      .gate(0.98)
      .release(0.85)
      .hpf(180)
      .lpf(5600)
      .velocity("1 .8 .86 .74 .82 .7")
      .gain(0.35),
    0.018,
    0.18,
    2.13,
  ),
).room(0.48).pan(0.5);

// Final cadence: three bars that turn the harmony back to the top of the loop.
const cadence = stage(
  phrase(
    note(`<~
      ~
      ~
      ~
      ~
      [~ eb6@4 d6@4 c6@4 bb5@4]
      [~ ab5@5 c6@3 eb6@6 db6@2]
      [~ bb5@6 ab5@3 g5@3 f5@4]>`)
      .during("37-40")
      .sound("grand")
      .gate(0.98)
      .release(0.5)
      .hpf(220)
      .lpf(7000)
      .velocity("1 .82 .94 .86 .98 .8")
      .gain(0.46),
    0.014,
    0.16,
    1.79,
  ),
)
  .delay(0.18)
  .delaysync(3 / 8)
  .delayfeedback(0.22)
  .room(0.42)
  .pan(0.56);

// Harp arpeggio: a flowing figure from bar 4 to the loop end.
const harp = stage(
  phrase(
    chord(changes)
      .voicing("rootless")
      .anchor("c5")
      .struct("<[x x ~ x x x ~ x] [x ~ x x x ~ x x]>")
      .arp("0 1 2 3 2 1")
      .sound("harp")
      .gate(0.6)
      .release(0.34)
      .hpf(380)
      .lpf(10500)
      .velocity("1 .55 .72 .5 .86 .55")
      .gain(0.21),
    0.012,
    0.18,
    1.33,
  ),
)
  .delay(0.24)
  .delaysync(3 / 8)
  .delayfeedback(0.32)
  .room(0.42)
  .pan(0.64)
  .during("4-40");

// Vibes counter: an off-beat answer phrase, chord index 0..7.
const vibes = stage(
  phrase(
    note(`<[~ g5 ~ ~ bb5 eb6 ~ ~]
      [~ eb6 ~ ~ c6 g5 ~ ~]
      [~ c6 ~ ~ ab5 eb6 ~ ~]
      [~ bb5 ~ ~ f5 g5 ~ ~]
      [~ d6 ~ ~ bb5 g5 ~ ~]
      [~ eb6 ~ ~ c6 bb5 ~ ~]
      [~ c6 ~ ~ ab5 f5 ~ ~]
      [~ db6 ~ ~ bb5 f5 ~ ~]>`)
      .during("12-34 37-40")
      .sound("vibraphone")
      .gate(0.8)
      .release(0.56)
      .hpf(480)
      .lpf(10500)
      .velocity(".8 .95 .7 .85 .78 .92")
      .gain(0.23),
    0.015,
    0.2,
    2.21,
  ),
)
  .delay(0.28)
  .delaysync(3 / 8)
  .delayfeedback(0.36)
  .room(0.46)
  .pan(0.68);

// Bass: a soft half-note pulse with one short pickup per bar.
const bass = phrase(
  chord(changes)
    .rootNotes(2)
    .struct("x@4 ~@2 x@2")
    .sound("bass")
    .gate(0.86)
    .adsr(0.01, 0.21, 0.58, 0.1)
    .hpf(34)
    .lpf(perlin.seed(4).range(350, 500))
    .lpenv(1.35)
    .velocity("1 .78")
    .gain(0.34),
  0.008,
  0.11,
  0.91,
)
  .duck(0.29, 0.2)
  .during("4-34 37-40");

// Sub: one long breath a bar, the floor of the pit.
const sub = phrase(
  chord(changes)
    .rootNotes(2)
    .struct("x@5 ~@3")
    .sound("sub")
    .adsr(0.11, 0.55, 0.9, 0.85)
    .gate(1)
    .velocity(".9 1")
    .gain(0.15),
  0.01,
  0.12,
  0.97,
)
  .duck(0.18, 0.3)
  .during("4-34 37-40");

// Soft pulse kit: quiet kick on one and four, a single rim on two,
// off-beat shaker and bright ticks. None of it sounds in the 34-37 hush.
const kick = phrase(
  sound("kickSoft ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ kickSoft ~ ~ ~")
    .lpf(1800)
    .velocity("1 .7")
    .gain(0.31),
  0.009,
  0.13,
  1.17,
).during("8-34 37-40");

const rim = phrase(
  sound("~ ~ rimclick ~ ~ ~ ~ ~")
    .velocity(".82")
    .hpf(400)
    .lpf(7000)
    .gain(0.38),
  0.013,
  0.2,
  1.43,
)
  .pan(0.44)
  .room(0.24)
  .during("8-34 37-40");

const shaker = phrase(
  stack(
    sound("~ shaker ~ shaker ~ shaker ~ shaker")
      .velocity(".44 .58 .42 .62 .46 .6 .44 .58")
      .hpf(2400)
      .lpf(13400)
      .gain(0.31),
    sound("<[~ hh:4 ~ hh:2 ~ hh:3 ~ hh:1] [~ hh:1 ~ hh:4 ~ hh:2 ~ hh:3]>")
      .velocity("~ .4 ~ .36 ~ .42 ~ .34 ~ .38 ~ .4 ~ .36")
      .hpf(6500)
      .lpf(15600)
      .gain(0.34),
  ),
  0.019,
  0.25,
  1.63,
)
  .pan(rand.seed(2.27).range(0.58, 0.74))
  .room(0.24)
  .during("8-34 37-40");

// Glass: high sparkles in the second half.
const glass = stage(
  phrase(
    note(`<~ bb6 ~ g6> <~ eb6 ~ c6> <~ c7 ~ ab6> <~ f6 ~ d6>
      <~ d6 ~ bb5> <~ eb6 ~ g6> <~ c6 ~ ab5> <~ f6 ~ d6>`)
      .during("20-34 37-40")
      .sound("glass")
      .gate(0.35)
      .release(0.9)
      .hpf(1500)
      .lpf(13000)
      .velocity(".55 .7 .5 .65")
      .gain(0.14),
    0.02,
    0.28,
    2.47,
  ),
)
  .delay(0.32)
  .delaysync(3 / 4)
  .delayfeedback(0.42)
  .room(0.48)
  .pan(0.72);

// The curtain rises on a quiet gong; cymbal swells lift the three later entries.
const gong = sound("gong")
  .hpf(100)
  .lpf(4800)
  .gain(0.085)
  .room(0.55)
  .pan(0.5)
  .during("0-1 24-25");
const swell = sound("cymbalSwell")
  .hpf(1300)
  .gain(0.075)
  .room(0.55)
  .pan(0.6)
  .during("9-10 23-24 36-37");

const aura = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(5).detune(0.11).spread(0.9)
  .adsr(1.8, 1.2, 0.88, 2.8).gate(1.06).hpf(280)
  .lpf(perlin.seed(6).range(1200, 2300)).chorus(0.28)
  .gain(0.05).room(.5).pan(.56);

const halo = chord(changes).voicing("rootless").anchor("c6")
  .struct("<[~ x ~ ~ x ~ ~ ~] [~ ~ x ~ ~ x ~ ~]>").arp("0 2 1 3")
  .sound("sine").fm(1.7).fmh(3.01).fmattack(0.002).fmdecay(0.42).fmsustain(0.12)
  .adsr(0.009, 0.85, 0.06, 1.7).hpf(1700).lpf(perlin.seed(9).range(8000, 11000))
  .velocity(".62 .84 .7 .9").gain(0.06)
  .delay(0.3).delaysync(3 / 4).delayfeedback(0.36).room(.54).pan(.64);

const synth = chord(changes).voicing("rootless").anchor("c5")
  .struct("<[x@2 ~ x@2 ~ x@3 ~] [~ x@3 ~ x@2 x@2 ~]>").arp("2 3 2 1 0 1 2 3 2 1 0 1 2 1 3 2")
  .sound("warmPad").adsr(0.22, 0.45, 0.78, 0.85).gate(1.02)
  .hpf(340).lpf(perlin.seed(255).range(1900, 3400))
  .chorus(0.26).vib(4.8, 0.06)
  .velocity("1 .84 .92 .8").gain(0.115).room(0.48).pan(0.44)
  .during("4-40");

const strings = chord(changes).voicing("rootless").anchor("c5")
  .sound("supersaw").unison(4).detune(0.08).spread(0.8)
  .adsr(1.2, 0.9, 0.86, 1.8).gate(1.05).hpf(320)
  .lpf(perlin.seed(256).range(1400, 2600)).chorus(0.26)
  .gain(0.07).room(0.5).pan(0.52).during("10-37");

export default song(
  { title: "Velvet Curtain", bpm: 74, bars: 40, seed: 359, each: stage, master },
  {
    synth,
    strings,
    aura,
    halo,
    brass,
    body,
    gong,
    shaker,
    0.25: { grandComp, harp, bass, sub, kick, rim },
    0.4: { themeA, themeB, vibes, glass, swell },
    0.55: { hush, cadence },
  },
);
