// Rain on the Coromandel — chill, F major, 88 bpm, 48 bars (130.9 s).
//
// A rainy-window afternoon in F major: a lyrical grand-piano tune with passing tones over
// an eight-bar progression, a vibraphone counter-melody in the gaps, a soft keys comp and
// a glassy pluck arpeggio. The bass walks on eighths and the kit is a soft boom-bap with
// rimclick, shaker and bright hat/air above 6 kHz. Bars 32-40 are a true kickless break:
// kick, rim, shaker and bass all drop out, leaving pad, keys, arp and vibes before the
// full lift at 40 and a two-bar turnaround.
// Sections: 0-8 keys/pad/rain intro (arp at 4), 8-16 soft boom-bap + walking bass + arp,
// 16-24 grand-piano hook, 24-32 full band + vibes counter, 32-40 kickless/bassless break,
// 40-46 full lift (hook and vibes), 46-48 outro turnaround (no kick, pad/keys/arp; vibes end at 46).
import { chord, note, perlin, rand, saw, sine, song, sound, stack } from "walzerjs";

const feel = (p, t, v, o) =>
  p.swing(0.09, 4).nudge(rand.seed(o).range(0, t)).accent(rand.seed(o + 0.53).range(1 - v, 1));

const hall = (p) => p.roomsize(2.2).roomlp(3600).roomdim(1200).roompredelay(0.023);
const comp = { threshold: -18, ratio: 3.0, attack: 0.015, release: 0.18, makeup: 3.5 };
const master = { gain: 2.4, ceiling: -3.2, compressor: comp };

// F major, one chord a bar, eight bars round: the rainy-afternoon changes.
const changes = "<Fmaj7 Dm9 Gm9 C7sus4 Bbmaj7 Am7 Gm7 C7>";
const groove = "8-32 40-46";

// Keys: the rootless comp, two or three soft chords a bar, never filling the bar.
const keys = hall(feel(
  chord(changes).voicing("rootless").anchor("c5")
    .struct("<[x@2 ~ x ~ x@2 x] [x@2 x ~ x@2 ~ x] [~ x@2 x x@2 ~] [x@2 ~ x@2 x ~]>")
    .sound("keys").velocity(".85 1 .7 .9 .8").hpf(200).lpf(3800).gain(0.33),
  0.011, 0.16, 0.31)).room(.24).pan(.46);

// Pad: a warm body under the comp, so the quiet bars add up to a track.
const pad = hall(
  chord(changes).voicing("close").anchor("c4").sound("warmPad")
    .adsr(0.8, 0.8, 0.85, 1.6).gate(1.05).hpf(170).lpf(2300).gain(0.13),
).room(.42).pan(.52);

// Bass: eighth-note walk, root-third-fifth-seventh with rests, dropping out in the break.
const bass = feel(
  note(`<[f2 ~ a2 c3 ~ e3 c3 a2]
    [d2 ~ f2 a2 ~ c3 a2 f2]
    [g2 ~ bb2 d3 ~ f3 d3 bb2]
    [c2 ~ g2 c3 ~ e3 c3 g2]
    [bb2 ~ d3 f3 ~ a3 f3 d3]
    [a2 ~ c3 e3 ~ g3 e3 c3]
    [g2 ~ bb2 d3 ~ f3 d3 bb2]
    [c2 ~ g2 bb2 ~ c3 e3 g2]>`)
    .sound("bass").gate(0.72).adsr(0.008, 0.16, 0.52, 0.06)
    .hpf(34).lpf(perlin.seed(4).range(360, 520)).lpenv(1.5)
    .velocity("1 .82 .9 .84 .92 .86").gain(0.36),
  0.006, 0.1, 0.97).duck(.34, 0.16).during(groove);

// Pluck arpeggio: the voicing spread over the bar, climbing and coming back down.
const arp = hall(feel(
  chord(changes).voicing("close").anchor("c5").struct("[x ~ x x ~ x x ~]")
    .arp("0 1 2 3 2 1 2 3").sound("pluck")
    .gate(.5).release(.18).hpf(480).lpf(7600)
    .velocity("1 .55 .72 .5 .88 .55 .68 .5").gain(0.2),
  0.013, 0.18, 1.31)).delay(.24).delaysync(3 / 8).delayfeedback(.28).room(.3)
  .pan(.4).during("4-48");

// Grand piano hook: an eight-bar melody with passing 6ths, 9ths and 4ths, arriving at bar 16.
const hook = hall(feel(
  note(`<[a4 c5 d5 c5 a4@2 g4 a4]
    [f4 a4 c5 d5 c5@2 a4 f4]
    [g4 bb4 c5 d5 c5@2 bb4 g4]
    [g4 c5 d5 c5 g4@2 e4 g4]
    [d5 f5 g5 f5 d5@2 c5 d5]
    [e5 c5 a4 c5 d5@2 c5 a4]
    [bb4 d5 f5 d5 c5@2 bb4 g4]
    [g4 bb4 c5 d5 c5@2 bb4 g4]>`).during("16-32 40-46")
    .sound("grand").gate(.92).release(.22).hpf(300).lpf(6800)
    .velocity("1 .82 .94 .8 .9").gain(0.52),
  0.012, 0.15, 2.19)).delay(.2).delaysync(3 / 8).delayfeedback(.28)
  .room(.32).pan(.56);

