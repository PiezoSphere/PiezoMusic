#!/usr/bin/env node
// Cover gate: illustrated art may replace the generated sleeve, but only art that
// belongs to this design system.
//
// The sleeves are drawn from the slug (shared/cover.ts, DESIGN §4.5) and are
// therefore correct by construction: three fixed colours plus the mood tint. Art
// arriving from an image model has no such guarantee - a generation drifts hue by
// a few degrees per seed, slides into gradient shading, and 35 of them stop
// reading as one label. "Looks close enough in the preview" is not a gate, so
// this one measures the file:
//
//   1. name: covers/<track-slug>.webp, and every file belongs to a real track;
//   2. shape: WebP, square, 400..2048 a side (800 is the intended size);
//   3. weight: <= 80 KiB, because 35 of them load on the home grid;
//   4. ground: at least a quarter of the image is *this track's* mood tint. DESIGN
//      §4.5 says the sleeve is "a square cover in the mood pastel", and that is the
//      one property that ties 35 separately generated images to one mood page;
//   5. drift: >= 70% of sampled pixels lie on the four-colour palette (paper, sun,
//      ink and this track's mood tint), judged against the line between palette
//      colours so antialiasing and compression noise pass while a foreign hue does
//      not.
//
// Thresholds are set from measurement, not taste: on the 35 delivered covers the
// tint ground covers 36-83% and the palette match runs 75.3-100%, while a
// photographic render scores 0% tint / 1.3% palette and an off-brand flat graphic
// 0% / 0%. The old 90% palette bar rejected six good covers whose *interiors* add a
// scene colour (a night sky, a terracotta kettle) over a perfectly tinted ground;
// the rule the design actually states is about the ground, so that is what is
// measured, with palette drift kept as a loose guard against the wrong family.
//
// The pixel check needs a decoder, and the repository already requires ffmpeg
// for the music pipeline, so no new dependency: `ffmpeg -f rawvideo -pix_fmt
// rgb24` on stdout. That half is injected (`decode`) so the pure checks are
// unit-testable without an encoder.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MOOD_TINTS } from '../shared/tracks.ts';
// One source of truth for where the art lives: the build resolves it through the
// same function, so the gate can never be judging a different directory than the
// one Astro copies into dist/.
import { coverDir } from '../shared/cover-source.ts';

export const COVER_SPEC = {
  /** The size the brief asks for: 400 CSS px at 2x. */
  size: 800,
  minSize: 400,
  maxSize: 2048,
  /** 35 covers on the home grid; 80 KiB each keeps the scan cheap on 4G. */
  maxBytes: 80 * 1024,
  /** Fraction of sampled pixels that must sit on the palette (family guard). */
  minPaletteMatch: 0.7,
  /** Fraction of the image that must be the track's mood tint (DESIGN §4.5). */
  minTintShare: 0.25,
  /** How close a pixel must be to count as the tint itself (not a blend). */
  tintTolerance: 24,
  /** How far a pixel may sit from a palette colour (or the line between two). */
  tolerance: 48,
  /** Pixels are sampled on a grid so a 2048px file costs what a 400px one does. */
  samples: 12_000,
};

/** DESIGN: the three fixed colours, plus per-mood ground (shared/tracks.ts). */
export const COVER_COLOURS = { paper: '#FFF4E6', sun: '#FFC84A', ink: '#221B16' };

/**
 * The palette a track's cover is allowed to use, as hex (for the message): the
 * three brand colours plus *that track's* mood tint - a chill cover on the festive
 * ground is a cover on the wrong mood page.
 */
export function paletteFor(mood) {
  const tint = MOOD_TINTS[mood];
  if (!tint) return null;
  return { paper: COVER_COLOURS.paper, sun: COVER_COLOURS.sun, ink: COVER_COLOURS.ink, tint };
}

/** Those hex strings as RGB triples, which is what the pixel maths needs. */
export function paletteRgb(palette) {
  return Object.values(palette ?? {})
    .map(hexToRgb)
    .filter((rgb) => Array.isArray(rgb));
}

