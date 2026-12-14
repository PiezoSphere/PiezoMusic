// Seeded sleeve art (DESIGN §4.5): a 400x400 SVG built from the slug alone, so
// a track has the same cover on every build with no image files and no innerHTML.
// The algorithm keeps the ancestor's sticker shape (hash -> seeded PRNG -> a
// small drawn composition) but the object is a record sleeve: mood tint ground,
// two to four ink-outlined shapes, one paper disc.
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

type Kind = 'circle' | 'polygon' | 'square' | 'half' | 'triangle';

const KINDS: readonly Kind[] = ['circle', 'polygon', 'square', 'half', 'triangle'];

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

function shape(kind: Kind, cx: number, cy: number, size: number, fill: string, rand: () => number): string {
  const stroke = `stroke='${INK}' stroke-width='7' stroke-linejoin='round'`;
  if (kind === 'circle') {
    return `<circle cx='${n(cx)}' cy='${n(cy)}' r='${n(size)}' fill='${fill}' ${stroke}/>`;
  }
  if (kind === 'polygon') {
    const sides = 5 + Math.floor(rand() * 3);
    return `<polygon points='${polygonPoints(cx, cy, size, sides, rand() * Math.PI)}' fill='${fill}' ${stroke}/>`;
  }
  if (kind === 'square') {
    const side = size * 1.6;
    return `<rect x='${n(cx - side / 2)}' y='${n(cy - side / 2)}' width='${n(side)}' height='${n(side)}' rx='${n(size * 0.24)}' fill='${fill}' ${stroke}/>`;
  }
  if (kind === 'half') {
    // A half disc: the "tape / label" shape, always flat-edge down.
    const r = n(size);
    return `<path d='M ${n(cx - size)} ${n(cy)} A ${r} ${r} 0 0 1 ${n(cx + size)} ${n(cy)} Z' fill='${fill}' ${stroke}/>`;
  }
  return `<polygon points='${polygonPoints(cx, cy, size, 3, -Math.PI / 2)}' fill='${fill}' ${stroke}/>`;
}

/** The SVG markup for one sleeve. Deterministic on `slug`; `mood` only tints. */
export function coverSvg(slug: string, mood: Mood): string {
  const seed = fnv1a(`pm-cover:${slug}`);
  const rand = seededRandom(seed);
  const tint = MOOD_TINTS[mood] ?? MOOD_TINTS.chill;

  const count = 2 + Math.floor(rand() * 3); // 2..4 shapes
  const parts: string[] = [];

  for (let i = 0; i < count; i++) {
    const primary = i === 0;
    const angle = rand() * Math.PI * 2;
    const distance = primary ? 0 : 46 + rand() * 84;
    const cx = SIZE / 2 + Math.cos(angle) * distance;
    const cy = SIZE / 2 + Math.sin(angle) * distance;
    const radius = primary ? 104 + rand() * 30 : 32 + rand() * 40;
    const kind = KINDS[(seed + i * 2) % KINDS.length] as Kind;
    // The lead shape takes the sun or paper fill; satellites alternate paper.
    const fill = primary ? (seed % 5 === 0 ? SUN : PAPER) : i % 2 === 0 ? PAPER : tint;
    parts.push(shape(kind, cx, cy, radius, fill, rand));
  }

  // A paper disc reads as a record behind the composition, and the sleeve edge
  // line keeps the art from floating when the mood tint is pale.
  const discR = 26 + Math.floor(rand() * 10);
  const discX = 56 + rand() * 8;
  const discY = SIZE - 56 - rand() * 8;
  parts.push(`<circle cx='${n(discX)}' cy='${n(discY)}' r='${discR}' fill='${PAPER}' stroke='${INK}' stroke-width='6'/>`);
  parts.push(`<circle cx='${n(discX)}' cy='${n(discY)}' r='${n(discR * 0.28)}' fill='${INK}'/>`);

  return `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${SIZE} ${SIZE}' width='${SIZE}' height='${SIZE}'><rect width='${SIZE}' height='${SIZE}' fill='${tint}'/>${parts.join('')}</svg>`;
}

/** The same art as a data URL, ready for `<img src>` or `url('…')`. */
export function coverDataUrl(slug: string, mood: Mood): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(coverSvg(slug, mood))}`;
}