// Vibraphone counter-melody: answers the hook in the gaps and carries the break.
const vibes = hall(feel(
  note(`<[~ c6 ~ a5 ~ ~ f5 ~]
    [~ d6 ~ c6 ~ ~ a5 ~]
    [~ d6 ~ bb5 ~ ~ g5 ~]
    [~ e6 ~ c6 ~ ~ g5 ~]
    [~ f6 ~ d6 ~ ~ bb5 ~]
    [~ e6 ~ c6 ~ ~ a5 ~]
    [~ d6 ~ bb5 ~ ~ g5 ~]
    [~ c6 ~ g5 ~ ~ e5 ~]>`).during("24-46")
    .sound("vibraphone").gate(.75).release(.5).hpf(500).lpf(10500)
    .velocity(".8 .95 .7 .85").gain(0.25),
  0.018, 0.22, 2.53)).delay(.28).delaysync(3 / 8).delayfeedback(.36)
  .room(.44).pan(.68);

// Drums: soft boom-bap kick, a rim answer on two and four, a 16th shaker, bright air.
const kick = feel(
  stack(
    sound("<[kickSoft ~ ~ kickSoft ~ ~ kickSoft ~] [kickSoft ~ ~ kickSoft ~ kickSoft ~ ~]>")
      .lpf(2150).velocity("1 .72 .8 .66").gain(0.44),
    sound("[~ ~ bd@2 ~ ~ ~ ~ ~]*1").hpf(40).lpf(620).gain(0.18),
  ),
  0.009, 0.12, 1.21).during(groove);

const rim = feel(
  stack(
    sound("<[~ rimclick ~ rimclick ~ ~ rimclick ~] [~ rimclick ~ rimclick ~ rimclick ~ ~]>")
      .velocity("~ .9 ~ .82 ~ .88 ~ .78").hpf(360).lpf(6800).gain(0.56),
    sound("<[~ ~ ~ clap ~ ~ ~ clap] [~ ~ ~ clap ~ ~ ~ clap]>")
      .velocity("~ ~ ~ .62").hpf(520).lpf(8600).gain(0.28),
  ),
  0.012, 0.16, 1.47).speed(rand.seed(3.07).range(0.98, 1.02)).pan(.44)
  .room(.2).during(groove);

const shaker = feel(
  sound("<[shaker ~ shaker shaker ~ shaker ~ shaker] [shaker ~ shaker ~ shaker shaker ~ shaker]>")
    .velocity(".55 .78 .5 .74 .58 .8 .52 .76").hpf(2500).lpf(13500).gain(0.4),
  0.015, 0.22, 1.61).pan(rand.seed(3.27).range(.58, .72)).room(.18)
  .during(groove);

// Bright eighth-note tick above 6 kHz and a slow noise band: the air on a phone speaker.
const air = feel(
  stack(
    sound("<[hh:4 ~ hh:2 ~ hh:3 ~ hh:1 ~] [hh:1 ~ hh:4 ~ hh:2 ~ hh:3 ~]>")
      .velocity(".32 .46 .34 .48 .3 .44 .36 .5").hpf(6800).lpf(15800).gain(0.42),
    sound("white*4").hpf(perlin.seed(7).range(6400, 7500)).lpf(14500)
      .gain(perlin.seed(8).range(0.05, 0.08)),
  ),
  0.02, 0.25, 2.87).pan(sine.slow(12).range(.4, .6)).during("4-48");

// The rain: a wide filtered-noise bed plus sparse crackle, under everything.
const rain = feel(
  stack(
    sound("white*8").hpf(perlin.seed(1).range(1500, 3300)).lpf(8600)
      .gain(perlin.seed(2).range(0.03, 0.06)),
    sound("[crackle ~ ~ crackle ~ crackle ~ ~]*2").hpf(900).lpf(8800).gain(0.14),
  ),
  0.03, 0.4, 2.71).pan(sine.slow(18).range(.3, .7));

// A quiet riser and soft crashes mark the break and the final lift.
const riser = sound("<~!7 white*8>").hpf(saw.exp(700, 9000)).gain(0.13)
  .during("31-32 39-40").pan(.5).room(.2);
const crash = feel(
  sound("<~!7 crash>").velocity(".6").hpf(1700).lpf(15600).gain(0.14),
  0.02, 0.2, 2.53).room(.4).pan(.62).during("24-25 40-41");

export default song(
  { title: "Rain on the Coromandel", bpm: 88, bars: 48, seed: 21, each: hall, master },
  {
    keys,
    pad,
    rain,
    air,
    bass,
    arp,
    kick,
    rim,
    shaker,
    0.25: { hook },
    0.4: { vibes },
    0.55: { riser, crash },
  },
);
