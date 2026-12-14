// Loudness: measure a file with ffmpeg's EBU R128 meter, and normalise the wrapped loop to
// the catalog's one target before it is encoded (ADR-002, SPEC §7).
//
// Two numbers matter, and they fight each other:
//
//   - integrated loudness (LUFS): every track ships at -14 LUFS ±0.7, so a listener who
//     taps "next" does not reach for the volume. The five M1 tracks were measured -13.8 to
//     -16.1: a 1.9 dB spread, and `slow-current` sounded dull next to the rest.
//   - true peak (dBTP): ≤ -1.0, so the mp3 does not clip on a phone's decoder. The peak is
//     measured on the *decoded mp3*, not on the WAV: LAME overshoots on bright material, so
//     a WAV at -1.0 dBFS decodes at up to +2.8 dBTP. That overshoot is why normalising is a
//     loop (encode → measure → correct) rather than one multiply.
//
// The chain is a measured gain plus a lookahead limiter at 4× the sample rate, so the limit
// is on the true peak and not on sample points. `latency=true` compensates the limiter's
// lookahead, so the file stays frame-exact: the loop still starts on its first sample.
//
// A song should arrive here with a crest factor (true peak − integrated) of about 11-13 dB:
// then the gain is small, the limiter barely touches it and the decoded true peak sits well
// under -1.0 dBTP on its own. A song with a crest of 17 dB needs 4-5 dB of limiting to reach
// -14 LUFS *and* stay under -1.0 dBTP, which is audible — `normalise` reports how much it
// had to act (`limitedDb`) so the mix, not the master bus, can be fixed.
//
// Nothing here reads or writes the song: `normalise` takes the wrapped WAV, writes one mp3
// and reports what it had to do. `render.mjs` calls it; `check.mjs` calls `measure` and
// judges the result.
import { spawnSync } from "node:child_process";
import { renameSync, rmSync } from "node:fs";

const FFMPEG = process.env.FFMPEG ?? "ffmpeg";

/** The catalog's loudness contract (see `LIMITS` in check.mjs). */
export const LOUDNESS = Object.freeze({
  /** Integrated loudness every track is normalised to. */
  integrated: -14,
  /** How far a track may sit from it, either way. */
  tolerance: 0.7,
  /** Highest true peak allowed on the decoded mp3. */
  truePeak: -1.0,
});

const round = (value, digits = 2) => Number(value.toFixed(digits));
/** dBFS ceiling as the linear amplitude ffmpeg's alimiter wants. */
export const amplitude = (db) => 10 ** (db / 20);

