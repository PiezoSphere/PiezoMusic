import { describe, expect, it } from 'vitest';
import { readdirSync } from 'node:fs';
import { coverDataUrl, coverPlan, coverSvg } from '../shared/cover.ts';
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

  it('draws the same art for the same slug, whatever the mood', () => {
    const a = coverPlan(slugs[0]!, 'chill');
    const b = coverPlan(slugs[0]!, 'happy');
    expect(b.shapes.map((s) => [s.kind, s.cx, s.cy, s.radius])).toEqual(a.shapes.map((s) => [s.kind, s.cx, s.cy, s.radius]));
    expect(b.record).toEqual(a.record);
    expect(b.tint).not.toBe(a.tint);
  });

  it('has real composition variety: >=150 distinct shape sequences in 1000 slugs', () => {
    // Before: kind = KINDS[(seed + i * 2) % 5] made every composition a function
    // of seed % 5 — 15 distinct sequences out of 1000 slugs.
    const sequences = new Set(MANY.map((slug) => coverPlan(slug, 'chill').shapes.map((s) => s.kind).join('+')));
    expect(sequences.size).toBeGreaterThanOrEqual(150);
  });

  it('never repeats a shape kind inside one cover', () => {
    const repeats = MANY.filter((slug) => {
      const kinds = coverPlan(slug, 'chill').shapes.map((s) => s.kind);
      return new Set(kinds).size !== kinds.length;
    });
    expect(repeats).toEqual([]);
  });

  it('keeps every drawn shape inside the 400x400 viewBox', () => {
    const clipped: string[] = [];
    for (const slug of MANY) {
      for (const element of drawnBounds(coverSvg(slug, 'chill'))) {
        const [minX, maxX, minY, maxY] = [Math.min(...element.xs), Math.max(...element.xs), Math.min(...element.ys), Math.max(...element.ys)];
        // 3.5px of the centred 7px stroke reaches past the path itself.
        if (minX < 3.5 || minY < 3.5 || maxX > 400 - 3.5 || maxY > 400 - 3.5) clipped.push(`${slug} ${element.tag} ${minX},${minY}..${maxX},${maxY}`);
      }
    }
    expect(clipped).toEqual([]);
  });

  it('moves the corner record into all four corners', () => {
    const corners = new Set(MANY.map((slug) => coverPlan(slug, 'chill').corner));
    expect([...corners].sort()).toEqual([0, 1, 2, 3]);
    for (const slug of MANY) {
      const { corner, record } = coverPlan(slug, 'chill');
      const left = corner === 0 || corner === 2;
      const top = corner === 0 || corner === 1;
      expect(left ? record.cx < 100 : record.cx > 300, slug).toBe(true);
      expect(top ? record.cy < 100 : record.cy > 300, slug).toBe(true);
      // ...and inside the sleeve, with the stroke.
      expect(record.cx - record.radius).toBeGreaterThan(6);
      expect(record.cy - record.radius).toBeGreaterThan(6);
      expect(record.cx + record.radius).toBeLessThan(394);
      expect(record.cy + record.radius).toBeLessThan(394);
    }
  });

  it('makes every mood-tinted satellite overlap the lead shape', () => {
    const floating: string[] = [];
    for (const slug of MANY) {
      const plan = coverPlan(slug, 'chill');
      const lead = plan.shapes[0]!;
      for (const shape of plan.shapes.slice(1)) {
        if (shape.fill !== plan.tint) continue;
        const distance = Math.hypot(shape.cx - lead.cx, shape.cy - lead.cy);
        if (distance > lead.radius + shape.radius) floating.push(`${slug} ${distance.toFixed(1)}`);
      }
    }
    expect(floating).toEqual([]);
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

/** 1000 deterministic slugs: the entropy claim is about a catalog, not one cover. */
const MANY = Array.from({ length: 1000 }, (_, i) => `track-${i}`);

/** Every drawn element of a rendered sleeve, with the half-extent of its outline
 *  as a rectangle test against the 400x400 viewBox. Parsed rather than trusted:
 *  the claim is about the SVG that ships, not about the plan. */
function drawnBounds(svg: string): { tag: string; xs: number[]; ys: number[] }[] {
  const out: { tag: string; xs: number[]; ys: number[] }[] = [];
  for (const match of svg.matchAll(/<(circle|rect|polygon|path)\b([^>]*?)\/?>/g)) {
    const tag = match[1] as string;
    const attrs = match[2] as string;
    const num = (name: string): number => Number(new RegExp(`${name}='(-?[0-9.]+)'`).exec(attrs)?.[1] ?? NaN);
    if (tag === 'circle') {
      const cx = num('cx');
      const cy = num('cy');
      const r = num('r');
      out.push({ tag, xs: [cx - r, cx + r], ys: [cy - r, cy + r] });
    } else if (tag === 'rect') {
      const x = num('x');
      const y = num('y');
      const w = num('width');
      const h = num('height');
      // The ground is the sleeve itself, not a shape: it is meant to fill the box.
      if (w === 400 && h === 400) continue;
      out.push({ tag, xs: [x, x + w], ys: [y, y + h] });
    } else if (tag === 'polygon') {
      const points = (new RegExp(`points='([^']*)'`).exec(attrs)?.[1] ?? '').split(' ').filter(Boolean);
      const xs: number[] = [];
      const ys: number[] = [];
      for (const point of points) {
        const [px, py] = point.split(',').map(Number);
        xs.push(px as number);
        ys.push(py as number);
      }
      out.push({ tag, xs, ys });
    } else {
      // The half disc: 'M <x0> <cy> A <r> <r> 0 0 1 <x1> <cy> Z' — the arc flags
      // are numbers too, so the end point is the 8th number, not the 6th.
      const nums = (attrs.match(new RegExp(`d='([^']*)'`))?.[1] ?? '').match(/-?[0-9.]+/g)?.map(Number) ?? [];
      const x0 = nums[0] as number;
      const cy = nums[1] as number;
      const r = nums[2] as number;
      const x1 = nums[7] as number;
      out.push({ tag, xs: [x0, x1], ys: [cy - r, cy] });
    }
  }
  return out;
}

function slogs(): string[] {
  expect(slugs.length).toBeGreaterThan(0);
  return slugs;
}
