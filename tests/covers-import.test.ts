import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { COVER_SPEC, auditCover, decodeWithFfmpeg, readWebpSize } from '../tools/covers.mjs';
import { convertCover } from '../tools/covers-import.mjs';

const FFMPEG = process.env.FFMPEG ?? 'ffmpeg';
const haveFfmpeg = spawnSync(FFMPEG, ['-version'], { stdio: 'ignore' }).status === 0;

if (!haveFfmpeg && process.env.CI) {
  throw new Error('ffmpeg is missing from this CI job, so the cover import gate would skip itself (see .github/workflows/ci.yml)');
}

/** A master in the shape the image model delivers: 1024px, not square. */
function master(dir: string, name: string, colour = '0xBFE0F5'): string {
  const path = join(dir, name);
  const result = spawnSync(
    FFMPEG,
    ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=${colour}:s=1024x768`, '-frames:v', '1', path],
    { encoding: 'utf8' },
  );
  if (result.status !== 0) throw new Error(`ffmpeg failed: ${result.stderr}`);
  return path;
}

describe.skipIf(!haveFfmpeg)('covers:import', () => {
  it('crops a non-square master to the sleeve instead of squashing it', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pm-import-'));
    const source = master(dir, 'chill-track.png');
    const out = join(dir, 'out', 'chill-track.webp');
    convertCover(source, out);

    const header = readWebpSize(readFileSync(out));
    expect(header).toEqual({ width: COVER_SPEC.size, height: COVER_SPEC.size });
    const decoded = decodeWithFfmpeg(out);
    expect(decoded?.width).toBe(COVER_SPEC.size);
    expect(decoded?.height).toBe(COVER_SPEC.size);
  });

  it('re-encodes a 1024px PNG well under the weight ceiling', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pm-import-'));
    const source = master(dir, 'flat.png');
    expect(statSync(source).size).toBeGreaterThan(1000);
    const out = join(dir, 'out', 'flat.webp');
    convertCover(source, out);
    expect(statSync(out).size).toBeLessThanOrEqual(COVER_SPEC.maxBytes);
  });

  it('hands back the gate’s verdict on what it wrote, so it cannot report a false pass', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pm-import-'));
    // A tint-only master passes; a foreign colour fails the same check the build runs.
    const good = join(dir, 'good.webp');
    convertCover(master(dir, 'good.png', '0xBFE0F5'), good);
    const decodedGood = decodeWithFfmpeg(good);
    expect(decodedGood).not.toBeNull();
    expect(
      auditCover({ name: 'good.webp', width: decodedGood!.width, height: decodedGood!.height, rgb: decodedGood!.rgb, mood: 'chill' }),
    ).toEqual([]);

    const bad = join(dir, 'bad.webp');
    convertCover(master(dir, 'bad.png', '0x2E8B57'), bad);
    const decodedBad = decodeWithFfmpeg(bad);
    expect(decodedBad).not.toBeNull();
    const failures = auditCover({ name: 'bad.webp', width: decodedBad!.width, height: decodedBad!.height, rgb: decodedBad!.rgb, mood: 'chill' });
    expect(failures.join('\n')).toMatch(/chill tint #BFE0F5/);
  });

  it('writes nothing into the repository from a test run', () => {
    const repoCovers = 'portal/public/covers';
    const before = new Set(readdirSync(repoCovers));
    const dir = mkdtempSync(join(tmpdir(), 'pm-import-'));
    convertCover(master(dir, 'probe.png'), join(dir, 'out', 'probe.webp'));
    expect([...readdirSync(repoCovers)].filter((name) => !before.has(name))).toEqual([]);
  });
});
