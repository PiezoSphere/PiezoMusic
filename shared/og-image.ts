// Open Graph cards, generated at build time with no image pipeline and no
// dependency: a few flat shapes are drawn into a pixel buffer and written as a
// PNG (IHDR/IDAT/IEND over node:zlib).
//
// Why a PNG at all: the sleeves are `data:image/svg+xml` URLs, and most crawlers
// (Facebook, LinkedIn, Slack, iMessage, Twitter) refuse to render a data: URL as
// a preview, so every share of every track showed an empty card. A real file per
// track is what they accept, and it has to be a raster format.
//
// Why not a preview service or a headless browser screenshot: both are a runtime
// dependency and a network call in the middle of a static build. This function is
// pure (same slug and mood -> byte-identical PNG) and costs milliseconds.
//
// There is no text in the card: rasterising type needs a font pipeline, which is
// exactly the weight this was supposed to avoid. The name of the track travels
// with `og:title` and `og:image:alt`; the image is the sleeve the page shows, in
// the mood's colour, with the slug's own pattern on it.
import { deflateSync } from 'node:zlib';
import { fnv1a, seededRandom, MOOD_TINTS, type Mood } from './tracks.ts';
import { OG_CARD_HEIGHT, OG_CARD_WIDTH } from './seo.ts';

/** 1.91:1, the size Facebook, Twitter and LinkedIn crop around (shared/seo.ts). */
export const OG_WIDTH = OG_CARD_WIDTH;
export const OG_HEIGHT = OG_CARD_HEIGHT;

export const OG_PAPER = '#FFF4E6';
const CARD = '#FFF9F0';
const INK = '#221B16';
const SUN = '#FFC84A';

export type Rgb = readonly [number, number, number];

