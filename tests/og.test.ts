import { describe, expect, it } from 'vitest';
import { inflateSync } from 'node:zlib';
import { Canvas, OG_HEIGHT, OG_WIDTH, crc32, encodePng, ogCard, rgbOf } from '../shared/og-image.ts';
import { MOODS, MOOD_TINTS } from '../shared/tracks.ts';

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Walks the chunk list of a PNG, verifying every CRC as it goes. */
function chunks(png: Buffer): { type: string; data: Buffer }[] {
  expect([...png.subarray(0, 8)]).toEqual(SIGNATURE);
  const out: { type: string; data: Buffer }[] = [];
  let offset = 8;
  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.subarray(offset + 4, offset + 8).toString('ascii');
    const data = png.subarray(offset + 8, offset + 8 + length);
    const crc = png.readUInt32BE(offset + 8 + length);
    expect(crc, `${type} checksum`).toBe(crc32(new Uint8Array(png.subarray(offset + 4, offset + 8 + length))));
    out.push({ type, data });
    offset += 12 + length;
  }
  return out;
}

describe('the PNG writer', () => {
  const png = encodePng(new Canvas(4, 3).fill([255, 0, 0]));

  it('writes IHDR, IDAT and IEND, in that order', () => {
    expect(chunks(png).map((chunk) => chunk.type)).toEqual(['IHDR', 'IDAT', 'IEND']);
  });

  it('declares the dimensions, 8-bit RGBA, no interlace', () => {
    const ihdr = chunks(png)[0]?.data as Buffer;
    expect(ihdr.readUInt32BE(0)).toBe(4);
    expect(ihdr.readUInt32BE(4)).toBe(3);
    expect(ihdr[8]).toBe(8);
    expect(ihdr[9]).toBe(6);
    expect(ihdr[12]).toBe(0);
  });

  it('inflates to one filter byte plus four channels per pixel, per row', () => {
    const idat = chunks(png)[1]?.data as Buffer;
    const raw = inflateSync(idat);
    expect(raw.length).toBe(3 * (1 + 4 * 4));
    for (let y = 0; y < 3; y++) expect(raw[y * (1 + 4 * 4)]).toBe(0);
    expect([...raw.subarray(1, 5)]).toEqual([255, 0, 0, 255]);
  });

  it('clips drawing to the canvas instead of writing outside the buffer', () => {
    const canvas = new Canvas(8, 8).fill([0, 0, 0]);
    canvas.rect(-4, -4, 100, 100, [1, 2, 3]);
    canvas.circle(100, 100, 20, [4, 5, 6]);
    expect([...canvas.pixels.subarray(0, 4)]).toEqual([1, 2, 3, 255]);
    expect(encodePng(canvas).length).toBeGreaterThan(0);
  });

  it('parses the palette it is given and falls back for junk', () => {
    expect(rgbOf('#FFC84A')).toEqual([255, 200, 74]);
    expect(rgbOf('nope')).toEqual([255, 244, 230]);
  });
});

describe('the Open Graph card', () => {
  it('is 1200x630, the size social clients crop around', () => {
    expect(OG_WIDTH).toBe(1200);
    expect(OG_HEIGHT).toBe(630);
    const ihdr = chunks(ogCard({}))[0]?.data as Buffer;
    expect(ihdr.readUInt32BE(0)).toBe(1200);
    expect(ihdr.readUInt32BE(4)).toBe(630);
  });

  it('is deterministic: the same track renders byte-identical bytes', () => {
    expect(ogCard({ mood: 'chill', seed: 'rain-on-the-coromandel' }).equals(ogCard({ mood: 'chill', seed: 'rain-on-the-coromandel' }))).toBe(
      true,
    );
  });

  it('differs per track and per mood, so no two shares are the same picture', () => {
    const a = ogCard({ mood: 'chill', seed: 'rain-on-the-coromandel' });
    const b = ogCard({ mood: 'chill', seed: 'neon-tea-house' });
    const c = ogCard({ mood: 'happy', seed: 'rain-on-the-coromandel' });
    expect(a.equals(b)).toBe(false);
    expect(a.equals(c)).toBe(false);
  });

  it('stays small enough that a share card is not a download', () => {
    for (const mood of MOODS) expect(ogCard({ mood, seed: `${mood}-seed` }).length, mood).toBeLessThan(40 * 1024);
    expect(MOOD_TINTS.chill).toBe('#BFE0F5');
  });
});
