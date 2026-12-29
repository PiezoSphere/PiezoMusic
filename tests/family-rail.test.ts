import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (path: string): string => readFileSync(join(process.cwd(), path), 'utf8');

describe('PiezoSphere family rail', () => {
  it('links all three verticals and marks the current one', () => {
    const rail = read('portal/src/components/FamilyRail.astro');
    expect(rail).toContain('https://games.piezosphere.com/');
    expect(rail).toContain('https://music.piezosphere.com/');
    expect(rail).toContain('https://money.piezosphere.com/');
    expect(rail).toContain('aria-current={isCurrent ? \'page\' : undefined}');
    expect(rail).toContain('placement?: \'rail\' | \'footer\'');
  });

  it('mounts the desktop rail and the footer fallback', () => {
    const base = read('portal/src/layouts/Base.astro');
    expect(base).toContain('FamilyRail current="music" placement="rail"');
    expect(base).toContain('FamilyRail current="music" placement="footer"');
  });
});
