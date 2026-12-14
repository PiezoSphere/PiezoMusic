# Vendored Walzer

This folder is a pinned copy of [Walzer](https://github.com/DominikScholz/walzer) — the
song language and offline renderer this project's music is written in. It is a copy, not a
dependency: there is no npm package that ships the render script and the samples the
pipeline needs (`walzerjs` publishes `dist-lib` and no `public/audio`), so the tree is
vendored at one commit and sealed with hashes.

| | |
|---|---|
| Upstream | https://github.com/DominikScholz/walzer |
| Commit | `45fb9de26cd9ab716c5fda67b9acb0ff6dddb4ea` (`45fb9de`) |
| Version | `walzerjs` 0.2.0 (see `package.json`) |
| Vendored on | 2026-12-14 |
| Upstream licence | MIT (`LICENSE` here; third-party parts in `THIRD_PARTY_NOTICES.txt`) |
| Sealed by | `tools/music/vendor-manifest.json` (223 files, one SHA-256 each) |
| Size | 13.3 MB tracked; `node_modules/` (151 MB) and `artifacts/` are gitignored |

ADR-012 pins it because upstream is young (one author, a handful of stars at review time):
a stopped repository must not stop this pipeline.

## First use

```sh
cd vendor/walzer && npm ci        # 61 packages, ~10 s, no Rust, no browser
```

The renderer runs on the WASM engine (`public/engine/music-engine.wasm`). The native Rust
renderer is not in this copy and is not needed.

## What was removed, and why

Everything below is either not needed by `tools/music/render.mjs` or is regenerable:

| Removed | Why |
|---|---|
| `node_modules/`, `artifacts/`, `.git/` | install output, render output, history |
| `native/` | the Rust renderer and its Cargo workspace; the WASM path renders in this repo |
| `web/` | the browser app's front end (editor UI); the pipeline has no site |
| `tests/` | upstream's suite; it needs its own fixtures and the native renderer |
| `examples/` | upstream's 18 demo songs; this repo writes its own in `songs/` |
| `docs/images/` | 2.3 MB of editor screenshots |
| `dist-lib/`, `dist/` | build output (a `npm ci` restores what is needed) |
| `public/audio/*.flac` except 80 files | see **Samples** below: 94 of 174 FLACs (9.6 MB) that no shipped song names |

Kept whole: `src/`, `scripts/`, `public/engine/`, `public/THIRD_PARTY_NOTICES.txt`,
`docs/` (API, LICENSING, ARCHITECTURE, EDITOR, NATIVE, SOUND-DESIGN, dependencies),
`LICENSE`, `CONTRIBUTING.md`, `CHANGELOG.md`, `package.json`, `package-lock.json`,
`tsconfig*.json`.

One file upstream gitignores is committed here on purpose:

- `src/core/javascript-parser.js` — compiled from `src/core/javascript-parser.ts` by
  `scripts/build-parser.mjs`, which `npm ci` runs through the `prepare` script. Upstream
  ignores it; the pipeline needs it present in the tree so a fresh clone can compile a
  song without running the build first.

## Samples

`public/audio/` ships 80 of the 174 upstream FLACs — the union of what `songs/*.music.js`
names through Walzer's bundled sounds (the grand piano across five octaves, VCSL
vibraphone/marimba/harp/kalimba/tubular bells, the uzu drum kit, Sonic Pi percussion, `rim`,
`shaker`, `glass`, `gong`, `cymbalSwell`, three FluidR3 files for `warmPad`/`brassChord`/`pads`,
one held `voxOo`). 9.7 MB instead of 19.8 MB. The 35-track catalog names more of the palette
than the M1 five did, so the kept set grew with it; `--trim-audio` re-derives it from the
compiled scores, so it stays exact.

The manifests (`CC0-SOURCES.json`, `UZU-SOURCES.json`, `VCSL-SOURCES.json`,
`SOUNDFONT-SOURCES.json`, `VOX-SOURCES.json`, the licence texts) and
`src/score/packs/bundled.json` are **untouched**, so every licence stays machine-readable
and every kept file still hashes against its entry.

