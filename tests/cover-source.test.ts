import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { COVER_URL_PREFIX, clearCoverCache, coverUrl } from '../shared/cover-source.ts';
import { coverDataUrl } from '../shared/cover.ts';

/** A throwaway cover directory, so the test never touches portal/public/. */
function scratch(): string {
  return mkdtempSync(join(tmpdir(), 'pm-cover-source-'));
}

describe('coverUrl', () => {
  it('uses the generated sleeve when no art has been dropped in', () => {
    const dir = scratch();
    clearCoverCache();
    expect(coverUrl('copper-kettle-hour', 'chill', dir)).toBe(coverDataUrl('copper-kettle-hour', 'chill'));
  });

  it('uses the illustrated art as soon as the file exists', () => {
    const dir = scratch();
    writeFileSync(join(dir, 'copper-kettle-hour.webp'), 'x');
    clearCoverCache();
    expect(coverUrl('copper-kettle-hour', 'chill', dir)).toBe(`${COVER_URL_PREFIX}copper-kettle-hour.webp`);
  });

  it('decides per track, so art can land one song at a time', () => {
    const dir = scratch();
    writeFileSync(join(dir, 'neon-tea-house.webp'), 'x');
    clearCoverCache();
    expect(coverUrl('neon-tea-house', 'chill', dir)).toBe('/covers/neon-tea-house.webp');
    expect(coverUrl('ferry-lantern', 'chill', dir)).toBe(coverDataUrl('ferry-lantern', 'chill'));
  });

  it('is memoised per directory, and the cache is what a rebuild needs to clear', () => {
    const dir = scratch();
    clearCoverCache();
    // Asked before the art exists: the answer is cached, so a build that writes
    // covers mid-run cannot flip halfway through the page set.
    expect(coverUrl('harbour-fog', 'sleep', dir)).toBe(coverDataUrl('harbour-fog', 'sleep'));
    writeFileSync(join(dir, 'harbour-fog.webp'), 'x');
    expect(coverUrl('harbour-fog', 'sleep', dir)).toBe(coverDataUrl('harbour-fog', 'sleep'));
    clearCoverCache();
    expect(coverUrl('harbour-fog', 'sleep', dir)).toBe('/covers/harbour-fog.webp');
  });

  it('ignores a file that is not a .webp, so a stray export cannot be served as art', () => {
    const dir = scratch();
    mkdirSync(join(dir, 'nested'));
    writeFileSync(join(dir, 'copper-kettle-hour.png'), 'x');
    clearCoverCache();
    expect(coverUrl('copper-kettle-hour', 'chill', dir)).toBe(coverDataUrl('copper-kettle-hour', 'chill'));
    rmSync(dir, { recursive: true, force: true });
  });

  it('falls back rather than throwing when the directory does not exist yet', () => {
    const dir = join(scratch(), 'not-created');
    clearCoverCache();
    expect(coverUrl('nine-lamps', 'festive', dir)).toBe(coverDataUrl('nine-lamps', 'festive'));
  });
});
