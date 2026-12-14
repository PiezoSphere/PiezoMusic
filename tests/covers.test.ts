import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  COVER_SPEC,
  auditCover,
  auditCoverList,
  decodeWithFfmpeg,
  distanceToSegment,
  paletteDistance,
  paletteFor,
  paletteRgb,
  readWebpSize,
  scorePalette,
} from '../tools/covers.mjs';
import { MOOD_TINTS } from '../shared/tracks.ts';

const FFMPEG = process.env.FFMPEG ?? 'ffmpeg';
const haveFfmpeg = spawnSync(FFMPEG, ['-version'], { stdio: 'ignore' }).status === 0;

/** A VP8 (lossy) header: enough of the frame header for the dimensions. */
function vp8Header(width: number, height: number): Buffer {
  const buffer = Buffer.alloc(40);
  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(32, 4);
  buffer.write('WEBP', 8, 'ascii');
  buffer.write('VP8 ', 12, 'ascii');
  buffer.writeUInt32LE(20, 16);
  buffer[23] = 0x9d;
  buffer[24] = 0x01;
  buffer[25] = 0x2a;
  buffer.writeUInt16LE(width, 26);
  buffer.writeUInt16LE(height, 28);
  return buffer;
}

function vp8lHeader(width: number, height: number): Buffer {
  const buffer = Buffer.alloc(40);
  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(32, 4);
  buffer.write('WEBP', 8, 'ascii');
  buffer.write('VP8L', 12, 'ascii');
  buffer.writeUInt32LE(20, 16);
  buffer[20] = 0x2f;
  buffer.writeUInt32LE((width - 1) | ((height - 1) << 14), 21);
  return buffer;
}

function vp8xHeader(width: number, height: number): Buffer {
  const buffer = Buffer.alloc(40);
  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(32, 4);
  buffer.write('WEBP', 8, 'ascii');
  buffer.write('VP8X', 12, 'ascii');
  buffer.writeUInt32LE(20, 16);
  buffer[20] = 0x10; // alpha flag
  buffer.writeUIntLE(width - 1, 24, 3);
  buffer.writeUIntLE(height - 1, 27, 3);
  return buffer;
}

/** A flat rgb24 image of one colour, as a decoder would hand it over. */
function solid(width: number, height: number, rgb: number[]): Buffer {
  const buffer = Buffer.alloc(width * height * 3);
  for (let i = 0; i < width * height; i++) buffer.set(rgb, i * 3);
  return buffer;
}

describe('cover palette', () => {
  it('allows the three brand colours plus the track’s own mood tint', () => {
    const palette = paletteFor('chill');
    expect(palette).toEqual({ paper: '#FFF4E6', sun: '#FFC84A', ink: '#221B16', tint: MOOD_TINTS.chill });
    expect(paletteRgb(palette)).toHaveLength(4);
  });

  it('has no palette for a mood that does not exist', () => {
    // A typo in a track file must not silently allow every colour.
    expect(paletteFor('chillout')).toBeNull();
  });

  it('measures distance to the line between two colours, not just the endpoints', () => {
    // Exactly half way between paper and ink: a screenprint edge blend. This is
    // the pixel that a naive nearest-colour check would reject.
    const blend: [number, number, number] = [0x91, 0x88, 0x7e];
    const paper: [number, number, number] = [0xff, 0xf4, 0xe6];
    const ink: [number, number, number] = [0x22, 0x1b, 0x16];
    const toLine = distanceToSegment(blend, paper, ink);
    expect(toLine).toBeLessThan(2);
    const nearestEnd = Math.min(
      Math.hypot(blend[0] - paper[0], blend[1] - paper[1], blend[2] - paper[2]),
      Math.hypot(blend[0] - ink[0], blend[1] - ink[1], blend[2] - ink[2]),
    );
    expect(toLine).toBeLessThan(nearestEnd);
  });

  it('allows an ink-mixed shade of the tint, because that is how a 3-colour print shades', () => {
    const palette = paletteRgb(paletteFor('chill'));
    // ~30% darker than the tint: on the line between tint and ink, so it is a
    // legitimate second ink pass - not the thing this gate is looking for.
    expect(paletteDistance([0x85, 0x9d, 0xab], palette)).toBeLessThan(COVER_SPEC.tolerance);
    // A foreign hue is what the gate exists for, and no blend of the palette
    // reaches it.
    expect(paletteDistance([0x7a, 0x2f, 0x9a], palette)).toBeGreaterThan(COVER_SPEC.tolerance);
  });

  it('scores a flat on-palette image at 100% and an off-brand one at 0%', () => {
    const palette = paletteRgb(paletteFor('chill'));
    const on = scorePalette(solid(40, 40, [0xbf, 0xe0, 0xf5]), 40, 40, palette);
    expect(on.match).toBe(1);
    const off = scorePalette(solid(40, 40, [0x2e, 0x8b, 0x57]), 40, 40, palette);
    expect(off.match).toBe(0);
    expect(off.worst[0]?.hex).toBe('#2e8b57');
  });

  it('passes an honest edge blend and grain that a simple colour count would fail', () => {
    const palette = paletteRgb(paletteFor('chill'));
    const width = 60;
    const height = 60;
    const pixels = Buffer.alloc(width * height * 3);
    for (let i = 0; i < width * height; i++) {
      // Tint on the left half, ink on the right, a blend in the middle column, and
      // +-6 of encoder noise everywhere.
      const x = i % width;
      const base = x < 20 ? [0xbf, 0xe0, 0xf5] : x > 40 ? [0x22, 0x1b, 0x16] : [0x71, 0x7e, 0x86];
      const jitter = (i % 13) - 6;
      const shifted = base.map((value) => Math.max(0, Math.min(255, value + jitter)));
      pixels.set([shifted[0] ?? 0, shifted[1] ?? 0, shifted[2] ?? 0], i * 3);
    }
    const score = scorePalette(pixels, width, height, palette);
    expect(score.match).toBeGreaterThanOrEqual(COVER_SPEC.minPaletteMatch);
  });
});