Consequence, and it is deliberate: a **new** song that names a sound whose FLAC was
trimmed (say `vibraphone`, or the grand piano in a register none of the five songs use)
fails the licence gate with "sample(s) could not be loaded: …". Fix it by restoring the
full sample set:

```sh
node tools/music/vendor.mjs --sync          # from /tmp/walzer, re-extracts the pin
# or, to keep the current tree and re-add just the audio:
git -C /tmp/walzer archive 45fb9de public/audio | tar -x -C vendor/walzer
node tools/music/vendor.mjs --trim-audio    # trims back to what the songs use
node tools/music/vendor.mjs --write-manifest
```

`--trim-audio` re-derives the list from what the songs in `songs/` actually name, so adding
a song that uses a new sample means: restore the audio, render once, then
`--trim-audio --write-manifest`. The manifest also records the kept list as `audioKept`.

## Re-syncing to the pin

```sh
# 1. a clone at the pinned commit, installed
git clone https://github.com/DominikScholz/walzer /tmp/walzer
git -C /tmp/walzer checkout 45fb9de26cd9ab716c5fda67b9acb0ff6dddb4ea
cd /tmp/walzer && npm ci

# 2. re-create the tree, keep node_modules, re-trim and re-seal
cd <repo>
node tools/music/vendor.mjs --sync --source /tmp/walzer
node tools/music/vendor.mjs               # verify
```

`--sync` refuses a clone whose `HEAD` is not the pin (`--allow-any-sha` re-pins, after which
`tools/music/lib/paths.mjs` and this file must be updated). It drops the folders above,
restores `src/core/javascript-parser.js`, trims `public/audio/` to the songs' samples and
rewrites `tools/music/vendor-manifest.json`.

Equivalent by hand (what `--sync` does):

```sh
git -C /tmp/walzer archive 45fb9de26cd9ab716c5fda67b9acb0ff6dddb4ea |
  tar -x -C vendor/walzer
rm -rf vendor/walzer/{native,web,tests,examples,dist,dist-lib,docs/images}
cp /tmp/walzer/src/core/javascript-parser.js vendor/walzer/src/core/
node tools/music/vendor.mjs --trim-audio --write-manifest
```

## Verification (CI)

```sh
node tools/music/vendor.mjs        # exit 0 and "181 files, every SHA-256 as sealed"
node tools/music/vendor.mjs --json # the same, machine-readable
```

It fails on a missing file, an extra file, a changed file, or a manifest pin that disagrees
with `tools/music/lib/paths.mjs`.

## Licences

- Walzer's own code: **MIT** (`LICENSE`).
- Bundled synthesis (waves and presets such as `keys`, `bell`, `bass`, `pluck`, `pad`): MIT.
- uzu-drumkit (`bd`, `sd`, `hh`, `oh`, `cp`, `rim`, …): **Unlicense**.
- VCSL (grand piano, marimba, harp, kalimba, vibraphone, timpani, gong, cymbal swell,
  tubular bells): **CC0-1.0**.
- Sonic Pi recordings (`kick`, `kickSoft`, `snare`, `hat`, `crash`, `tom`, `snap`, …):
  **CC0-1.0**.
- FluidR3 soundfont (`warmPad`, `brassChord`, `voxAh`, `gm_*`): **MIT**
  (`MIT (WebAudioFont data); MIT (FluidR3)` as the files state it).
- On-demand packs (VCSL extras, FluidR3 GM): fetched, never bundled here; the pipeline does
  not use them.
- **Not** in this tree and never used: Dirt-Samples and the drum machines pack (no
  verified licence) and any `samples()` URL.

The full notices are `THIRD_PARTY_NOTICES.txt` (also `public/THIRD_PARTY_NOTICES.txt`,
shipped next to the engine) and `docs/LICENSING.md`. `/credits` links to them, as SPEC §7.6
asks. The gate that enforces this is `tools/music/licence.mjs`; its allowlist is
`CC0-1.0`, `Unlicense`, `MIT`, `MIT (WebAudioFont data); MIT (FluidR3)`.
