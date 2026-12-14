// Compiles one song inside the vendored tree and prints a JSON report on stdout.
//
// It needs Walzer's TypeScript, so the parent runs it with the vendored `tsx` and the
// vendored tree as the working directory:
//
//   node vendor/walzer/node_modules/.bin/tsx tools/music/lib/compile-bridge.mjs <song.music.js>
//
// Nothing is rendered: the report holds the score's shape, every asset with its licence,
// the compiler's warnings and the samples that would be missing. tools/music/licence.mjs
// and check.mjs read it; render.mjs reads it before it renders.
//
// A failure to compile (a notation mistake, an unknown method) is reported as
// `{ ok: false, error }` with exit status 1: the caller decides what that means.
import { readFile } from "node:fs/promises";
import {
  compileSong,
  missingText,
  nodePrepared,
  unverifiedText,
} from "../../../vendor/walzer/scripts/program.ts";

const file = process.argv[2];
if (!file) {
  console.log(JSON.stringify({ ok: false, error: "usage: compile-bridge.mjs <song>" }));
  process.exit(2);
}

const source = await readFile(file, "utf8");

let compiled;
try {
  // `fetch: false`: bundled samples only. A song that needs anything else fails the gate
  // rather than downloading audio of unknown provenance.
  compiled = await compileSong(source, { fetch: false });
} catch (error) {
  console.log(
    JSON.stringify({
      ok: false,
      error: String(error instanceof Error ? error.message : error),
    }),
  );
  process.exit(1);
}

const prepared = await nodePrepared(compiled, { fetch: false });
const assets = Object.entries(compiled.score.assets ?? {}).map(([id, asset]) => {
  const src = compiled.sources[id];
  return {
    id,
    name: asset.name ?? id,
    license: asset.license ?? "",
    bundled: Boolean(src?.bundled),
    url: src?.url ?? "",
    sampleRate: asset.sampleRate ?? 0,
    frames: asset.frames ?? 0,
  };
});

console.log(
  JSON.stringify({
    ok: true,
    file,
    title: compiled.score.title ?? "",
    bpm: compiled.score.bpm,
    bars: compiled.score.bars,
    seconds: compiled.score.seconds,
    loop: compiled.score.loop !== false,
    tracks: compiled.score.tracks.length,
    events: compiled.score.events.length,
    buses: compiled.score.buses.length,
    seed: compiled.score.seed ?? 1,
    warnings: compiled.warnings,
    needs: compiled.needs ?? [],
    needsMaps: compiled.needsMaps ?? [],
    needsOptIn: compiled.needsOptIn ?? [],
    assets,
    missing: missingText(prepared, compiled, false),
    unverified: unverifiedText(prepared),
    failed: Object.keys(prepared.failed),
    skipped: prepared.missing,
  }),
);