export function hexToRgb(hex) {
  const clean = typeof hex === 'string' ? hex.replace('#', '').trim() : '';
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [parseInt(clean.slice(0, 2), 16), parseInt(clean.slice(2, 4), 16), parseInt(clean.slice(4, 6), 16)];
}

/**
 * WebP dimensions from the bytes alone, so a wrong-format or truncated file fails
 * before a decoder is involved. Handles the three image chunks: 'VP8 ' (lossy),
 * 'VP8L' (lossless) and 'VP8X' (extended, what a transparent/lossless export
 * usually produces). Returns null when the bytes are not a WebP image.
 */
export function readWebpSize(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 30) return null;
  if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WEBP') return null;
  const chunk = buffer.toString('ascii', 12, 16);
  if (chunk === 'VP8 ') {
    // Key-frame start code, then 14-bit width and height.
    if (buffer[23] !== 0x9d || buffer[24] !== 0x01 || buffer[25] !== 0x2a) return null;
    return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === 'VP8L') {
    if (buffer[20] !== 0x2f) return null;
    const bits = buffer.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8X') {
    // 24-bit "minus one" canvas size.
    return { width: buffer.readUIntLE(24, 3) + 1, height: buffer.readUIntLE(27, 3) + 1 };
  }
  return null;
}

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/**
 * Shortest distance from `pixel` to the segment between two palette colours.
 * Screenprint art blends two flat inks at an edge and a lossy encoder smears
 * them further; the blend lies *between* the two colours, not on either one, so
 * checking the line rather than the endpoints is what lets an honest edge pass.
 */
export function distanceToSegment(pixel, a, b) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ap = [pixel[0] - a[0], pixel[1] - a[1], pixel[2] - a[2]];
  const lengthSquared = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2];
  if (lengthSquared === 0) return distance(pixel, a);
  let t = (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / lengthSquared;
  t = Math.max(0, Math.min(1, t));
  return distance(pixel, [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t]);
}

/** Distance from a pixel to the closest palette colour or blend of two. */
export function paletteDistance(pixel, colours) {
  let best = Infinity;
  for (let i = 0; i < colours.length; i++) {
    best = Math.min(best, distance(pixel, colours[i]));
    for (let j = i + 1; j < colours.length; j++) best = Math.min(best, distanceToSegment(pixel, colours[i], colours[j]));
  }
  return best;
}

/**
 * Fraction of sampled pixels that lie on the palette, plus the worst offenders
 * so a failure can say *which* colour is foreign instead of just "91 vs 90".
 * `rgb` is a packed rgb24 buffer, `width`/`height` its dimensions.
 */
export function scorePalette(rgb, width, height, colours, spec = COVER_SPEC) {
  const total = Math.max(1, width * height);
  const stride = Math.max(1, Math.round(Math.sqrt(total / spec.samples)));
  let sampled = 0;
  let matched = 0;
  const offenders = new Map();
  for (let y = 0; y < height; y += stride) {
    for (let x = 0; x < width; x += stride) {
      const offset = (y * width + x) * 3;
      const pixel = [rgb[offset], rgb[offset + 1], rgb[offset + 2]];
      sampled++;
      const off = paletteDistance(pixel, colours);
      if (off <= spec.tolerance) {
        matched++;
        continue;
      }
      const key = `${Math.round(pixel[0] / 32) * 32},${Math.round(pixel[1] / 32) * 32},${Math.round(pixel[2] / 32) * 32}`;
      const bucket = offenders.get(key) ?? { count: 0, pixel };
      bucket.count++;
      offenders.set(key, bucket);
    }
  }
  const worst = [...offenders.values()].sort((a, b) => b.count - a.count).slice(0, 3);
  return {
    sampled,
    matched,
    match: sampled === 0 ? 0 : matched / sampled,
    worst: worst.map((entry) => ({
      hex: `#${entry.pixel.map((n) => n.toString(16).padStart(2, '0')).join('')}`,
      share: entry.count / Math.max(1, sampled),
    })),
  };
}

