# tools/music — the song pipeline

Five commands, all non-interactive Node 22 ESM, no browser, no GPU, no Rust:

| Command | Does |
|---|---|
| `node tools/music/vendor.mjs` | verifies `vendor/walzer/` against the pinned commit (file count + a SHA-256 per file) |
| `node tools/music/licence.mjs --all` | the licence gate (SPEC §7.5, §8): compiles every song, rejects `samples()`, unlicensed assets and compiler warnings |
| `node tools/music/render.mjs --all` | gate → WASM render → tail-fold wrap → loudness master → 128 kbps mp3 in `audio-out/` |
| `node tools/music/check.mjs --all` | the post-render gate: duration, format, size, bitrate, peak, clipping, loop seam, −14 LUFS, ≤ −1.0 dBTP |
| `node tools/music/catalog.mjs --all` | the `content/tracks/<slug>.json` fields that follow from the render, as a diff |

Supporting files: `lib/paths.mjs` (where things live), `lib/compile.mjs` (runs the compile
bridge with the vendored `tsx`), `lib/compile-bridge.mjs` (the only file that imports
Walzer's TypeScript), `lib/wav.mjs` (PCM16 in/out, the wrap, the peak), `lib/loudness.mjs` (ffmpeg's EBU R128
meter, and the gain + true-peak limiter that puts every track at −14 LUFS), `tests/` (unit
tests for the gate's pure core and the wrap), `vendor-manifest.json` (the seal).

## Prerequisites

```sh
node --version                 # >= 22
ffmpeg -version                # any recent build with libmp3lame
cd vendor/walzer && npm ci     # once per clone: 61 packages, no Rust
```

`vendor/walzer/` is a pinned copy of upstream Walzer at `45fb9de` — see
`vendor/walzer/VENDOR.md` for what it is, what was trimmed and how to re-sync it.

## The catalog (35 tracks, eight moods)

The five M1 songs plus 30 more, at least four in every mood. `node tools/music/check.mjs
--all` is the source of truth for loudness, length, bitrate and peak; the centroid column
below was measured once, by hand, with the command in "Brightness is a guideline" — it is
not a gate, and nothing fails if it moves.

| slug | mood | bars @ bpm | length | LUFS | dBTP | centroid |
|---|---|---|---|---|---|---|
| `rain-on-the-coromandel` | chill | 44 @ 88 | 120.0 s | −14.0 | −1.6 | 2 270 Hz |
| `neon-tea-house` | chill | 32 @ 76 | 101.1 s | −14.0 | −1.2 | 1 509 Hz |
| `paper-kite-morning` | happy | 48 @ 118 | 97.6 s | −14.0 | −1.8 | 1 525 Hz |
| `sunday-bazaar` | happy | 40 @ 126 | 76.2 s | −14.0 | −1.6 | 1 866 Hz |
| `slow-current` | focus | 76 @ 104 | 175.4 s | −14.0 | −1.1 | 3 112 Hz |

Every track is now within 0.1 LU of −14 LUFS (the M1 five spanned 1.9 dB, −13.8 to −16.1) and
under −1.0 dBTP *on the decoded mp3*, which is the file a phone plays. The centroid moved up
on `slow-current` (1 511 → 3 112 Hz) after a white-noise air layer above 6 kHz was added: it
was the one track in the set with nothing up there, and it read as muffled next to the rest.

### How the loudness master works (`lib/loudness.mjs`)

`render.mjs` encodes, decodes and corrects: the gain chases −14 LUFS, the limiter ceiling
chases the true peak of the *decoded* file. Two numbers make this a loop rather than one
multiply — LAME overshoots the encoded peak on bright material (a WAV at −1.0 dBFS decodes at
up to +2.8 dBTP), and limiting harder also costs loudness.

A song should arrive at the master with a crest factor (true peak − integrated loudness) of
about 11-13 dB. Then the gain is a decibel or two, the limiter barely touches it and the
decoded true peak lands under −1.0 dBTP on its own. A sparse mix with a crest of 17 dB needs
4-5 dB of limiting to satisfy both targets, which is audible — `render.mjs` prints the crest,
the gain and how much the limiter acted, and refuses the render when it cannot converge, so
the fix lands in the song (more compression, a pad bed, a quieter hat) rather than in the
master bus.

## Add a track

```sh
# 1. write the song (see vendor/walzer/docs/API.md, read it before each new song)
$EDITOR songs/my-new-track.music.js

# 2. the licence gate, with the score's shape: bars, bpm, length, every asset's licence
node tools/music/licence.mjs my-new-track

# 3. render: gate again, render the loop + its ring-out, fold the ring-out onto the head,
#    master it to -14 LUFS / -1.0 dBTP, encode to audio-out/my-new-track.mp3, copy to
#    portal/public/audio/ if that exists
npm run music:render -- my-new-track      # or: node tools/music/render.mjs my-new-track

# 4. the post-render gate: duration against bars*240/bpm, 48 kHz stereo, 128 kbps,
#    size, peak, clipping, loop seam, -14 LUFS +-0.7, true peak <= -1.0 dBTP
node tools/music/check.mjs my-new-track

# 5. the catalog: prints the diff, writes only with --write
node tools/music/catalog.mjs my-new-track
node tools/music/catalog.mjs my-new-track --write

# 6. review and commit (the owner does this)
git status && git diff --stat
```

`--all` works for steps 2–5. `check.mjs` reads the wrapped WAV the render leaves in
`vendor/walzer/artifacts/wrapped/`; `render.mjs --clean` removes those when you are done.

### Scripts to add to `package.json`

`music:render` already exists. The other three are the same one-liners:

```json
"music:licence": "node tools/music/licence.mjs --all",
"music:check": "node tools/music/check.mjs --all",
"music:catalog": "node tools/music/catalog.mjs --all",
"music:vendor": "node tools/music/vendor.mjs"
```

### Two repo-level lines this lane cannot own

- `portal/public/audio/` (the local-dev copy of the mp3s) must be in `.gitignore`, next to
  `audio-out/` and `*.wav`. Without it, `render.mjs` leaves 9 MB of mp3 untracked in the
  portal's tree.
- `content/tracks/*.json` (`catalog.mjs --all --write` fills the machine half) — the
  hand-written `id`, `title`, `mood`, `tags` and `language` are the portal's call, so write a
  minimal file first, then run the diff, then write. `npm run check:names` fails on a
  duplicate id, slug or title, and on a slug that is not the file name.

### Vitest

The gate's unit tests live in `tools/music/tests/` (not in the root `tests/`, which the
portal owns). To run them, add this glob to `vitest.config.ts`:

