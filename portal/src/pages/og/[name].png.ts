// /og/site.png, /og/mood-<mood>.png, /og/track-<slug>.png — the Open Graph
// preview card for every page that can be shared.
//
// The sleeves are SVG data: URLs, and crawlers will not render a data: URL as a
// preview, so a shared track used to show an empty card. These are real PNG files
// rendered at build time from the same mood colour and the same seeded pattern
// the page uses (shared/og-image.ts), with no image pipeline and no dependency.
//
// One card per page kind, not one global card: a mood page previews in its mood,
// and a track page previews as that track's sleeve. That is the whole reason the
// endpoint is dynamic - the alternative (a single site-wide card) would make every
// share identical, which is the state this replaces.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { MOODS, type Mood } from '../../../../shared/tracks.ts';
import { ogCard } from '../../../../shared/og-image.ts';

interface CardProps {
  mood?: Mood;
  seed?: string;
}

export async function getStaticPaths() {
  const entries = await getCollection('tracks');
  return [
    { params: { name: 'site' }, props: { seed: 'piezosphere' } satisfies CardProps },
    ...MOODS.map((mood) => ({ params: { name: `mood-${mood}` }, props: { mood, seed: `mood:${mood}` } satisfies CardProps })),
    ...entries.map((entry) => ({
      params: { name: `track-${entry.id}` },
      props: { mood: entry.data.mood, seed: entry.id } satisfies CardProps,
    })),
  ];
}

export const GET: APIRoute = ({ props }) => {
  const { mood, seed } = props as CardProps;
  return new Response(Uint8Array.from(ogCard({ mood, seed })), {
    headers: { 'content-type': 'image/png' },
  });
};
