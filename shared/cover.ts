// Seeded sleeve art (DESIGN §4.5): a 400x400 SVG built from the slug alone, so
// a track has the same cover on every build with no image files and no innerHTML.
// The algorithm keeps the ancestor's sticker shape (hash -> seeded PRNG -> a
// small drawn composition) but the object is a record sleeve: mood tint ground,
// two to four ink-outlined shapes, one paper record.
//
// Variety is the point: an earlier version drew `kind = KINDS[(seed + i*2) % 5]`,
// which made the whole composition a function of `seed % 5` — 1000 slugs produced
// 15 distinct shape sequences and half the catalog shared a cover. The kinds now
// come from a seeded Fisher-Yates permutation, the count, radius, distance, angle
// and record corner all come from the same stream, and the test in
// tests/cover.test.ts pins the measured entropy (>=150 sequences in 1000 slugs).
//
// Returned as `data:image/svg+xml;utf8,<encoded>`: usable in <img src> and in a
// CSS url() (the CSP allows img-src 'self' data:). Attributes are single-quoted
// and the result is URI-encoded, so the data URL never contains a `"` and can
// never break out of an HTML attribute.
import { fnv1a, seededRandom, MOOD_TINTS, type Mood } from './tracks.ts';

const INK = '#221B16';
const PAPER = '#FFF9F0';
const SUN = '#FFC84A';
const SIZE = 400;
const CENTRE = SIZE / 2;
/** Every drawn outline stays inside this radius of the sleeve centre, so the
 *  400x400 viewBox never clips a shape (the centred 7px stroke adds 3.5px). */
const BOUND = 196;
/** Distance of the corner record from the nearest sleeve edges. */
const CORNER_INSET = 56;

export type Kind = 'circle' | 'polygon' | 'square' | 'half' | 'triangle';

export const COVER_KINDS: readonly Kind[] = ['circle', 'polygon', 'square', 'half', 'triangle'];

export type CoverRole = 'lead' | 'satellite';

/** One drawn motif, as planned. `coverSvg` renders exactly this. */
export interface CoverShape {
  kind: Kind;
  role: CoverRole;
  cx: number;
  cy: number;
  /** The radius the shape is drawn at (a square's half-side is 0.8 x this). */
  radius: number;
  /** Half-extent of the drawn outline: equal to `radius`, except for a square,
   *  whose corners reach 0.8 * sqrt(2) x radius. */
  extent: number;
  fill: string;
  stroke: number;
}

export interface CoverRecord {
  cx: number;
  cy: number;
  radius: number;
  spindle: number;
}

export interface CoverPlan {
  tint: string;
  shapes: CoverShape[];
  record: CoverRecord;
  /** 0 top-left, 1 top-right, 2 bottom-left, 3 bottom-right. */
  corner: number;
}

function n(value: number): string {
  return value.toFixed(1);
}

function polygonPoints(cx: number, cy: number, radius: number, sides: number, rotation: number): string {
  const points: string[] = [];
  for (let i = 0; i < sides; i++) {
    const angle = rotation + (i / sides) * Math.PI * 2;
    points.push(`${n(cx + Math.cos(angle) * radius)},${n(cy + Math.sin(angle) * radius)}`);
  }
  return points.join(' ');
}

/** How far the outline reaches from the centre. The square is drawn at side
 *  1.6 * radius, so its corners sit 0.8 * sqrt(2) x radius from the centre;
 *  everything else is bounded by the radius it is drawn at. */
export function extentOf(kind: Kind, radius: number): number {
  return kind === 'square' ? radius * 0.8 * Math.SQRT2 : radius;
}

/** Fisher-Yates over a copy, driven by the seeded stream: a permutation is what
 *  guarantees no cover repeats a shape kind, which modulo arithmetic cannot. */
function permutation<T>(items: readonly T[], rand: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const swap = out[i] as T;
    out[i] = out[j] as T;
    out[j] = swap;
  }
  return out;
}

/**
 * The deterministic composition of one sleeve. Pure and exported so the test can
 * assert the plan (kinds, bounds, entropy) without re-parsing SVG.
 */