/** `#RRGGBB` -> three channels. Anything else is treated as the paper colour. */
export function rgbOf(hex: string): Rgb {
  const match = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return [255, 244, 230];
  const value = parseInt(match[1] as string, 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

/** A flat RGBA canvas. Every drawing call is an axis-aligned fill; that is all a
 *  sticker-shaped card needs, and it keeps this file readable. */
export class Canvas {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8Array;

  constructor(width: number = OG_WIDTH, height: number = OG_HEIGHT) {
    this.width = width;
    this.height = height;
    this.pixels = new Uint8Array(width * height * 4);
  }

  fill(colour: Rgb): this {
    const [r, g, b] = colour;
    for (let i = 0; i < this.pixels.length; i += 4) {
      this.pixels[i] = r;
      this.pixels[i + 1] = g;
      this.pixels[i + 2] = b;
      this.pixels[i + 3] = 255;
    }
    return this;
  }

  /** Fill a rectangle, clipped to the canvas. */
  rect(x: number, y: number, w: number, h: number, colour: Rgb): this {
    const [r, g, b] = colour;
    const x0 = Math.max(0, Math.round(x));
    const y0 = Math.max(0, Math.round(y));
    const x1 = Math.min(this.width, Math.round(x + w));
    const y1 = Math.min(this.height, Math.round(y + h));
    for (let py = y0; py < y1; py++) {
      let index = (py * this.width + x0) * 4;
      for (let px = x0; px < x1; px++) {
        this.pixels[index] = r;
        this.pixels[index + 1] = g;
        this.pixels[index + 2] = b;
        this.pixels[index + 3] = 255;
        index += 4;
      }
    }
    return this;
  }

  /** Fill a disc (a ring is a disc with a second disc punched on top). */
  circle(cx: number, cy: number, radius: number, colour: Rgb): this {
    const [r, g, b] = colour;
    const r2 = radius * radius;
    const x0 = Math.max(0, Math.floor(cx - radius));
    const x1 = Math.min(this.width, Math.ceil(cx + radius));
    const y0 = Math.max(0, Math.floor(cy - radius));
    const y1 = Math.min(this.height, Math.ceil(cy + radius));
    for (let py = y0; py < y1; py++) {
      const dy = py + 0.5 - cy;
      let index = (py * this.width + x0) * 4;
      for (let px = x0; px < x1; px++) {
        const dx = px + 0.5 - cx;
        if (dx * dx + dy * dy <= r2) {
          this.pixels[index] = r;
          this.pixels[index + 1] = g;
          this.pixels[index + 2] = b;
          this.pixels[index + 3] = 255;
        }
        index += 4;
      }
    }
    return this;
  }
}

// ---- PNG writer ------------------------------------------------------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(buffer: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) crc = (CRC_TABLE[(crc ^ buffer[i]!) & 0xff]! ^ (crc >>> 8)) >>> 0;
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Buffer {
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  Buffer.from(data).copy(out, 8);
  const crcInput = out.subarray(4, 8 + data.length);
  out.writeUInt32BE(crc32(new Uint8Array(crcInput)), 8 + data.length);
  return out;
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Encodes a canvas as a PNG: 8-bit RGBA, filter type 0 on every row, one zlib
 * stream. `deflateSync` at max level is a build-time cost of a few milliseconds
 * per card, and it is what keeps a flat 1200x630 card at a few kilobytes.
 */
export function encodePng(canvas: Canvas): Buffer {
  const { width, height, pixels } = canvas;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(pixels.buffer, pixels.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type: truecolour + alpha
  ihdr[10] = 0; // deflate
  ihdr[11] = 0; // adaptive filtering
  ihdr[12] = 0; // no interlace

  return Buffer.concat([
    PNG_SIGNATURE,
    chunk('IHDR', new Uint8Array(ihdr)),
    chunk('IDAT', new Uint8Array(deflateSync(raw, { level: 9 }))),
    chunk('IEND', new Uint8Array(0)),
  ]);
}

// ---- the card --------------------------------------------------------------

export interface OgCard {
  /** Mood tint for the ground; undefined means the paper card (site, credits). */
  mood?: Mood | undefined;
  /** Seed for the sleeve pattern: a track slug, or a fixed word for the site. */
  seed?: string | undefined;
}

/**
 * Draws one card and returns the PNG bytes. Layout: the sleeve (the record) on
 * the left, the seeded bars the SVG cover also uses on the right. Same flat
 * shapes, same palette, same rules as the site: no gradient, no shadow, mood
 * colour never without the mood's ink.
 */
export function ogCard({ mood, seed = 'piezosphere' }: OgCard = {}): Buffer {
  const canvas = new Canvas();
  const ground = mood ? rgbOf(MOOD_TINTS[mood] ?? OG_PAPER) : rgbOf(OG_PAPER);
  canvas.fill(ground);

  const hash = fnv1a(`pm-og:${seed}`);
  const random = seededRandom(hash);

  // The sleeve: a paper square, drawn 12px into the card so the 3px white edge
  // the site uses has room, with a black record at its centre.
  const sleeve = 470;
  const left = 96;
  const top = Math.round((OG_HEIGHT - sleeve) / 2);
  canvas.rect(left, top, sleeve, sleeve, rgbOf(CARD));
  const centreX = left + sleeve / 2;
  const centreY = top + sleeve / 2;
  canvas.circle(centreX, centreY, sleeve * 0.4, rgbOf(INK));
  canvas.circle(centreX, centreY, sleeve * 0.16, rgbOf(SUN));
  canvas.circle(centreX, centreY, sleeve * 0.035, rgbOf(CARD));
  // One pressing mark off-centre, so the disc reads as a record and not a target.
  canvas.circle(centreX + sleeve * 0.24, centreY - sleeve * 0.13, sleeve * 0.022, rgbOf(CARD));

  // The seeded bars: 3-7 blocks, in the order the slug's PRNG chooses, so two
  // tracks in one mood are still different cards.
  const count = 3 + Math.floor(random() * 5);
  const block = 66;
  const gap = 26;
  const right = left + sleeve + 96;
  const bottom = top + sleeve - block;
  for (let i = 0; i < count; i++) {
    const tall = Math.round(block * (0.6 + random() * 0.8));
    canvas.rect(right + i * (block + gap), bottom + (block - tall), block, tall, rgbOf(INK));
  }

  return encodePng(canvas);
}
