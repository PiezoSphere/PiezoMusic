// Renders songs to mp3: compile → licence gate → WASM render → tail-fold wrap → LAME.
//
//   node tools/music/render.mjs --all
//   node tools/music/render.mjs rain-on-the-coromandel
//   node tools/music/render.mjs --all --keep-wav      (also keep the un-wrapped render)
//   node tools/music/render.mjs --clean               (delete the wrapped WAVs)
//
// Every song goes through the licence gate (tools/music/licence.mjs) first: a source with
// `samples()`, an opt-in pack, an unlicensed asset or a compiler warning is not rendered at
// all. The render itself runs Walzer's own CLI in vendor/walzer with `--wasm
// --intensity=1`, so every intensity layer is in the mix.
//
// The render writes the loop plus its ring-out; `foldWrap` (lib/wav.mjs) adds that ring-out
// back onto the head, so the file loops without a gap — the same thing /tmp/wrap.mjs does,
// in floating point so the fold cannot clip. The result is normalised by lib/loudness.mjs to
// -14 LUFS integrated with a true peak of at most -1.0 dBTP on the *decoded* mp3, then
// encoded to 128 kbps joint-stereo mp3 with a Xing header, copied into
// portal/public/audio/ when that folder exists, and reported with its duration, size,
// loudness and SHA-256.
//
// The wrapped WAV always stays in vendor/walzer/artifacts/wrapped/ (gitignored) so check.mjs
// can measure the peak; `--clean` removes those, `--keep-wav` also keeps the raw render.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { checkSongFile } from "./licence.mjs";
import {
  AUDIO_OUT,
  PORTAL_AUDIO,
  ROOT,
  VENDOR,
  WORK,
  WRAPPED,
  mp3Path,
  songPath,
  songSlugs,
  vendorInstalled,
  wrappedPath,
} from "./lib/paths.mjs";
import { LOUDNESS, normalise } from "./lib/loudness.mjs";
import { foldWrap, readWav, writeWav } from "./lib/wav.mjs";

const INTENSITY = 1;

/** Options a shipped render refuses: they would bring in audio that is not in the tree. */
const REFUSED = ["--fetch-samples", "--allow-missing"];

const sha256 = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");

function ffprobe(file) {
  const result = spawnSync(
    "ffprobe",
    ["-v", "error", "-show_streams", "-show_format", "-of", "json", file],
    { encoding: "utf8" },
  );
  if (result.status !== 0) throw new Error(`ffprobe failed: ${result.stderr.trim()}`);
  return JSON.parse(result.stdout);
}

/** Renders one song. Returns a result record; throws only on a bug in the tool. */
function renderSong(slug, options) {
  const file = songPath(slug);
  const out = mp3Path(slug);
  const steps = [];

  // 1. The licence gate compiles the song as well, so this is the compile-check too.
  const gate = checkSongFile(file);
  if (!gate.ok)
    return { slug, ok: false, stage: "licence", problems: gate.problems };
  const { bpm, bars, seconds } = gate.score;
  steps.push(`compiled: ${bars} bars @ ${bpm} bpm = ${seconds.toFixed(3)} s`);

  // 2. Render with the vendored CLI.
  const renderer = join(VENDOR, "node_modules", ".bin", "tsx");
  const artifact = join(
    WORK,
    `${basename(file).replace(/\.music\.js$/, "")}-intensity-${INTENSITY}-wasm.wav`,
  );
  rmSync(artifact, { force: true });
  mkdirSync(WORK, { recursive: true });
  const render = spawnSync(
    renderer,
    ["scripts/render.ts", resolve(file), "--wasm", `--intensity=${INTENSITY}`],
    { cwd: VENDOR, encoding: "utf8", timeout: 900_000, env: { ...process.env, NODE_OPTIONS: "" } },
  );
  const output = `${render.stdout ?? ""}${render.stderr ?? ""}`;
  if (render.status !== 0)
    return {
      slug,
      ok: false,
      stage: "render",
      problems: [`the renderer exited ${render.status}`, ...output.trim().split("\n").slice(-6)],
    };
  const warnings = output
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^warning:/.test(line));
  if (warnings.length) {
    rmSync(artifact, { force: true });
    return {
      slug,
      ok: false,
      stage: "render",
      problems: ["the renderer emitted warnings, so the file is not shipped:", ...warnings],
    };
  }
  if (!existsSync(artifact))
    return {
      slug,
      ok: false,
      stage: "render",
      problems: [`the renderer wrote no file at ${artifact}`, ...output.trim().split("\n").slice(-4)],
    };
  steps.push(`rendered: ${(statSync(artifact).size / 1e6).toFixed(1)} MB of WAV`);

  // 3. Fold the ring-out onto the head: the loop becomes gapless.
  const wav = readWav(readFileSync(artifact));
  const loopFrames = Math.round((seconds * wav.rate));
  let wrapped;
  try {
    // The wrap folds the ring-out onto the head and trims if the sum would clip. The
    // ceiling sits below check.mjs's -0.3 dBFS peak limit on purpose: a fold that lands
    // exactly on the limit fails the comparison by a rounding error.
    wrapped = foldWrap(wav, loopFrames, { ceilingDb: -0.6 });
  } catch (error) {
    rmSync(artifact, { force: true });
    return { slug, ok: false, stage: "wrap", problems: [String(error.message ?? error)] };
  }
  mkdirSync(WRAPPED, { recursive: true });
  writeFileSync(wrappedPath(slug), writeWav({ rate: wav.rate, channels: wav.channels, samples: wrapped.samples }));
  steps.push(
    `wrapped: ${wrapped.tailFrames} frames (${(wrapped.tailFrames / wav.rate).toFixed(3)} s) folded onto the head` +
      (wrapped.gainDb < 0 ? `, trimmed ${wrapped.gainDb.toFixed(2)} dB to stay under the ceiling` : ""),
  );
  if (!options.keepWav) rmSync(artifact, { force: true });

  // 4. Normalise and encode. The gain and the true-peak ceiling are measured on the decoded
  //    mp3, because that is the file a phone plays (lib/loudness.mjs).
  mkdirSync(AUDIO_OUT, { recursive: true });
  const loud = normalise({ wav: wrappedPath(slug), out });
  steps.push(
    `mastered: the mix arrives at ${loud.source.integrated.toFixed(1)} LUFS / ` +
      `${loud.source.truePeak.toFixed(1)} dBFS peak (crest ${loud.crestDb} dB), ` +
      `${loud.gainDb >= 0 ? "+" : ""}${loud.gainDb} dB to ` +
      `${LOUDNESS.integrated} LUFS, true-peak ceiling ${loud.ceilingDb} dBTP, ` +
      `${loud.passes} encode pass(es)`,
  );
  steps.push(
    `loudness: ${Number(loud.integrated).toFixed(2)} LUFS integrated, ` +
      `${Number(loud.range).toFixed(1)} LU range, ${Number(loud.truePeak).toFixed(2)} dBTP true peak ` +
      `(peak limit acted ${loud.limitedDb} dB)`,
  );
  if (!loud.ok)
    return { slug, ok: false, stage: "loudness", problems: loud.problems };

  // 5. Report, and copy for local dev when the portal is there.
  const probe = ffprobe(out);
  const audio = probe.streams.find((stream) => stream.codec_type === "audio");
  const bytes = statSync(out).size;
  const duration = Number(probe.format.duration);
  if (existsSync(join(ROOT, "portal"))) {
    mkdirSync(PORTAL_AUDIO, { recursive: true });
    copyFileSync(out, join(PORTAL_AUDIO, `${slug}.mp3`));
    steps.push(`copied to portal/public/audio/${slug}.mp3`);
  } else steps.push("portal/ is not here yet: skipped the local dev copy");

  return {
    slug,
    ok: true,
    stage: "done",
    bars,
    bpm,
    seconds,
    duration,
    bytes,
    sha256: sha256(out),
    sampleRate: Number(audio?.sample_rate),
    channels: audio?.channels,
    bitRate: Number(probe.format.bit_rate),
    foldGainDb: wrapped.gainDb,
    lufs: loud.integrated,
    truePeak: loud.truePeak,
    gainDb: loud.gainDb,
    licences: gate.licences,
    assets: gate.assets,
    steps,
  };
}

