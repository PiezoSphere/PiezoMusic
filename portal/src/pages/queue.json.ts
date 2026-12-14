// The session queue manifest, built at build time and shipped as a static file
// (/queue.json). It answers one question the page cannot: what plays *next* when
// the current mood runs out, and what the periodic cross-mood suggestion is.
//
// Only playable tracks are listed. An embed track (ADR-011) cannot autoplay a
// third-party player - it loads a frame on a tap and nothing else - so it is not
// in the queue at all, exactly like it has no `data-play` in the markup.
//
// The order matches what the pages render (slug within mood), so "next" on a
// mood page is the track below the one playing, not an invented order. Moods are
// listed in the canonical order from shared/tracks.ts; tools/budgets.mjs holds a
// gzip budget for this file, like the search index.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { audioOriginFromEnv, audioSrc, MOODS } from '../../../shared/tracks.ts';
import { coverUrl } from '../../../shared/cover-source.ts';
import type { QueueManifest } from '../scripts/queue-core.ts';

export const GET: APIRoute = async () => {
  const origin = audioOriginFromEnv(process.env.PUBLIC_AUDIO_ORIGIN);
  const entries = await getCollection('tracks');
  const tracks = entries
    .filter((entry) => entry.data.kind === 'walzer')
    .map((entry) => ({
      slug: entry.id,
      title: entry.data.title,
      mood: entry.data.mood,
      cover: coverUrl(entry.id, entry.data.mood),
      durationSec: entry.data.durationSec,
      audio: audioSrc(origin, entry.id),
    }))
    .sort((a, b) => a.mood.localeCompare(b.mood) || a.slug.localeCompare(b.slug));

  // Only the moods that actually have something to play: an empty mood in the
  // rotation would make the suggestion scan skip it every time.
  const moods = MOODS.filter((mood) => tracks.some((track) => track.mood === mood));
  const manifest: QueueManifest = { moods, tracks };

  return new Response(JSON.stringify({ v: 1, ...manifest }), {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
};
