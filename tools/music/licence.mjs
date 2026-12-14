// The licence gate (SPEC §7.5, §8; ADR-003): nothing ships unless every sound in it is
// CC0, Unlicense or MIT, and no `samples()` source of any kind is involved.
//
// Four checks, all of them on the song's source or on its compiled score:
//
//   a. source: no `samples(` token, none of the forbidden repositories or spec forms,
//      and no fetch/allow-missing flags anywhere in the pipeline;
//   b. source: `optInsOf` finds no opt-in pack (Dirt-Samples, the drum machines pack);
//   c. score: every asset's licence string is in ALLOWED_LICENCES;
//   d. score: no compiler warning, no `needsOptIn`, no `needsMaps` (a sample map is
//      `samples()` by another name), no unverified asset.
//
// The pure core (`scanSource`, `judgeLicences`, `judgeReport`) takes strings and plain
// objects, so it is unit-testable without Walzer or a browser; the CLI wraps it in the
// compile bridge.
//
//   node tools/music/licence.mjs <slug> [<slug> …]
//   node tools/music/licence.mjs --all
//   node tools/music/licence.mjs --file /tmp/bad.music.js     (any path, not only songs/)
//   node tools/music/licence.mjs --all --json                 (for CI)
//
// Exit status 0 when every song passes, 1 when one fails, 2 on a usage error.
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { pathToFileURL } from "node:url";
import { compileReport } from "./lib/compile.mjs";
import { songPath, songSlugs } from "./lib/paths.mjs";

// ---------------------------------------------------------------------------------------
// Policy

/**
 * The only licence strings a shipped song may carry.
 *
 * `CC0-1.0`, `Unlicense` and `MIT` are the bundled sample collections (VCSL, uzu-drumkit,
 * Sonic Pi, Walzer's own recordings, synth presets). The FluidR3 soundfont's files say
 * `MIT (WebAudioFont data); MIT (FluidR3)`, which is MIT twice over.
 */
export const ALLOWED_LICENCES = Object.freeze([
  "CC0-1.0",
  "Unlicense",
  "MIT",
  "MIT (WebAudioFont data); MIT (FluidR3)",
]);

/** Sample sources whose terms are not verified for commercial, ad-supported use. */
export const FORBIDDEN_SOURCES = Object.freeze([
  "tidalcycles/dirt-samples",
  "geikha/tidal-drum-machines",
  "ritchse/tidal-drum-machines",
  "dirt-samples",
  "tidal-drum-machines",
]);

/** Ways to make a render succeed with audio that is not in the tree, or not verified. */
export const FORBIDDEN_FLAGS = Object.freeze([
  "--fetch-samples",
  "--allow-missing",
]);

/** True for a licence string the policy allows. */
export function licenceAllowed(licence) {
  return ALLOWED_LICENCES.includes(String(licence ?? "").trim());
}

// ---------------------------------------------------------------------------------------
// (a) + (b): what the source says

/** Source text with `//` and `/* *\/` comments blanked out, so a comment cannot trip a check. */
export function stripComments(source) {
  let out = "";
  let i = 0;
  const n = source.length;
  while (i < n) {
    const ch = source[i];
    const next = source[i + 1];
    if (ch === "/" && next === "/") {
      const end = source.indexOf("\n", i);
      i = end === -1 ? n : end;
      out += " ";
    } else if (ch === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      i = end === -1 ? n : end + 2;
      out += " ";
    } else if (ch === '"' || ch === "'" || ch === "`") {
      // Keep string literals intact: `samples("github:…")` lives in one.
      const quote = ch;
      let j = i + 1;
      while (j < n) {
        if (source[j] === "\\") {
          j += 2;
          continue;
        }
        if (source[j] === quote) break;
        j++;
      }
      out += source.slice(i, j + 1);
      i = j + 1;
    } else {
      out += ch;
      i++;
    }
  }
  return out;
}

/**
 * The lint of one song's source: what it calls and which sources it names.
 *
 * @param {string} source
 * @returns {{samplesCalls: number, forbiddenSources: string[], optInSpecs: string[],
 *            forbiddenFlags: string[], problems: string[]}}
 */