// ---------------------------------------------------------------------------------------
// CLI

const args = process.argv.slice(2);
const refused = REFUSED.filter((flag) => args.includes(flag));
if (refused.length) {
  console.error(
    `refusing to run with ${refused.join(" and ")}: a shipped song takes its samples from ` +
      `vendor/walzer/public/audio only (SPEC §8)`,
  );
  process.exit(2);
}
const keepWav = args.includes("--keep-wav");
const clean = args.includes("--clean");
const all = args.includes("--all");
const json = args.includes("--json");
const slugs = args.filter((arg) => !arg.startsWith("--"));
const unknown = args.filter((arg) => arg.startsWith("--") && !["--all", "--keep-wav", "--clean", "--json"].includes(arg));
if (unknown.length) {
  console.error(`unknown option: ${unknown.join(", ")}`);
  process.exit(2);
}

if (clean) {
  rmSync(WRAPPED, { recursive: true, force: true });
  console.log(`cleaned ${WRAPPED}`);
  if (!all && !slugs.length) process.exit(0);
}

if (!all && !slugs.length) {
  console.error("usage: node tools/music/render.mjs <slug> [<slug> …] | --all [--keep-wav] [--clean] [--json]");
  process.exit(2);
}
if (!vendorInstalled()) {
  console.error("vendor/walzer is not installed: run `npm ci` there (see vendor/walzer/VENDOR.md)");
  process.exit(2);
}

const targets = all ? songSlugs() : slugs;
const results = [];
for (const slug of targets) {
  const started = Date.now();
  const result = renderSong(slug, { keepWav });
  results.push(result);
  const took = ((Date.now() - started) / 1000).toFixed(1);
  if (json) continue;
  if (result.ok) {
    console.log(`\n${result.slug}: ${result.duration.toFixed(3)} s, ${result.channels} ch @ ${result.sampleRate} Hz, ` +
      `${result.bitRate} bps, ${(result.bytes / 1024).toFixed(0)} kB, ` +
      `${Number(result.lufs).toFixed(1)} LUFS / ${Number(result.truePeak).toFixed(1)} dBTP, ` +
      `sha256 ${result.sha256.slice(0, 16)}…  (${took} s)`);
    for (const step of result.steps) console.log(`  ${step}`);
  } else {
    console.log(`\n${result.slug}: FAILED at the ${result.stage} stage`);
    for (const problem of result.problems) console.log(`  - ${problem}`);
  }
}

if (json) console.log(JSON.stringify({ ok: results.every((r) => r.ok), results }, null, 2));
const failed = results.filter((r) => !r.ok);
if (!json) {
  const total = results.filter((r) => r.ok).reduce((sum, r) => sum + r.bytes, 0);
  console.log(
    `\n${results.length - failed.length}/${results.length} rendered, ${(total / 1e6).toFixed(2)} MB of mp3 in audio-out/`,
  );
}
process.exit(failed.length ? 1 : 0);