export function coverPlan(slug: string, mood: Mood): CoverPlan {
  const seed = fnv1a(`pm-cover:${slug}`);
  // A different stream from the tilt/cover seed itself: `seed ^ golden ratio`
  // decorrelates the layout from the slug hash's low bits.
  const rand = seededRandom(seed ^ 0x9e3779b9);
  const tint = MOOD_TINTS[mood] ?? MOOD_TINTS.chill;

  const kinds = permutation(COVER_KINDS, rand);
  const count = 2 + Math.floor(rand() * 3); // 2..4

  const shapes: CoverShape[] = [];
  const leadRadius = 104 + rand() * 30;
  shapes.push({
    kind: kinds[0] as Kind,
    role: 'lead',
    cx: CENTRE,
    cy: CENTRE,
    radius: leadRadius,
    extent: extentOf(kinds[0] as Kind, leadRadius),
    fill: seed % 5 === 0 ? SUN : PAPER,
    stroke: 7,
  });

  for (let i = 1; i < count; i++) {
    const kind = kinds[i % kinds.length] as Kind;
    const radius = 30 + rand() * 32;
    const extent = extentOf(kind, radius);
    const angle = rand() * Math.PI * 2;
    const fill = i % 2 === 0 ? PAPER : tint;
    let distance = 92 + rand() * 38;
    // A mood-tinted satellite is the mood reaching into the sleeve, so it has to
    // touch the lead shape instead of floating in the corner.
    if (fill === tint) distance = Math.min(distance, leadRadius + radius - 12);
    // ...but the sleeve edge wins: the distance is capped so the outline stays
    // inside BOUND on the tightest axis (cos/sin is where the shape reaches).
    const reach = Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
    distance = Math.min(distance, (BOUND - extent) / reach);
    const cx = CENTRE + Math.cos(angle) * distance;
    const cy = CENTRE + Math.sin(angle) * distance;
    shapes.push({ kind, role: 'satellite', cx, cy, radius, extent, fill, stroke: 6 });
  }

  // The record moves per seed: one fixed corner for every cover was half of the
  // "these all look the same" problem.
  const corner = seed % 4;
  const jitterX = (rand() * 2 - 1) * 8;
  const jitterY = (rand() * 2 - 1) * 8;
  const radius = 26 + rand() * 10;
  const record: CoverRecord = {
    cx: (corner === 0 || corner === 2 ? CORNER_INSET : SIZE - CORNER_INSET) + jitterX,
    cy: (corner === 0 || corner === 1 ? CORNER_INSET : SIZE - CORNER_INSET) + jitterY,
    radius,
    spindle: radius * 0.28,
  };

  return { tint, shapes, record, corner };
}

/** The SVG markup for one sleeve. Deterministic on `slug`; `mood` only tints. */
export function coverSvg(slug: string, mood: Mood): string {
  const plan = coverPlan(slug, mood);
  // A second stream for the per-shape silhouettes (polygon side count and
  // rotation): the plan stays a plain description, the drawing stays seeded.
  const rand = seededRandom(fnv1a(`pm-cover-detail:${slug}`));
  const parts: string[] = [];

  for (const shape of plan.shapes) {
    parts.push(renderShape(shape, rand));
  }

  parts.push(
    `<circle cx='${n(plan.record.cx)}' cy='${n(plan.record.cy)}' r='${n(plan.record.radius)}' fill='${PAPER}' stroke='${INK}' stroke-width='6'/>`,
  );
  parts.push(`<circle cx='${n(plan.record.cx)}' cy='${n(plan.record.cy)}' r='${n(plan.record.spindle)}' fill='${INK}'/>`);

  return `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${SIZE} ${SIZE}' width='${SIZE}' height='${SIZE}'><rect width='${SIZE}' height='${SIZE}' fill='${plan.tint}'/>${parts.join('')}</svg>`;
}

/** One motif. Polygon side count and rotation are per-shape seeded, so two
 *  covers that share a kind still never share a silhouette. */
function renderShape(shape: CoverShape, rand: () => number): string {
  const stroke = `stroke='${INK}' stroke-width='${shape.stroke}' stroke-linejoin='round'`;
  const { kind, cx, cy, radius, fill } = shape;
  if (kind === 'circle') {
    return `<circle cx='${n(cx)}' cy='${n(cy)}' r='${n(radius)}' fill='${fill}' ${stroke}/>`;
  }
  if (kind === 'polygon') {
    const sides = 5 + Math.floor(rand() * 3);
    return `<polygon points='${polygonPoints(cx, cy, radius, sides, rand() * Math.PI)}' fill='${fill}' ${stroke}/>`;
  }
  if (kind === 'square') {
    const side = radius * 1.6;
    return `<rect x='${n(cx - side / 2)}' y='${n(cy - side / 2)}' width='${n(side)}' height='${n(side)}' rx='${n(radius * 0.24)}' fill='${fill}' ${stroke}/>`;
  }
  if (kind === 'half') {
    // A half disc: the "tape / label" shape, always flat-edge down.
    const r = n(radius);
    return `<path d='M ${n(cx - radius)} ${n(cy)} A ${r} ${r} 0 0 1 ${n(cx + radius)} ${n(cy)} Z' fill='${fill}' ${stroke}/>`;
  }
  return `<polygon points='${polygonPoints(cx, cy, radius, 3, -Math.PI / 2)}' fill='${fill}' ${stroke}/>`;
}

/** The same art as a data URL, ready for `<img src>` or `url('…')`. */
export function coverDataUrl(slug: string, mood: Mood): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(coverSvg(slug, mood))}`;
}
