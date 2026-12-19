// Client-side search (SPEC §5). The index is a static file (/search.json, built
// by portal/src/pages/search.json.ts) and it is fetched ONLY after the reader
// touches the field, so a page nobody searches requests nothing extra. Ranking
// lives in search-core.ts and is unit-tested; this module is the DOM wiring.
//
// Everything here is progressive: the mood rails are server-rendered, so with
// JavaScript off (or before the index arrives) the page is a complete browsing
// page. The panel only ever replaces the rails AFTER a search actually loaded.
//
// No innerHTML and no inline script: the shipped CSP is script-src 'self' with
// no 'unsafe-inline', and every row is built with createElement/textContent.
import {
  SEARCH_CAP,
  clock,
  expandMoodQuery,
  normalize,
  queryFromSearch,
  rank,
  type SearchDoc,
  type SearchHit,
} from './search-core.ts';
import { clientPath, isRtl, localeCode, moodLabel, runtime, t, tp } from './i18n-client.ts';

const INDEX_URL = '/search.json';
const DEBOUNCE_MS = 80;


interface SearchUi {
  input: HTMLInputElement;
  hint: HTMLElement;
  panel: HTMLElement;
  results: HTMLUListElement;
  empty: HTMLElement;
  status: HTMLElement;
  rails: HTMLElement;
}

function ui(): SearchUi | null {
  const input = document.querySelector<HTMLInputElement>('[data-search-input]');
  const hint = document.querySelector<HTMLElement>('[data-search-hint]');
  const panel = document.querySelector<HTMLElement>('[data-search-panel]');
  const results = document.querySelector<HTMLUListElement>('[data-search-results]');
  const empty = document.querySelector<HTMLElement>('[data-search-empty]');
  const status = document.querySelector<HTMLElement>('[data-search-status]');
  const rails = document.querySelector<HTMLElement>('[data-search-rails]');
  if (!input || !hint || !panel || !results || !empty || !status || !rails) return null;
  return { input, hint, panel, results, empty, status, rails };
}

let docs: SearchDoc[] | null = null;
let zone: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
let pending: Promise<void> | null = null;
let timer: number | undefined;
let active = -1;
let rows: HTMLAnchorElement[] = [];
let hits: SearchHit[] = [];

function isDoc(value: unknown): value is SearchDoc {
  if (typeof value !== 'object' || value === null) return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.slug === 'string' &&
    typeof row.title === 'string' &&
    typeof row.mood === 'string' &&
    Array.isArray(row.tags) &&
    row.tags.every((tag) => typeof tag === 'string') &&
    typeof row.durationSec === 'number' &&
    typeof row.aiLabel === 'boolean' &&
    typeof row.haystack === 'string'
  );
}

function setStatus(part: SearchUi, text: string): void {
  part.status.textContent = text;
}

/** A failed fetch is not retried on every keystroke; focusing the field again is
 *  the reader saying "try once more". */