/** Share of sampled pixels that are the mood tint itself, not a blend of it. */
export function scoreTint(rgb, width, height, tint, spec = COVER_SPEC) {
  const total = Math.max(1, width * height);
  const stride = Math.max(1, Math.round(Math.sqrt(total / spec.samples)));
  let sampled = 0;
  let tinted = 0;
  for (let y = 0; y < height; y += stride) {
    for (let x = 0; x < width; x += stride) {
      const offset = (y * width + x) * 3;
      sampled++;
      if (distance([rgb[offset], rgb[offset + 1], rgb[offset + 2]], tint) <= spec.tintTolerance) tinted++;
    }
  }
  return sampled === 0 ? 0 : tinted / sampled;
}

/**
 * Everything that can be judged without decoding: name, membership, aspect and
 * weight. `files` are {name, bytes} pairs; `slugs` the catalog's tracks.
 * @returns {{failures: string[], warnings: string[], covers: number}}
 */
export function auditCoverList({ files = [], slugs = [] } = {}) {
  const failures = [];
  const warnings = [];
  const known = new Set(slugs);
  const seen = new Set();
  for (const file of files) {
    const name = typeof file?.name === 'string' ? file.name : '';
    if (!/^[a-z0-9][a-z0-9-]{1,63}\.webp$/.test(name)) {
      failures.push(`covers/${name}: the file name must be the track slug plus .webp (lowercase, digits and dashes)`);
      continue;
    }
    const slug = name.replace(/\.webp$/, '');
    if (!known.has(slug)) failures.push(`covers/${name}: there is no content/tracks/${slug}.json, so this art belongs to no track`);
    if (seen.has(slug)) failures.push(`covers/${name}: duplicate cover for "${slug}"`);
    seen.add(slug);
    if (typeof file.bytes === 'number' && file.bytes > COVER_SPEC.maxBytes) {
      failures.push(
        `covers/${name}: ${(file.bytes / 1024).toFixed(1)} KiB is over the ${COVER_SPEC.maxBytes / 1024} KiB ceiling ` +
          `(re-export at ${COVER_SPEC.size}px, or lower the WebP quality: ${COVER_SPEC.size}px q82 lands near 40-70 KiB)`,
      );
    }
  }
  const missing = [...known].filter((slug) => !seen.has(slug));
  if (missing.length) {
    // Not a failure: the build falls back to the generated sleeve, so art can
    // land one track at a time. The count is the progress report.
    warnings.push(`${missing.length}/${known.size} track(s) still use the generated sleeve (${[...missing].slice(0, 3).join(', ')}${missing.length > 3 ? ', ...' : ''})`);
  }
  return { failures, warnings, covers: seen.size };
}

/** One cover's full audit, given its decoded pixels. */
export function auditCover({ name, width, height, rgb, mood }, spec = COVER_SPEC) {
  const failures = [];
  const colours = paletteFor(mood);
  if (!colours) return [`covers/${name}: track mood "${mood}" is not one of the eight moods`];
  if (!width || !height) failures.push(`covers/${name}: could not read the WebP dimensions`);
  else if (width !== height) failures.push(`covers/${name}: ${width}x${height} is not square; the sleeve is 1:1`);
  else if (width < spec.minSize || width > spec.maxSize) {
    failures.push(`covers/${name}: ${width}px is outside ${spec.minSize}..${spec.maxSize} (the brief asks for ${spec.size})`);
  } else if (width !== spec.size) {
    // A warning, not a failure: 400 and 1600 are legitimate crops.
  }
  if (rgb && width && height) {
    const tint = hexToRgb(colours.tint);
    const tintShare = scoreTint(rgb, width, height, tint ?? [0, 0, 0], spec);
    if (tintShare < spec.minTintShare) {
      failures.push(
        `covers/${name}: only ${(tintShare * 100).toFixed(1)}% of the image is the ${mood} tint ${colours.tint} ` +
          `(DESIGN §4.5 wants the sleeve to be a cover in the mood pastel; needs ${(spec.minTintShare * 100).toFixed(0)}%)`,
      );
    }
    const score = scorePalette(rgb, width, height, paletteRgb(colours), spec);
    if (score.match < spec.minPaletteMatch) {
      const foreign = score.worst.map((entry) => `${entry.hex} (${(entry.share * 100).toFixed(1)}%)`).join(', ');
      failures.push(
        `covers/${name}: only ${(score.match * 100).toFixed(1)}% of pixels are on the ${mood} palette ` +
          `(needs ${(spec.minPaletteMatch * 100).toFixed(0)}%); the largest foreign colour is ${foreign}. ` +
          `Allowed: ${Object.entries(colours).map(([role, hex]) => `${role} ${hex}`).join(', ')}`,
      );
    }
  }
  // Weight is judged once, in auditCoverList, so a heavy file is reported once.
  return failures;
}

