// The post-render check gate: is the mp3 the file the song asks for?
//
//   node tools/music/check.mjs --all
//   node tools/music/check.mjs rain-on-the-coromandel
//   node tools/music/check.mjs --all --json
//
// For each song it compiles the score (for `bars` and `bpm`), then asserts:
//
//   - duration matches bars × 240 / bpm within one mp3 frame (1152 samples);
//   - the audio is 48 kHz stereo and the bitrate is 128 kbps (±2%);
//   - the file size is within ±2% of duration × 16000 bytes (128 kbps CBR);
//   - the wrapped WAV the renderer left in vendor/walzer/artifacts/wrapped/ has
//     exactly the loop's frames, a peak of at most −0.3 dBFS and no full-scale samples;
//   - the loop seam is no louder than the music around it (a click fails);
//   - the encoded mp3 is −14 LUFS integrated (±0.7) and its true peak is at most
//     −1.0 dBTP, both measured on the decoded file, because that is what a phone plays
//     and what the loudness spread of the five M1 tracks (1.9 dB) was about.
//
// The WAV is what the peak is measured on: LAME's output can overshoot on decode, so the
// encoder is not the place to look for a clip. `render.mjs` writes that WAV; `check.mjs`
// fails with a clear message when it is missing.
import { existsSync, readFileSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { checkSongFile } from "./licence.mjs";
import { LOUDNESS, measure as measureLoudness } from "./lib/loudness.mjs";
import { mp3Path, songPath, songSlugs, wrappedPath } from "./lib/paths.mjs";
import { measure, readWav, seamStep, toDbFS } from "./lib/wav.mjs";

/** One mp3 frame at 48 kHz: the finest a duration can be stated in a frame-based format. */
export const MP3_FRAME_SECONDS = 1152 / 48000;
export const LIMITS = Object.freeze({
  durationSeconds: MP3_FRAME_SECONDS,
  sizeFraction: 0.02,
  bitrateFraction: 0.02,
  peakDbFS: -0.3,
  /** A seam louder than this share of full scale is a click, whatever the music does. */
  seamAmplitude: 0.25,
  /** Integrated loudness every shipped mp3 sits at, and how far it may stray. */
  lufs: LOUDNESS.integrated,
  lufsTolerance: LOUDNESS.tolerance,
  /** The highest true peak a decoded mp3 may reach. */
  truePeakDb: LOUDNESS.truePeak,
});

function ffprobe(file) {
  const result = spawnSync(
    "ffprobe",
    ["-v", "error", "-show_streams", "-show_format", "-of", "json", file],
    { encoding: "utf8" },
  );
  if (result.status !== 0) throw new Error(`ffprobe failed: ${result.stderr.trim()}`);
  return JSON.parse(result.stdout);
}

/** The audio half of the check: the mp3's container facts against the score. */
export function checkEncode(probe, { seconds, bytes }) {
  const problems = [];
  const audio = probe.streams?.find((stream) => stream.codec_type === "audio");
  if (!audio) return { problems: ["no audio stream"], facts: {} };
  const duration = Number(probe.format?.duration ?? NaN);
  const sampleRate = Number(audio.sample_rate);
  const channels = audio.channels;
  const bitRate = Number(probe.format?.bit_rate ?? NaN);

  if (!(Math.abs(duration - seconds) <= LIMITS.durationSeconds))
    problems.push(
      `duration ${duration.toFixed(4)} s is not the score's ${seconds.toFixed(4)} s ` +
        `(tolerance ${LIMITS.durationSeconds.toFixed(4)} s)`,
    );
  if (sampleRate !== 48000) problems.push(`sample rate ${sampleRate} Hz, expected 48000`);
  if (channels !== 2) problems.push(`${channels} channel(s), expected 2`);
  if (!(Math.abs(bitRate - 128000) <= 128000 * LIMITS.bitrateFraction))
    problems.push(`bitrate ${bitRate} bps, expected 128000 ±2%`);
  const expectedBytes = duration * 16000;
  if (!(Math.abs(bytes - expectedBytes) <= expectedBytes * LIMITS.sizeFraction))
    problems.push(
      `${bytes} bytes is not ${Math.round(expectedBytes)} ±2% (128 kbps × ${duration.toFixed(2)} s)`,
    );
  return {
    problems,
    facts: { duration, sampleRate, channels, bitRate, bytes },
  };
}

/** The audio half of the check: the wrapped WAV's samples. */
export function checkSamples(wav, { seconds, rate }) {
  const problems = [];
  const stats = measure(wav.samples);
  const frames = Math.floor(wav.samples.length / wav.channels);
  const expected = Math.round(seconds * wav.rate);
  if (wav.rate !== rate) problems.push(`WAV is ${wav.rate} Hz, expected ${rate}`);
  if (Math.abs(frames - expected) > 1)
    problems.push(`WAV is ${frames} frames, expected ${expected} (${seconds.toFixed(3)} s)`);
  if (stats.peakDb > LIMITS.peakDbFS)
    problems.push(`peak ${stats.peakDb.toFixed(2)} dBFS is over ${LIMITS.peakDbFS} dBFS`);
  if (stats.clipped > 0) problems.push(`${stats.clipped} full-scale sample(s): the render clips`);
  if (stats.nan > 0) problems.push(`${stats.nan} non-finite sample(s)`);
  const seam = seamStep(wav.samples, wav.channels);
  if (seam.seam > LIMITS.seamAmplitude)
    problems.push(
      `the loop seam steps ${(seam.seam * 100).toFixed(1)}% of full scale (${seam.ratio.toFixed(1)}× the ` +
        `music inside it): the wrap clicks`,
    );
  return {
    problems,
    facts: {
      frames,
      peakDb: stats.peakDb,
      rmsDb: stats.rmsDb,
      crest: stats.crest,
      dc: stats.dc,
      clipped: stats.clipped,
      seam: seam.seam,
      seamRatio: seam.ratio,
      expectedFrames: expected,
    },
  };
}

/** The loudness half of the check: the decoded mp3 against the catalog's contract. */
export function checkLoudness(file) {
  const problems = [];
  let facts = {};
  try {
    const measured = measureLoudness(file);
    facts = { lufs: measured.integrated, lra: measured.range, truePeak: measured.truePeak };
    if (Math.abs(measured.integrated - LIMITS.lufs) > LIMITS.lufsTolerance)
      problems.push(
        `integrated loudness ${measured.integrated.toFixed(2)} LUFS is outside ` +
          `${LIMITS.lufs} ±${LIMITS.lufsTolerance} LUFS`,
      );
    if (measured.truePeak > LIMITS.truePeakDb)
      problems.push(`true peak ${measured.truePeak.toFixed(2)} dBTP is over ${LIMITS.truePeakDb} dBTP`);
  } catch (error) {
    problems.push(String(error instanceof Error ? error.message : error));
  }
  return { problems, facts };
}

/** Everything the gate knows about one song. */
export function checkSong(slug) {
  const file = songPath(slug);
  const mp3 = mp3Path(slug);
  const wavFile = wrappedPath(slug);
  const gate = checkSongFile(file);
  if (!gate.ok)
    return { slug, ok: false, stage: "licence", problems: gate.problems, facts: {} };
  const { seconds, bars, bpm } = gate.score;
  if (!existsSync(mp3))
    return {
      slug,
      ok: false,
      stage: "mp3",
      problems: [`no ${mp3}: run \`node tools/music/render.mjs ${slug}\` first`],
      facts: { seconds, bars, bpm },
    };
  if (!existsSync(wavFile))
    return {
      slug,
      ok: false,
      stage: "wav",
      problems: [
        `no ${wavFile}: the peak is measured on the wrapped WAV, so render again ` +
          `(\`node tools/music/render.mjs ${slug}\`)`,
      ],
      facts: { seconds, bars, bpm },
    };

  const probe = ffprobe(mp3);
  const bytes = statSync(mp3).size;
  const encode = checkEncode(probe, { seconds, bytes });
  const samples = checkSamples(readWav(readFileSync(wavFile)), { seconds, rate: 48000 });
  const loudness = checkLoudness(mp3);
  return {
    slug,
    ok:
      encode.problems.length === 0 &&
      samples.problems.length === 0 &&
      loudness.problems.length === 0,
    stage: "done",
    problems: [...encode.problems, ...samples.problems, ...loudness.problems],
    facts: {
      bars,
      bpm,
      seconds,
      ...encode.facts,
      ...samples.facts,
      ...loudness.facts,
      licences: gate.licences,
      assets: gate.assets,
    },
  };
}

const isMain = process.argv[1] !== undefined && import.meta.url === (await import("node:url")).pathToFileURL(process.argv[1]).href;

if (isMain) {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const all = args.includes("--all");
  const slugs = args.filter((arg) => !arg.startsWith("--"));
  const unknown = args.filter((arg) => arg.startsWith("--") && !["--all", "--json"].includes(arg));
  if (unknown.length || (!all && !slugs.length)) {
    console.error("usage: node tools/music/check.mjs <slug> [<slug> …] | --all [--json]");
    process.exit(2);
  }
  const results = (all ? songSlugs() : slugs).map((slug) => checkSong(slug));
  if (json) console.log(JSON.stringify({ ok: results.every((r) => r.ok), results }, null, 2));
  else {
    const pad = (value, width) => String(value).padEnd(width);
    const num = (value, digits) => (Number.isFinite(value) ? value.toFixed(digits) : "—");
    console.log(
      `${pad("song", 28)}${pad("bars@bpm", 11)}${pad("mp3 s", 8)}${pad("size kB", 8)}` +
        `${pad("bitrate", 8)}${pad("peak dBFS", 10)}${pad("LUFS", 7)}${pad("dBTP", 7)}` +
        `${pad("seam×", 6)}verdict`,
    );
    for (const result of results) {
      const f = result.facts ?? {};
      console.log(
        `${pad(result.slug, 28)}${pad(`${f.bars ?? "—"}@${f.bpm ?? "—"}`, 11)}` +
          `${pad(num(f.duration, 3), 8)}${pad(f.bytes ? (f.bytes / 1024).toFixed(0) : "—", 8)}` +
          `${pad(f.bitRate ? `${Math.round(f.bitRate / 1000)}k` : "—", 8)}` +
          `${pad(num(f.peakDb, 2), 10)}${pad(num(f.lufs, 1), 7)}${pad(num(f.truePeak, 1), 7)}` +
          `${pad(num(f.seamRatio, 1), 6)}` +
          `${result.ok ? "pass" : `FAIL (${result.stage})`}`,
      );
      for (const problem of result.problems) console.log(`    - ${problem}`);
    }
    console.log(
      `\nlimits: duration ±${LIMITS.durationSeconds.toFixed(4)} s (one mp3 frame), size ±2%, ` +
        `bitrate 128 kbps ±2%, peak ≤ ${LIMITS.peakDbFS} dBFS, no clipping, seam ≤ ` +
        `${(LIMITS.seamAmplitude * 100).toFixed(0)}% of full scale, ` +
        `${LIMITS.lufs} ±${LIMITS.lufsTolerance} LUFS, true peak ≤ ${LIMITS.truePeakDb} dBTP`,
    );
  }
  process.exit(results.every((r) => r.ok) ? 0 : 1);
}
