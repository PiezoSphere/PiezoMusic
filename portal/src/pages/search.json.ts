// The search index, built once at build time and shipped as a static file
// (SPEC §5: client-side search over a prebuilt index). One row per track, and
// nothing beyond what ranking and the result rows need — no audio URL, no cover
// data, no licence fields. tools/budgets.mjs holds the gzip budget for this file,
// so a field that does not earn its bytes shows up as a budget number.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { normalize, type SearchDoc } from '../scripts/search-core.ts';

export const GET: APIRoute = async () => {
  const entries = await getCollection('tracks');
  const tracks: SearchDoc[] = entries
    .map((entry) => {
      const { title, mood, tags, durationSec, aiLabel } = entry.data;
      return {
        slug: entry.id,
        title,
        mood,
        tags,
        durationSec,
        aiLabel,
        // Built with the same normaliser the browser uses on the query, so the
        // index and the query can never disagree about case or diacritics.
        haystack: normalize([title, ...tags, mood].join(' ')),
      };
    })
    .sort((a, b) => a.slug.localeCompare(b.slug));

  return new Response(JSON.stringify({ v: 1, tracks }), {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
};