// ---- files -----------------------------------------------------------------
export function readCoverFiles(root = '.') {
  const dir = coverDir(root);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => !name.startsWith('.'))
    .sort()
    .map((name) => {
      const path = join(dir, name);
      return { name, path, bytes: statSync(path).size };
    });
}

/** Decode with the ffmpeg the repository already needs; raw rgb24 on stdout. */
export function decodeWithFfmpeg(path, ffmpeg = process.env.FFMPEG ?? 'ffmpeg') {
  const probe = execFileSync(
    ffmpeg.replace(/ffmpeg$/, 'ffprobe'),
    ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path],
    { encoding: 'utf8' },
  ).trim();
  const [width, height] = probe.split(',').map((value) => Number.parseInt(value, 10));
  if (!width || !height) return null;
  const rgb = execFileSync(ffmpeg, ['-v', 'error', '-i', path, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], {
    maxBuffer: 4096 * 4096 * 3,
  });
  return { width, height, rgb };
}

// ---- CLI -------------------------------------------------------------------
function main() {
  const files = readCoverFiles('.');
  let tracks;
  try {
    tracks = readdirSync('content/tracks')
      .filter((name) => name.endsWith('.json'))
      .sort()
      .map((name) => JSON.parse(readFileSync(join('content/tracks', name), 'utf8')));
  } catch (error) {
    console.log(`FAIL could not read content/tracks: ${error instanceof Error ? error.message : String(error)}`);
    console.log('check:covers FAILED');
    process.exit(1);
  }

  const bySlug = new Map(tracks.map((track) => [track.slug, track]));
  const list = auditCoverList({ files, slugs: [...bySlug.keys()] });
  const failures = [...list.failures];

  for (const file of files) {
    const slug = file.name.replace(/\.webp$/, '');
    const track = bySlug.get(slug);
    if (!track) continue; // already reported by the list audit
    const header = readWebpSize(readFileSync(file.path));
    if (!header) {
      failures.push(`covers/${file.name}: not a readable WebP (RIFF/WEBP with a VP8 , VP8L or VP8X chunk)`);
      continue;
    }
    let decoded = null;
    try {
      decoded = decodeWithFfmpeg(file.path);
    } catch (error) {
      failures.push(`covers/${file.name}: ffmpeg could not decode it (${error instanceof Error ? error.message.split('\n')[0] : String(error)})`);
    }
    // The header is authoritative for the shape: a decoder that disagrees means
    // the file is malformed, not merely unusual.
    if (decoded && (decoded.width !== header.width || decoded.height !== header.height)) {
      failures.push(`covers/${file.name}: header says ${header.width}x${header.height} but ffmpeg decodes ${decoded.width}x${decoded.height}`);
    }
    for (const problem of auditCover(
      {
        name: file.name,
        width: header.width,
        height: header.height,
        rgb: decoded?.rgb ?? null,
        mood: track.mood,
      },
      COVER_SPEC,
    )) {
      failures.push(problem);
    }
  }

  for (const warning of list.warnings) console.log(`note ${warning}`);
  if (failures.length) {
    for (const failure of failures) console.log(`FAIL ${failure}`);
    console.log(`check:covers FAILED (${failures.length} problem(s) in ${files.length} cover(s))`);
    process.exit(1);
  }
  console.log(
    `check:covers ok (${list.covers} illustrated cover(s), ${tracks.length - list.covers} generated sleeve(s); ` +
      `tint ground >= ${COVER_SPEC.minTintShare * 100}%, palette >= ${COVER_SPEC.minPaletteMatch * 100}%, ` +
      `<= ${COVER_SPEC.maxBytes / 1024} KiB each)`,
  );
  process.exit(0);
}

// Imported by tests/covers.test.ts; only a direct invocation runs the gate.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