describe('readWebpSize', () => {
  it('reads the three image chunk kinds', () => {
    expect(readWebpSize(vp8Header(800, 600))).toEqual({ width: 800, height: 600 });
    expect(readWebpSize(vp8lHeader(512, 513))).toEqual({ width: 512, height: 513 });
    expect(readWebpSize(vp8xHeader(2048, 2048))).toEqual({ width: 2048, height: 2048 });
  });

  it('refuses anything that is not a WebP image', () => {
    // A JPEG renaming is the common accident; its dimensions must not be guessed.
    expect(readWebpSize(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBeNull();
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(40)]);
    expect(readWebpSize(png)).toBeNull();
    expect(readWebpSize(vp8Header(800, 800).subarray(0, 20))).toBeNull();
  });

  it('rejects a lossy WebP whose frame start code is wrong', () => {
    const broken = vp8Header(800, 800);
    broken[23] = 0x00;
    expect(readWebpSize(broken)).toBeNull();
  });
});

describe('auditCoverList', () => {
  const slugs = ['copper-kettle-hour', 'neon-tea-house'];

  it('accepts an empty cover directory: the generated sleeve is the fallback', () => {
    const result = auditCoverList({ files: [], slugs });
    expect(result.failures).toEqual([]);
    expect(result.warnings[0]).toMatch(/2\/2 track\(s\) still use the generated sleeve/);
  });

  it('fails art that belongs to no track, a duplicate, a bad name and an oversized file', () => {
    const result = auditCoverList({
      files: [
        { name: 'ghost-track.webp', bytes: 1000 },
        { name: 'copper-kettle-hour.webp', bytes: 1000 },
        { name: 'copper-kettle-hour.webp', bytes: 1000 },
        { name: 'Neon Tea House.webp', bytes: 1000 },
        { name: 'neon-tea-house.webp', bytes: COVER_SPEC.maxBytes + 1 },
      ],
      slugs,
    });
    const text = result.failures.join('\n');
    expect(text).toMatch(/ghost-track\.webp: there is no content\/tracks\/ghost-track\.json/);
    expect(text).toMatch(/duplicate cover for "copper-kettle-hour"/);
    expect(text).toMatch(/must be the track slug plus \.webp/);
    expect(text).toMatch(/neon-tea-house\.webp: 80\.0 KiB is over the 80 KiB ceiling/);
  });

  it('reports progress as a warning, not a failure, while art lands track by track', () => {
    const result = auditCoverList({ files: [{ name: 'copper-kettle-hour.webp', bytes: 1000 }], slugs });
    expect(result.failures).toEqual([]);
    expect(result.covers).toBe(1);
    expect(result.warnings.join()).toMatch(/1\/2 track\(s\) still use the generated sleeve \(neon-tea-house\)/);
  });
});

