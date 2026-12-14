// Types for tools/covers.mjs (the cover gate). Kept next to the .mjs so the
// tests and any TypeScript caller see the same shape the script returns.
import type { Mood } from '../shared/tracks.ts';

export interface CoverSpec {
  size: number;
  minSize: number;
  maxSize: number;
  maxBytes: number;
  minPaletteMatch: number;
  minTintShare: number;
  tintTolerance: number;
  tolerance: number;
  samples: number;
}

export type Palette = Record<'paper' | 'sun' | 'ink' | 'tint', string>;
export type Rgb = [number, number, number];

export const COVER_SPEC: CoverSpec;
export const COVER_COLOURS: Record<'paper' | 'sun' | 'ink', string>;

export function paletteFor(mood: string): Palette | null;
export function paletteRgb(palette: Palette | null): Rgb[];
export function hexToRgb(hex: string): Rgb | null;
export function readWebpSize(buffer: Buffer): { width: number; height: number } | null;
export function distanceToSegment(pixel: Rgb, a: Rgb, b: Rgb): number;
export function paletteDistance(pixel: Rgb, colours: Rgb[]): number;

export interface PaletteScore {
  sampled: number;
  matched: number;
  match: number;
  worst: { hex: string; share: number }[];
}

export function scoreTint(rgb: Buffer | Uint8Array, width: number, height: number, tint: Rgb, spec?: CoverSpec): number;

export function scorePalette(rgb: Buffer | Uint8Array, width: number, height: number, colours: Rgb[], spec?: CoverSpec): PaletteScore;

export interface CoverFile {
  name: string;
  bytes: number;
  path?: string;
}

export interface CoverListAudit {
  failures: string[];
  warnings: string[];
  covers: number;
}

export function auditCoverList(input: { files?: CoverFile[]; slugs?: string[] }): CoverListAudit;

export function auditCover(
  cover: { name: string; width: number; height: number; rgb?: Buffer | Uint8Array | null; mood: string },
  spec?: CoverSpec,
): string[];

export function readCoverFiles(root?: string): CoverFile[];
export function decodeWithFfmpeg(path: string, ffmpeg?: string): { width: number; height: number; rgb: Buffer } | null;

export type { Mood };
