// The loudness master, on synthetic material: this is the only place the -14 LUFS /
// -1.0 dBTP contract is asserted as behaviour rather than as a claim in a README.
//
// The case that matters most is the failure: a re-render that cannot reach the
// target used to encode straight onto `audio-out/<slug>.mp3` and then return
// ok:false about the file it had just destroyed. A published track must not be
// replaceable by an out-of-spec one that the gate rejects.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { LOUDNESS, measure, normalise } from "../lib/loudness.mjs";
import { writeWav } from "../lib/wav.mjs";

const FFMPEG = process.env.FFMPEG ?? "ffmpeg";
const haveFfmpeg = spawnSync(FFMPEG, ["-version"], { stdio: "ignore" }).status === 0;

// A skipped gate is indistinguishable from a passing one in a CI summary, and
// this file is the only gate on lib/loudness.mjs at all. In CI, no ffmpeg is a
// broken environment, not a reason to skip.
if (!haveFfmpeg && process.env.CI) {
  throw new Error(
    "ffmpeg is missing from this CI job, so the loudness gate would skip itself (see .github/workflows/ci.yml)",
  );
}

const dir = mkdtempSync(join(tmpdir(), "pm-loudness-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** A WAV that is mostly quiet with very short, very loud transients: a crest factor
 *  far too high to reach -14 LUFS without heavy limiting, which is exactly the mix
 *  the normaliser is supposed to refuse rather than flatten. */
function clickTrain(name, seconds = 6, rate = 48000) {
  const frames = seconds * rate;
  const samples = new Int16Array(frames * 2);
  for (let i = 0; i < frames; i++) {
    const at = i % (rate / 2);
    const value = at < 40 ? Math.round(32000 * (1 - at / 40)) : 0;
    samples[i * 2] = value;
    samples[i * 2 + 1] = value;
  }
  const path = join(dir, name);
  writeFileSync(path, writeWav({ rate, channels: 2, samples }));
  return path;
}

function wavFile(name, seconds = 6, peak = 20000) {
  const rate = 48000;
  const frames = seconds * rate;
  const samples = new Int16Array(frames * 2);
  for (let i = 0; i < frames; i++) {
    // A 220 Hz tone in a quiet room: a low crest, so the master converges.
    const value = Math.round(peak * 0.5 * Math.sin((2 * Math.PI * 220 * i) / rate));
    samples[i * 2] = value;
    samples[i * 2 + 1] = value;
  }
  const path = join(dir, name);
  writeFileSync(path, writeWav({ rate, channels: 2, samples }));
  return path;
}

describe.skipIf(!haveFfmpeg)("normalise", () => {
  it("reaches -14 LUFS and leaves the decoded true peak under the ceiling", () => {
    const wav = wavFile("tone.wav");
    const out = join(dir, "tone.mp3");
    const result = normalise({ wav, out });
    expect(result.ok, result.problems.join("; ")).toBe(true);

    const decoded = measure(out);
    expect(Math.abs(decoded.integrated - LOUDNESS.integrated)).toBeLessThanOrEqual(LOUDNESS.tolerance);
    expect(decoded.truePeak).toBeLessThanOrEqual(LOUDNESS.truePeak);
  });

  it("never replaces a good mp3 with one it refused", () => {
    const out = join(dir, "published.mp3");
    // A converged master, standing in for the file already shipped.
    const good = normalise({ wav: wavFile("good.wav"), out });
    expect(good.ok, good.problems.join("; ")).toBe(true);
    const published = readFileSync(out);

    // A click train cannot reach -14 LUFS at -1.0 dBTP without being flattened:
    // it must fail, say why, and leave the published bytes untouched.
    const bad = normalise({ wav: clickTrain("clicks.wav"), out, passes: 2 });
    expect(bad.ok).toBe(false);
    expect(bad.problems.join(" ")).toMatch(/true peak|integrated loudness/);
    expect(readFileSync(out).equals(published), "the published mp3 was overwritten by a rejected render").toBe(true);
  });
});