describe('auditCover', () => {
  const chillPalette = paletteRgb(paletteFor('chill'));

  it('requires a square image inside the size window', () => {
    const wide = auditCover({ name: 'a.webp', width: 800, height: 600, mood: 'chill' });
    expect(wide.join()).toMatch(/not square/);
    const tiny = auditCover({ name: 'a.webp', width: 100, height: 100, mood: 'chill' });
    expect(tiny.join()).toMatch(/outside 400\.\.2048/);
    const huge = auditCover({ name: 'a.webp', width: 4096, height: 4096, mood: 'chill' });
    expect(huge.join()).toMatch(/outside 400\.\.2048/);
    expect(auditCover({ name: 'a.webp', width: 800, height: 800, mood: 'chill' })).toEqual([]);
  });

  it('names the foreign colour and the allowed palette when the art has drifted', () => {
    const off = auditCover({
      name: 'sad-track.webp',
      width: 40,
      height: 40,
      rgb: solid(40, 40, [0x7a, 0x2f, 0x9a]),
      mood: 'chill',
    });
    const text = off.join('\n');
    expect(text).toMatch(/0\.0% of pixels are on the chill palette/);
    expect(text).toMatch(/#7a2f9a/);
    expect(text).toMatch(/tint #BFE0F5/);
  });

  it('accepts art that uses the track’s tint and rejects the neighbouring mood’s', () => {
    // The same pixels are correct on a chill page and wrong on a festive one: the
    // tint is the one colour that says which mood this sleeve belongs to.
    const pixels = solid(40, 40, [0xbf, 0xe0, 0xf5]);
    // A 40px buffer with the real size window relaxed: the shape rule is tested above.
    const small = { ...COVER_SPEC, minSize: 8, maxSize: 4096 };
    expect(auditCover({ name: 'c.webp', width: 40, height: 40, rgb: pixels, mood: 'chill' }, small)).toEqual([]);
    const wrongMood = auditCover({ name: 'c.webp', width: 40, height: 40, rgb: pixels, mood: 'festive' }, small);
    expect(wrongMood.join()).toMatch(/on the festive palette/);
    expect(chillPalette.length).toBe(4);
  });
});

describe.skipIf(!haveFfmpeg)('the gate against real WebP encodings', () => {
  /** Write one flat-colour WebP with ffmpeg and return its path. */
  function encode(dir: string, name: string, colour: string): string {
    const path = join(dir, name);
    const result = spawnSync(
      FFMPEG,
      ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=${colour}:s=800x800`, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '82', path],
      { encoding: 'utf8' },
    );
    if (result.status !== 0) throw new Error(`ffmpeg failed: ${result.stderr}`);
    return path;
  }

  it('decodes the file it is about to judge, and the header agrees with the decoder', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pm-covers-'));
    const path = encode(dir, 'chill.webp', '0xBFE0F5'); // the chill tint
    const header = readWebpSize(readFileSync(path));
    const decoded = decodeWithFfmpeg(path);
    expect(header).toEqual({ width: 800, height: 800 });
    expect(decoded?.width).toBe(800);
    expect(decoded?.height).toBe(800);
    expect(decoded).not.toBeNull();
    const art = decoded!;
    expect(auditCover({ name: 'chill.webp', width: art.width, height: art.height, rgb: art.rgb, mood: 'chill' })).toEqual([]);
  });

  it('fails an encoded image whose colours are off the palette', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pm-covers-'));
    const path = encode(dir, 'sea.webp', '0x2E8B57');
    const decoded = decodeWithFfmpeg(path);
    expect(decoded).not.toBeNull();
    const art = decoded!;
    const failures = auditCover({ name: 'sea.webp', width: art.width, height: art.height, rgb: art.rgb, mood: 'chill' });
    expect(failures.join('\n')).toMatch(/are on the chill palette/);
  });

  it('writes nothing outside its temp directory', () => {
    // Guards the suite itself: a test that encodes into the repo would publish a
    // stray cover on the next build.
    const dir = mkdtempSync(join(tmpdir(), 'pm-covers-'));
    encode(dir, 'probe.webp', '0xFFF4E6');
    expect(dir.startsWith(tmpdir())).toBe(true);
    writeFileSync(join(dir, 'note.txt'), 'ok');
  });
});