function startIndex(part: SearchUi): Promise<void> {
  if (zone === 'ready') return Promise.resolve();
  if (pending) return pending;
  zone = 'loading';
  setStatus(part, t('search.loading'));
  pending = fetch(INDEX_URL, { headers: { accept: 'application/json' } })
    .then((response) => {
      if (!response.ok) throw new Error(`search index: ${response.status}`);
      return response.json() as Promise<unknown>;
    })
    .then((data) => {
      const tracks = (data as { tracks?: unknown } | null)?.tracks;
      docs = Array.isArray(tracks) ? tracks.filter(isDoc) : [];
      zone = 'ready';
      // A focus-only visit loads the index and stops there: clear the notice so
      // the live region does not sit on "Loading songs…" forever. A retry or a
      // deep link that already has a query re-runs it instead of leaving stale
      // error copy and an empty panel.
      if (normalize(part.input.value)) {
        // The input event's 80 ms debounce can still be pending when a fast
        // index fetch resolves. Rendering here and again when that timer fires
        // resets `active` in between, so an ArrowDown+Enter right after typing
        // lost its highlight; render once now and cancel the duplicate.
        window.clearTimeout(timer);
        timer = undefined;
        render(part, part.input.value);
      } else {
        setStatus(part, '');
      }
    })
    .catch(() => {
      docs = null;
      zone = 'failed';
      // Only an actual query deserves an error line; focusing the field does not.
      if (normalize(part.input.value)) setStatus(part, t('search.failed'));
      else setStatus(part, '');
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}

function clearResults(part: SearchUi): void {
  part.results.replaceChildren();
  rows = [];
  hits = [];
  active = -1;
}

/** Back to browsing: rails visible, panel gone, nothing announced. */
function showRails(part: SearchUi): void {
  clearResults(part);
  part.rails.hidden = false;
  part.panel.hidden = true;
  part.empty.hidden = true;
  part.hint.textContent = t('search.hint.idle');
  setStatus(part, '');
}

function paintActive(part: SearchUi): void {
  rows.forEach((row, index) => {
    if (index === active) row.dataset.active = 'true';
    else delete row.dataset.active;
  });
  const current = rows[active];
  if (!current) return;
  // The highlight is a CSS attribute, so a screen reader would hear nothing when
  // the arrow keys move it. The status line is already a live region, and saying
  // "3 of 24: Rain on the Coromandel, chill" is both the announcement and the
  // position a sighted reader infers from the fill. Giving the field
  // role="combobox" instead would mean faking a listbox whose options are links.
  const title = current.querySelector('.search-result-title')?.textContent?.trim() ?? '';
  const mood = current.dataset.moodLabel ?? '';
  const moodText = mood ? (localeCode() === 'en' ? mood.toLowerCase() : mood) : '';
  setStatus(
    part,
    t('search.active', {
      position: active + 1,
      total: rows.length,
      title,
      more: moodText ? `, ${moodText}` : '',
    }),
  );
  current.scrollIntoView({ block: 'nearest' });
}

function row(doc: SearchDoc, via: SearchHit['via']): HTMLLIElement {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.className = 'search-result';
  link.href = clientPath(`/track/${doc.slug}/`);
  const mood = moodLabel(doc.mood);
  link.dataset.moodLabel = mood;
  const localized = localeCode() !== 'en';

  const title = document.createElement('span');
  title.className = 'search-result-title';
  title.textContent = doc.title;
  if (localized) {
    title.dir = 'ltr';
    title.lang = 'en';
  }

  const meta = document.createElement('span');
  meta.className = 'search-result-meta';
  const clockText = clock(doc.durationSec);
  const moodText = document.createElement('span');
  moodText.textContent = mood;
  const clockNode = document.createElement('span');
  clockNode.textContent = clockText;
  if (localized) {
    clockNode.dir = 'ltr';
    clockNode.lang = 'en';
  }
  meta.append(moodText, document.createTextNode(' · '), clockNode);
  if (doc.aiLabel) {
    const ai = document.createElement('span');
    ai.textContent = t('common.aiComposed');
    meta.append(document.createTextNode(' · '), ai);
  }
  if (isRtl()) meta.dir = 'auto';

  link.append(title, meta);

  // A row whose match came from a tag says so: the query word is otherwise
  // invisible, and an unexplained result reads as a bug.
  if (via.field === 'tag') {
    const why = document.createElement('span');
    why.className = 'search-result-why';
    if (localized) {
      const marker = '\u2063';
      const parts = t('search.tagged', { value: marker }).split(marker);
      const tag = document.createElement('bdi');
      tag.dir = 'ltr';
      tag.lang = 'en';
      tag.textContent = via.value;
      why.append(document.createTextNode(parts[0] ?? ''), tag, document.createTextNode(parts.slice(1).join(marker)));
    } else {
      why.textContent = t('search.tagged', { value: via.value });
    }
    link.append(why);
  }
  item.append(link);
  rows.push(link);
  return item;
}

function render(part: SearchUi, query: string): void {
  if (!docs) return;
  // Clear first: clearResults resets hits/rows, so ranking must follow it.
  clearResults(part);
  const expanded = expandMoodQuery(query, runtime().moods);
  hits = rank(docs, expanded);
  const total = hits.length < SEARCH_CAP ? hits.length : rank(docs, expanded, 0).length;
  active = -1;

  part.rails.hidden = true;
  part.panel.hidden = false;
  part.hint.textContent = t('search.hint.active');

  if (hits.length === 0) {
    part.empty.hidden = false;
    setStatus(part, t('search.empty'));
    return;
  }
  part.empty.hidden = true;
  for (const hit of hits) part.results.append(row(hit.doc, hit.via));
  if (total > hits.length) setStatus(part, t('search.firstOfTotal', { shown: hits.length, total }));
  else setStatus(part, tp('count.songs', total));
}

function run(part: SearchUi): void {
  const query = part.input.value;
  if (!normalize(query)) {
    showRails(part);
    return;
  }
  if (zone === 'ready') {
    render(part, query);
    return;
  }
  // A failed fetch is retried when the reader asks again: focusing or typing
  // resets the zone to idle, and startIndex renders the existing query once it
  // succeeds (so a deep link recovers without retyping).
  if (zone === 'failed') zone = 'idle';
  // Still loading/idle: say so and leave the rails in place. startIndex itself
  // renders on success, so the query current at resolution wins.
  setStatus(part, t('search.loading'));
  void startIndex(part);
}

function bind(part: SearchUi): void {
  if (part.input.dataset.bound === 'true') return;
  part.input.dataset.bound = 'true';

  // Fetch on the first focus, never on load. A failed fetch retries on focus.
  part.input.addEventListener('focusin', () => {
    if (zone === 'failed') zone = 'idle';
    if (zone === 'idle') void startIndex(part);
  });

  part.input.addEventListener('input', () => {
    if (zone === 'failed') zone = 'idle';
    if (zone === 'idle') void startIndex(part);
    window.clearTimeout(timer);
    timer = window.setTimeout(() => run(part), DEBOUNCE_MS);
  });

  part.input.addEventListener('keydown', (event) => {
    const open = !part.panel.hidden;
    if (event.key === 'Escape') {
      part.input.value = '';
      showRails(part);
      return;
    }
    if (event.key === 'Enter') {
      if (!open) return;
      const target = rows[active] ?? rows[0];
      if (!target) return;
      event.preventDefault();
      // A real click on a real link, so ClientRouter keeps the audio element
      // alive across the navigation (ADR-009).
      target.click();
      return;
    }
    if (!open || rows.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      active = active < 0 ? 0 : Math.min(active + 1, rows.length - 1);
      paintActive(part);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      active = active <= 0 ? rows.length - 1 : active - 1;
      paintActive(part);
    }
  });
}

/** `/` focuses the field from anywhere that is not already a text field. */
function onSlashKey(event: KeyboardEvent, part: SearchUi): void {
  if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
  const target = event.target as HTMLElement | null;
  const tag = target?.tagName ?? '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
  event.preventDefault();
  part.input.focus();
}

let keysBound = false;

function bindKeys(): void {
  if (keysBound) return;
  keysBound = true;
  document.addEventListener('keydown', (event) => {
    const part = ui();
    if (!part) return;
    if (event.key === 'Escape' && !part.panel.hidden) {
      part.input.value = '';
      showRails(part);
      return;
    }
    onSlashKey(event, part);
  });
}

function init(): void {
  const part = ui();
  if (!part) return;
  // A hard load can fire both the direct call below and astro:page-load. The
  // input element is the identity of one rendered page, so guarding on it
  // keeps the first init (and its in-flight query) intact while a ClientRouter
  // swap brings a fresh input and still initializes normally.
  if (part.input.dataset.searchInit === 'true') return;
  part.input.dataset.searchInit = 'true';
  // A fresh page (or a ClientRouter swap) starts from the server-rendered rails.
  showRails(part);
  // `/?q=rain` is the target of the site's SearchAction (shared/seo.ts): a page
  // opened with a query was opened to search, so it searches. This is the only
  // path that fetches the index without a focus or a keystroke; an ordinary page
  // load still requests nothing.
  const initial = queryFromSearch(window.location.search);
  const focusSearch = new URLSearchParams(window.location.search).get('focus') === 'search';
  // The Search tab lands on /?focus=search: focus the field before binding so
  // the programmatic focus does not fetch /search.json by itself. Typing (or a
  // later focus event after leaving the field) still loads it, as before.
  if (focusSearch && document.activeElement !== part.input) part.input.focus();
  bind(part);
  bindKeys();
  if (initial && !part.input.value) part.input.value = initial;
  if (normalize(part.input.value)) run(part);
}

// ClientRouter fires astro:page-load on the first load and after every soft
// navigation, so this is the one init path that always runs.
document.addEventListener('astro:page-load', init);
if (document.readyState !== 'loading') init();
