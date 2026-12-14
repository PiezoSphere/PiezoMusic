import { describe, expect, it } from 'vitest';
import { readdirSync } from 'node:fs';
import { coverDataUrl, coverSvg } from '../shared/cover.ts';
import { MOODS } from '../shared/tracks.ts';

const slugs = readdirSync('content/tracks')
  .filter((name) => name.endsWith('.json'))
  .map((name) => name.replace(/\.json$/, ''))
  .sort();

describe('sleeve cover art', () => {
  it('is byte-identical for the same slug and mood', () => {
    for (const slug of slogs()) {
      expect(coverSvg(slug, 'chill')).toBe(coverSvg(slug, 'chill'));
      expect(coverDataUrl(slug, 'focus')).toBe(coverDataUrl(slug, 'focus'));
    }
  });

  it('differs between slugs and stays the same shape across moods', () => {
    const a = coverSvg(slugs[0]!, 'chill');
    const b = coverSvg(slugs[1]!, 'chill');
    expect(a).not.toBe(b);
    // The mood only re-tints: the drawn geometry is slug-derived.
    const warm = coverSvg(slugs[0]!, 'happy');
    expect(warm.length).toBe(a.length);
  });

  it('is a data URL that can sit inside an HTML attribute', () => {
    for (const slug of slogs()) {
      for (const mood of MOODS) {
        const url = coverDataUrl(slug, mood);
        expect(url.startsWith('data:image/svg+xml;utf8,')).toBe(true);
        expect(url.includes('"'), `${slug}/${mood} data URL holds a double quote`).toBe(false);
        expect(coverSvg(slug, mood).includes('"'), `${slug}/${mood} SVG holds a double quote`).toBe(false);
        // Twelve covers per mood page ride in the HTML: keep each one small.
        expect(url.length).toBeLessThan(1400);
      }
    }
  });

  it('draws a 400x400 sleeve on the mood tint with ink-outlined shapes', () => {
    const svg = coverSvg(slugs[0]!, 'chill');
    expect(svg.startsWith('<svg ')).toBe(true);
    expect(svg).toContain("viewBox='0 0 400 400'");
    expect(svg).toContain("fill='#BFE0F5'"); // chill tint
    expect(svg).toContain("stroke='#221B16'"); // ink outlines
    expect(svg).toContain('<rect');
    const shapes = (svg.match(/<(circle|polygon|rect|path)\b/g) ?? []).length;
    expect(shapes).toBeGreaterThanOrEqual(4); // 2-4 motifs + the disc + its spindle
  });

  it('uses the mood tint of every mood', () => {
    const tintByMood: Record<string, string> = {
      chill: '#BFE0F5',
      focus: '#D9CCF5',
      happy: '#FFE08A',
      romantic: '#F8C8D8',
      sad: '#C9D4E0',
      workout: '#FFD0B8',
      festive: '#F6B8A0',
      sleep: '#BFE8D2',
    };
    for (const mood of MOODS) {
      expect(coverSvg(slugs[0]!, mood)).toContain(`fill='${tintByMood[mood]}'`);
    }
  });
});

function slogs(): string[] {
  expect(slugs.length).toBeGreaterThan(0);
  return slugs;
}