export function scanSource(source) {
  const code = stripComments(String(source));
  // `samples(` as a call, with or without whitespace; `.samples(`/`mysamples(` do not match.
  const calls = [...code.matchAll(/(?<![\w$.])samples\s*\(/g)];
  const lower = code.toLowerCase();
  const forbiddenSources = FORBIDDEN_SOURCES.filter((needle) =>
    lower.includes(needle.toLowerCase()),
  );
  // Any `github:` spec, not only the two packs Walzer gates.
  const optInSpecs = [
    ...new Set(
      [...code.matchAll(/["'`](github:[^"'`]+)["'`]/g)].map((m) => m[1]),
    ),
  ];
  const forbiddenFlags = FORBIDDEN_FLAGS.filter((flag) => code.includes(flag));

  const problems = [];
  if (calls.length)
    problems.push(
      `${calls.length} samples() call(s) in the source: a shipped song uses bundled sounds only`,
    );
  if (forbiddenSources.length)
    problems.push(
      `names a sample source without a verified licence: ${forbiddenSources.join(", ")}`,
    );
  for (const spec of optInSpecs)
    problems.push(`loads a sample repository by address: ${spec}`);
  if (forbiddenFlags.length)
    problems.push(`passes ${forbiddenFlags.join(" and ")}: samples must be in the tree`);
  return {
    samplesCalls: calls.length,
    forbiddenSources,
    optInSpecs,
    forbiddenFlags,
    problems,
  };
}

/** The opt-in packs a source names, by the pack names Walzer uses (`dirt`, `machines`). */
export function optInProblems(specs) {
  return specs.length
    ? [`opts in to a pack without a verified licence: ${specs.join(", ")}`]
    : [];
}

// ---------------------------------------------------------------------------------------
// (c) + (d): what the score says

/**
 * Judges a compiled score's assets and diagnostics.
 *
 * @param {{warnings?: string[], needsOptIn?: string[], needsMaps?: string[],
 *          assets?: {name?: string, license?: string, bundled?: boolean}[],
 *          unverified?: string}} report
 * @returns {{licences: string[], disallowed: {name: string, license: string}[],
 *            problems: string[]}}
 */
export function judgeReport(report) {
  const assets = Array.isArray(report?.assets) ? report.assets : [];
  const licences = [...new Set(assets.map((a) => String(a.license ?? "")))].sort();
  const disallowed = assets
    .filter((a) => !licenceAllowed(a.license))
    .map((a) => ({ name: String(a.name ?? ""), license: String(a.license ?? "") }));

  const problems = [];
  for (const warning of report?.warnings ?? [])
    problems.push(`compiler warning: ${warning}`);
  for (const pack of report?.needsOptIn ?? [])
    problems.push(`the song needs the opt-in pack "${pack}" to play as written`);
  for (const map of report?.needsMaps ?? [])
    problems.push(`the song needs the sample map ${map}`);
  for (const name of report?.needs ?? [])
    problems.push(`the song needs the sample pack list "${name}"`);
  if (report?.unverified)
    problems.push(`unverified audio: ${report.unverified}`);
  for (const asset of disallowed)
    problems.push(
      `sound "${asset.name}" has licence "${asset.license}", which is not in the allowlist`,
    );
  return { licences, disallowed, problems };
}

/** The full verdict for one song, from its source text and its compiled report. */
export function judgeSong(source, report) {
  const scan = scanSource(source);
  const optIns = optInProblems(scan.optInSpecs);
  const score = judgeReport(report);
  const problems = [...scan.problems, ...optIns, ...score.problems];
  return {
    ok: problems.length === 0,
    problems,
    licences: score.licences,
    disallowed: score.disallowed,
    samplesCalls: scan.samplesCalls,
    assets: (report?.assets ?? []).length,
  };
}

// ---------------------------------------------------------------------------------------
// CLI

/** Checks one song file: reads it, compiles it in the vendored tree, returns the verdict. */
export function checkSongFile(file) {
  const slug = basename(file).replace(/\.music\.js$/, "");
  let source;
  try {
    source = readFileSync(file, "utf8");
  } catch (error) {
    return {
      slug,
      file,
      ok: false,
      problems: [`cannot read ${file}: ${error.code ?? error.message}`],
      licences: [],
      assets: 0,
      score: null,
    };
  }
  const scan = scanSource(source);
  // A source that already fails the lint need not compile: report both when it does.
  const report = compileReport(file);
  if (!report.ok)
    return {
      slug,
      file,
      ok: false,
      problems: [...scan.problems, `does not compile: ${report.error}`],
      licences: [],
      assets: 0,
      score: null,
    };
  const verdict = judgeSong(source, report);
  return {
    slug,
    file,
    ...verdict,
    score: {
      bpm: report.bpm,
      bars: report.bars,
      seconds: report.seconds,
      tracks: report.tracks,
      events: report.events,
    },
  };
}

const isMain =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const files = [];
  let all = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--json") continue;
    if (arg === "--all") all = true;
    else if (arg === "--file") files.push(songPath(args[++i] ?? ""));
    else if (arg.startsWith("--")) {
      console.error(`unknown option: ${arg}`);
      process.exit(2);
    } else files.push(songPath(arg));
  }
  if (all) files.push(...songSlugs().map((slug) => songPath(slug)));
  if (!files.length) {
    console.error(
      "usage: node tools/music/licence.mjs <slug> [<slug> …] | --all | --file <path> [--json]",
    );
    process.exit(2);
  }

  const results = files.map((file) => checkSongFile(file));
  if (json) {
    console.log(JSON.stringify({ ok: results.every((r) => r.ok), results }, null, 2));
  } else {
    for (const result of results) {
      const mark = result.ok ? "pass" : "FAIL";
      const shape = result.score
        ? `${result.score.bars} bars @ ${result.score.bpm} bpm = ${result.score.seconds.toFixed(2)} s`
        : "not compiled";
      console.log(`${mark}  ${result.slug}: ${shape}, ${result.assets} asset(s)`);
      console.log(`      licences: ${result.licences.join(", ") || "none (synthesis only)"}`);
      for (const problem of result.problems) console.log(`      - ${problem}`);
    }
  }
  process.exit(results.every((r) => r.ok) ? 0 : 1);
}