```ts
test: { include: ['tests/**/*.test.ts', 'tools/music/tests/**/*.test.js'] },
```

30 tests, no Walzer and no filesystem: the source lint, the licence allowlist, the
compiled-report diagnostics, and the wrap/peak maths on synthetic WAVs.

## What the gates actually enforce

**Licence (`licence.mjs`).** Rejects, with the line that caused it:

1. any `samples(` call in the source, any `github:` sample spec, the Dirt-Samples and
   drum-machines repositories, and the `--fetch-samples` / `--allow-missing` flags;
2. any opt-in pack the source loads (`optInsOf`);
3. any compiled asset whose licence string is not exactly one of `CC0-1.0`, `Unlicense`,
   `MIT`, `MIT (WebAudioFont data); MIT (FluidR3)`;
4. any compiler warning, `needsOptIn`, `needsMaps`, `needs` or unverified-audio note.

It compiles with `fetch: false`, so a song that would need a download cannot pass. Use it as
a function (`checkSongFile`, `judgeSong`, `judgeReport`, `scanSource`) or as a CLI
(`--json` for CI).

**Check (`check.mjs`).** For every song:

| Assertion | Limit |
|---|---|
| duration | within one mp3 frame (1152 samples = 24 ms) of `bars × 240 / bpm` |
| format | 48 000 Hz, 2 channels |
| bitrate | 128 kbps ±2% |
| size | `duration × 16000` bytes ±2% |
| peak | ≤ −0.3 dBFS, measured sample by sample on the wrapped WAV |
| clipping | zero full-scale samples, zero non-finite samples |
| loop seam | the step across the wrap ≤ 25% of full scale (a click fails) |
| loudness | −14 LUFS integrated ±0.7, measured on the mp3 |
| true peak | ≤ −1.0 dBTP on the decoded mp3 (LAME overshoots, so this is not the WAV's peak) |

The peak is measured on the WAV, not on the mp3: LAME can overshoot on decode, so the
encoder is the wrong place to look for a clip.

## Writing songs that pass and sound like music

- Set `seed` in `song()`: every random choice is then fixed and the render is reproducible.
  No `Math.random()`, no `Date.now()`, no network.
- Give every track something above 6 kHz — a hat, a shaker, glass, a bell, or a quiet band of
  `white`/`pink` above 6 kHz. A mix whose energy sits under 3 kHz reads as muffled on a phone
  speaker no matter how good it is on headphones, which is what `slow-current` measured.

### Brightness is a guideline, not a gate

`check.mjs` gates what can be judged objectively — duration, 48 kHz stereo, 128 kbps, size,
peak, clipping, loop seam, and now the −14 LUFS / −1.0 dBTP master. It does not gate
brightness: a lullaby and a market tune have no shared target, and a threshold here would be a
taste rule with a build failure attached. To measure a track by hand:

    ffmpeg -hide_banner -nostats -i audio-out/<slug>.mp3 \
      -af "aspectralstats=measure=centroid,ametadata=mode=print:file=-" -f null - \
      | grep -o "centroid=[0-9.]*" | cut -d= -f2 \
      | awk '{s+=$1;n++} END{printf "%.0f Hz\n", s/n}'

The shipped 35 range from 1 509 Hz (`neon-tea-house`) to over 3 kHz; anything under about
1 400 Hz on this catalog has read as muffled by ear, which is the number `slow-current` failed
at (1 511 Hz before its air layer).
- Keep `master.gain` and `master.ceiling` together. The ceiling holds the peaks, the gain
  sets the density; aim the mix at roughly −14 LUFS with a peak near −2 dBFS (a crest of
  11-13 dB) and `lib/loudness.mjs` only has a decibel or two left to do. A sparse mix needs a
  sustained layer (a pad, a noise bed) rather than more gain: gain raises the peaks with the
  body and the limiter then has to undo it.
- The wrap adds the ring-out onto the head, so the first bar of the file is the loop's first
  bar *plus* whatever was still ringing out of the last one. Leave the loop with air
  (reverb tails, a final quiet bar) and the fold will be inaudible; end on a loud downbeat
  and the fold will add up. `render.mjs` trims the result if the fold would cross
  −0.3 dBFS, and reports the trim.
- `bars × 240 / bpm` is the length. `--intensity=1` puts every intensity layer in the mix,
  so the mp3 is the full arrangement; `.during()` is how you write sections.

## Determinism

Measured on this machine (Node 22.23.5, Walzer `45fb9de`, ffmpeg N-129501, LAME 3.100):

- The **WAV render** is byte-identical across runs of the same song at the same
  `--intensity` (upstream measured the same for its examples). That is what makes the
  licence gate and the peak check meaningful.
- The **mp3** is byte-identical across runs on the same machine *and* the same LAME build
  (`-write_xing 1`, no ID3, no metadata). A different ffmpeg/LAME version can produce a
  different file with the same audible content, so do not diff mp3 hashes across machines —
  diff the WAV hash, which `render.mjs` could not print (it deletes the raw render; use
  `--keep-wav` and `sha256sum vendor/walzer/artifacts/*.wav`).
- The vendored tree is sealed by `vendor-manifest.json`, so "it renders the same here" has
  a pinned meaning: same songs, same tree, same hash.

## Publishing (owner, once R2 credentials exist)

`audio-out/<slug>.mp3` is the file that ships. ADR-002 puts it on Cloudflare R2 at 128 kbps;
`audio.url` in the track JSON points at the public bucket path.

```sh
# once per shell
export CLOUDFLARE_API_TOKEN=...        # R2 write permission
export CLOUDFLARE_ACCOUNT_ID=...

# upload one file (repeat for each track, or use the loop below)
npx wrangler r2 object put pochimusic-audio/audio/rain-on-the-coromandel.mp3 \
  --file audio-out/rain-on-the-coromandel.mp3 \
  --content-type audio/mpeg \
  --cache-control "public, max-age=31536000, immutable"

# all five
for f in audio-out/*.mp3; do
  npx wrangler r2 object put "pochimusic-audio/audio/$(basename "$f")" \
    --file "$f" --content-type audio/mpeg \
    --cache-control "public, max-age=31536000, immutable"
done
```

Then set `MUSIC_AUDIO_BASE` when regenerating the catalog so `audio.url` is the bucket URL
rather than the dev server:

```sh
MUSIC_AUDIO_BASE=https://audio.example.com/audio node tools/music/catalog.mjs --all --write
```

Mp3s are content-addressed by name: never overwrite a published file with different audio
(phones and the CDN cache for a year). Render, check, then upload under a new slug.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `the vendored tree is not installed` | `cd vendor/walzer && npm ci` |
| `does not compile: Line 19: Track "pad": Unknown chord "A7sus"` | Walzer's chord list is finite; use `A7sus4` (see `vendor/walzer/docs/API.md`) |
| `sample(s) could not be loaded: vibraphone` | the vendored `public/audio/` is trimmed to what the songs use — restore it (`vendor/walzer/VENDOR.md`, Samples) |
| `the renderer emitted warnings` | a warning means an unknown sound/parameter; fix the song, never ship it |
| `no .../artifacts/wrapped/x.wav` in check | render the song again; the peak is measured on the wrapped WAV |
| `refusing to run with --fetch-samples` | by design: a shipped song takes its samples from the vendored tree only |