function ffmpeg(args) {
  return spawnSync(FFMPEG, ["-hide_banner", "-nostats", ...args], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
}

/**
 * Integrated loudness, loudness range and true peak of any file ffmpeg can decode.
 *
 * @param {string} file
 * @returns {{integrated: number, range: number, truePeak: number}}
 */
export function measure(file) {
  const run = ffmpeg(["-i", file, "-af", "ebur128=peak=true", "-f", "null", "-"]);
  const log = `${run.stdout ?? ""}${run.stderr ?? ""}`;
  // Only the summary at the end counts; the running lines carry the same labels.
  const summary = log.slice(log.lastIndexOf("Integrated loudness:"));
  const pick = (pattern) => {
    const match = pattern.exec(summary);
    // Silence has no loudness at all: ffmpeg prints the whole per-frame meter and
    // then a -inf integrated value. Ten kilobytes of meter in an exception message
    // hides the actual finding, so the last few lines are what gets quoted.
    if (!match)
      throw new Error(
        `could not read the loudness of ${file}: ${String(run.stderr ?? "").trim().split("\n").slice(-4).join(" / ")}`,
      );
    const value = Number(match[1]);
    if (!Number.isFinite(value))
      throw new Error(`${file} has no measurable loudness (${match[0]}): it is silent or empty`);
    return value;
  };
  return {
    integrated: pick(/I:\s+(-?[\d.]+) LUFS/),
    range: pick(/LRA:\s+(-?[\d.]+) LU/),
    truePeak: pick(/Peak:\s+(-?[\d.]+) dBFS/),
  };
}

/** The normaliser's filter graph: gain, then a true-peak limit at 4× the rate. */
export function chain({ gainDb, ceilingDb }) {
  return [
    `volume=${gainDb.toFixed(2)}dB`,
    // 128 kbps mp3 has no content above ~16 kHz anyway (LAME lowpasses it), and leaving
    // bright noise up there is what makes the decoder ring past full scale on a phone.
    "lowpass=f=16500:poles=2",
    "aresample=192000:resampler=soxr:precision=28",
    `alimiter=limit=${amplitude(ceilingDb).toFixed(6)}:attack=5:release=50:level=false:latency=true`,
    "aresample=48000:resampler=soxr:precision=28",
  ].join(",");
}

function encode({ wav, out, gainDb, ceilingDb }) {
  return ffmpeg([
    "-y", "-loglevel", "error",
    "-i", wav,
    "-af", chain({ gainDb, ceilingDb }),
    // -f mp3 because the staging name carries no extension; without it ffmpeg
    // would have to guess the container from the path.
    "-f", "mp3", "-c:a", "libmp3lame", "-b:a", "128k",
    "-joint_stereo", "1", "-write_xing", "1",
    "-map_metadata", "-1", "-id3v2_version", "0",
    out,
  ]);
}

/**
 * Normalises the wrapped loop to `LOUDNESS.integrated` and encodes the mp3.
 *
 * Two phases, because the two corrections are not independent: the gain chases the loudness
 * with the ceiling held still, then the ceiling chases the decoded true peak with the gain
 * held still. Two rounds of that is usually enough; every pass costs one encode and one
 * measurement (about a second per minute of audio).
 *
 * @param {object} options
 * @param {string} options.wav        the wrapped WAV to master
 * @param {string} options.out        the mp3 to write
 * @param {number} [options.target]   integrated loudness, default -14
 * @param {number} [options.truePeak] true-peak ceiling on the decoded mp3, default -1.0
 * @param {number} [options.passes]   the most encodes to try, default 6
 * @returns {{gainDb: number, ceilingDb: number, passes: number, limitedDb: number,
 *            crestDb: number, source: {integrated: number, truePeak: number},
 *            integrated: number, range: number, truePeak: number, ok: boolean,
 *            problems: string[]}}
 */
export function normalise({
  wav,
  out,
  target = LOUDNESS.integrated,
  truePeak = LOUDNESS.truePeak,
  passes = 6,
}) {
  const source = measure(wav);
  const clearance = 0.15; // how far under the ceiling the decoded peak should land
  let gainDb = round(target - source.integrated);
  let ceilingDb = round(truePeak - 0.3);
  let result = null;
  let pass = 0;

  // Every pass encodes to a staging file, and `out` is only replaced once the last pass has
  // met the contract. Encoding straight onto `out` meant a re-render that missed the target
  // destroyed the previously good shipped mp3 and then returned ok:false about the corpse.
  // No .mp3 in the staging name on purpose: the publishing step is `for f in
  // audio-out/*.mp3`, and a leaked staging file must not be uploadable.
  const staging = `${out}.tmp-${process.pid}.part`;
  const discard = () => rmSync(staging, { force: true });
  const fail = (extra) => {
    discard();
    return {
      gainDb,
      ceilingDb,
      passes: pass + 1,
      limitedDb: 0,
      crestDb: round(source.truePeak - source.integrated, 1),
      source,
      integrated: NaN,
      range: NaN,
      truePeak: NaN,
      ok: false,
      ...extra,
    };
  };

  for (; pass < passes; pass++) {
    const run = encode({ wav, out: staging, gainDb, ceilingDb });
    if (run.status !== 0)
      return fail({ problems: [`ffmpeg exited ${run.status}`, (run.stderr ?? "").trim()] });

    result = measure(staging);
    const lufsError = target - result.integrated; // positive: too quiet
    const peakError = result.truePeak - truePeak; // positive: too loud
    if (Math.abs(lufsError) <= 0.08 && peakError <= -clearance * 0.5) break;

    // The decoder's overshoot past the limiter ceiling is stable for one song, and it is the
    // only thing standing between the ceiling and the true peak: measure it, then aim the
    // ceiling so that overshoot lands just under the contract.
    const overshoot = result.truePeak - ceilingDb;
    const held = source.truePeak + gainDb > ceilingDb + 0.05; // was the limiter working?
    if (held && peakError > -clearance * 0.5) {
      const wanted = round(truePeak - clearance - overshoot);
      // Limiting harder also costs loudness, so the gain follows the ceiling down.
      gainDb = round(gainDb + (ceilingDb - wanted) * 0.55);
      ceilingDb = wanted;
    }
    // Then chase the loudness alone: gain moves it 1:1.
    gainDb = round(gainDb + (target - result.integrated), 2);
  }

  // The encodes actually performed: the loop counter that broke on success, or
  // the whole budget when it ran out. One number, used by the report and by the
  // messages below, so they cannot disagree.
  const encodes = pass < passes ? pass + 1 : passes;

  const problems = [];
  if (!Number.isFinite(result?.integrated)) problems.push("no loudness could be measured");
  else {
    if (Math.abs(result.integrated - target) > LOUDNESS.tolerance - 0.25)
      problems.push(
        `integrated loudness ${result.integrated.toFixed(2)} LUFS did not reach ` +
          `${target} LUFS in ${encodes} pass(es): give the song's master more compression ` +
          `(master.gain / master.ceiling), not the normaliser more gain`,
      );
    if (result.truePeak > truePeak)
      problems.push(
        `true peak ${result.truePeak.toFixed(2)} dBTP is over ${truePeak} dBTP in ${encodes} ` +
          `pass(es): the material is too bright to encode at 128 kbps this loud — bring the ` +
          `hats/shakers down or add a low-pass to them`,
      );
  }
  const ok = problems.length === 0;
  if (!ok) discard();
  else renameSync(staging, out); // one atomic replace, only for a file that met the contract

  return {
    gainDb,
    ceilingDb,
    passes: encodes,
    limitedDb: round(Math.max(0, source.truePeak + gainDb - ceilingDb), 2),
    crestDb: round(source.truePeak - source.integrated, 1),
    source,
    ok,
    problems,
    ...result,
  };
}
