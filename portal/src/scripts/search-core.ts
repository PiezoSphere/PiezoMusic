// Search ranking, pure and DOM-free (SPEC §5: client-side search over a
// prebuilt index). Both sides of the wire use this module: the static endpoint
// `portal/src/pages/search.json.ts` builds each document's `haystack` with
// normalize(), and the browser normalises the query with the same function, so a
// query can never fail to match itself because two spellings disagreed.
//
// Ranking (SPEC §5, ordered as the owner asked): title prefix > title substring
// > tag > mood. Ties break on title, then slug, so the same query always returns
// the same order.
//
// Importing shared/tracks.ts here would drag the whole content validator into the
// browser bundle, so this module deliberately stands alone (same reason player.ts
// keeps its own clock formatter).

/** One row of /search.json. Nothing that is not needed to rank or list a result:
 *  no audio URL, no cover art. */
export interface SearchDoc {
  slug: string;
  title: string;
  mood: string;
  tags: string[];
  durationSec: number;
  aiLabel: boolean;
  /** title + tags + mood, normalised at build time. A cheap prefilter: a document
   *  whose haystack lacks the query cannot match. */
  haystack: string;
}

export interface SearchHit {
  doc: SearchDoc;
  score: number;
  /**
   * Why this row is in the list. A title match needs no explanation; a tag or
   * mood match does, because the row itself shows only title/mood/duration and
   * a reader who typed "rain" is owed the word that matched.
   */
  via: { field: 'title' | 'tag' | 'mood'; value: string };
}

/** The panel replaces the rails, and a list of more than two dozen rows is a
 *  scroll, not a result. (SPEC §5 does not name a number: this is our own cap,
 *  and the caller says "24 of 33" when it truncates.) */
export const SEARCH_CAP = 24;

/**
 * Lowercase, strip diacritics, collapse whitespace. `Café` and `cafe` are the
 * same query, and `  Rain   ON ` is `rain on`: a phone keyboard produces both
 * spellings constantly.
 */
export function normalize(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** The strongest field that explains a match, checking the whole query first. */
function reasonFor(doc: SearchDoc, terms: readonly string[], title: string): SearchHit['via'] {
  if (terms.some((term) => title.includes(term))) return { field: 'title', value: doc.title };
  const tag = doc.tags.find((candidate) => terms.some((term) => normalize(candidate).includes(term)));
  if (tag) return { field: 'tag', value: tag };
  return { field: 'mood', value: doc.mood };
}

const TITLE_PREFIX = 4;
const TITLE_SUBSTRING = 3;
const TAG_MATCH = 2;
const MOOD_MATCH = 1;
/** Extra weight for a field that contains the whole query, not just its terms. */
const PHRASE_BONUS = 2;

/** How well one (already normalised) term matches one document. */
function scoreTerm(doc: SearchDoc, term: string, title: string): number {
  if (title.startsWith(term)) return TITLE_PREFIX;
  if (title.includes(term)) return TITLE_SUBSTRING;
  if (doc.tags.some((tag) => normalize(tag).includes(term))) return TAG_MATCH;
  if (normalize(doc.mood).includes(term)) return MOOD_MATCH;
  return 0;
}

/**
 * Ranks the index for one query. An empty (or whitespace-only) query is not a
 * match-everything query: it returns nothing, because the caller shows the mood
 * rails instead of a 200-row list.
 */
export function rank(docs: readonly SearchDoc[], query: string, cap: number = SEARCH_CAP): SearchHit[] {
  const q = normalize(query);
  if (!q) return [];
  const terms = q.split(' ').filter(Boolean);

  const hits: SearchHit[] = [];
  for (const doc of docs) {
    // Prefilter first: every term has to appear somewhere in the document.
    if (!terms.every((term) => doc.haystack.includes(term))) continue;
    const title = normalize(doc.title);
    // A whole-query field match ("rain on") beats the same words scattered across
    // fields. It has to be additive, not `Math.max(phrase, summed)`: a phrase hit
    // implies every term hits that same field, so summed >= phrase always held and
    // the phrase tier was dead weight that could never decide an order.
    let summed = 0;
    for (const term of terms) summed += scoreTerm(doc, term, title);
    // Only meaningful for a multi-word query: with one term the phrase IS the term,
    // so the bonus would be a constant and say nothing.
    const phrase = terms.length > 1 ? scoreTerm(doc, q, title) : 0;
    const score = summed + (phrase > 0 ? PHRASE_BONUS : 0);
    if (score > 0) hits.push({ doc, score, via: reasonFor(doc, terms, title) });
  }

  hits.sort((a, b) => b.score - a.score || a.doc.title.localeCompare(b.doc.title) || a.doc.slug.localeCompare(b.doc.slug));
  return cap > 0 ? hits.slice(0, cap) : hits;
}

/** m:ss for the result rows. Clamps junk the way formatDuration does. */
export function clock(seconds: number): string {
  const total = Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : 0;
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}


/**
 * Maps a query's words through localized mood labels to canonical mood ids so
 * a reader who searches the label the UI shows ("relajante", "focus",
 * "焦点") finds the same tracks as "chill". English labels are the canonical
 * ids (lower-cased), so English queries are unchanged. Unknown words pass
 * through untouched.
 */
export function expandMoodQuery(query: string, moods: Record<string, string>): string {
  const aliases = new Map<string, string>();
  for (const [mood, label] of Object.entries(moods)) {
    const key = normalize(label);
    if (key) aliases.set(key, mood);
  }
  if (aliases.size === 0) return query;
  return query
    .split(/\s+/)
    .filter(Boolean)
    .map((term) => aliases.get(normalize(term)) ?? term)
    .join(' ');
}

/**
 * The `q` a page was opened with, or ''. `/?q=rain` is what the site's own
 * SearchAction template (shared/seo.ts) points at, so the parameter has to be
 * honoured or the structured data would promise a URL that shows nothing.
 */
export function queryFromSearch(search: string): string {
  try {
    return (new URLSearchParams(search).get('q') ?? '').slice(0, 80).trim();
  } catch {
    return '';
  }
}
