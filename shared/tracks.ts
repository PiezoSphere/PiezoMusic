// Track content model (SPEC §6) and the deterministic helpers built on it.
//
// Zod-free on purpose. portal/src/content.config.ts carries the Astro schema
// (needed by the content collection) and *imports its field vocabulary from
// here* (MOODS, MOOD_TINTS, FIELD_LIMITS), so the two cannot drift on the
// things that matter; tests/tracks.test.ts pins this validator against the same
// fixtures the collection loads. Anything that needs a build-time env value
// takes it as an argument — this module stays pure so the tests can import it.

export const MOODS = ['chill', 'focus', 'happy', 'romantic', 'sad', 'workout', 'festive', 'sleep'] as const;
export type Mood = (typeof MOODS)[number];

/** Chip label per mood, ALL-CAPS (DESIGN §5). English: A3 is resolved — the
 *  launch language is English for v1 (ADR-017), so no chip is localised. */
export const MOOD_LABELS: Record<Mood, string> = {
  chill: 'CHILL',
  focus: 'FOCUS',
  happy: 'HAPPY',
  romantic: 'ROMANTIC',
  sad: 'SAD',
  workout: 'WORKOUT',
  festive: 'FESTIVE',
  sleep: 'SLEEP',
};

/** Light tints, verbatim from DESIGN §2 (the mood is the colour system). */
export const MOOD_TINTS: Record<Mood, string> = {
  chill: '#BFE0F5',
  focus: '#D9CCF5',
  happy: '#FFE08A',
  romantic: '#F8C8D8',
  sad: '#C9D4E0',
  workout: '#FFD0B8',
  festive: '#F6B8A0',
  sleep: '#BFE8D2',
};

export const KINDS = ['walzer', 'embed'] as const;
export type TrackKind = (typeof KINDS)[number];

/** Provider ids in content/providers.json (ADR-011): a lowercase slug, because a
 *  track's embed.provider must resolve to exactly one ledger row. */
export const PROVIDER_ID = /^[a-z0-9][a-z0-9-]{1,31}$/;

/** Whether a provider's terms allow its player beside our ads (SPEC §8).
 *  'unverified' is the honest default: nobody has read the terms yet. */
export const ADS_ALLOWED = [true, false, 'unverified'] as const;
export type AdsAllowed = (typeof ADS_ALLOWED)[number];

/** One row of the embed provider ledger (content/providers.json). The rules that
 *  enforce it live in tools/embeds.mjs (`npm run check:embeds`). */
export interface Provider {
  id: string;
  name: string;
  termsUrl: string;
  checkedOn: string;
  adsAllowed: AdsAllowed;
  notes: string;
}

export const TRACK_LIMITS = {
  id: 64,
  title: 80,
  titleLocal: 80,
  description: 240,
  tags: 6,
  tag: 24,
  durationSec: 3600,
} as const;

export interface TrackAudio {
  url: string;
  bytes: number;
  format: 'mp3';
}

export interface TrackEmbed {
  provider: string;
  url: string;
}

export interface TrackLicense {
  type: string;
  sourceUrl: string;
  checkedOn: string;
}

/** One track JSON file, as authored in content/tracks/<slug>.json. */
export interface Track {
  id: string;
  slug: string;
  title: string;
  /** Short editorial note shown under the player and used in structured data.
   *  Optional so older fixtures stay valid, but every shipped track carries one. */
  description?: string;
  titleLocal?: string;
  mood: Mood;
  language: string;
  tags: string[];
  durationSec: number;
  kind: TrackKind;
  audio?: TrackAudio;
  embed?: TrackEmbed;
  license: TrackLicense;
  songSource?: string;
  aiLabel: boolean;
  createdOn: string;
  /** Last significant edit to the track page/schema (YYYY-MM-DD). Optional for
   *  older fixtures; sitemap lastmod uses max(createdOn, updatedOn). */
  updatedOn?: string;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{1,63}$/;
const LANGUAGE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
const HTTP_URL = /^https?:\/\/[^\s"'<>]+$/;

/** The patterns the Astro schema in portal/src/content.config.ts imports too, so
 *  the two gates cannot disagree about what a date, slug, language tag or URL is
 *  (the three-place rule: shared/tracks.ts, content.config.ts, tests). */
export const TRACK_PATTERNS = { date: DATE, slug: SLUG, language: LANGUAGE, httpUrl: HTTP_URL } as const;

/** The fields a track file may carry. `content.config.ts` rejects anything else
 *  with `.strict()`; this list is what lets the Zod-free validator say the same,
 *  instead of silently stripping a mistyped field. */
const TRACK_FIELDS = [
  'id',
  'slug',
  'title',
  'description',
  'titleLocal',
  'mood',
  'language',
  'tags',
  'durationSec',
  'kind',
  'audio',
  'embed',
  'license',
  'songSource',
  'aiLabel',
  'createdOn',
  'updatedOn',
] as const;
const AUDIO_FIELDS = ['url', 'bytes', 'format'] as const;
const EMBED_FIELDS = ['provider', 'url'] as const;
const LICENSE_FIELDS = ['type', 'sourceUrl', 'checkedOn'] as const;

/** Today in UTC. Content dates are written as `YYYY-MM-DD`, which sorts
 *  lexicographically, so a plain string compare is the whole rule. */
export function todayISO(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function unknownKeys(record: Record<string, unknown>, allowed: readonly string[]): string[] {
  return Object.keys(record).filter((key) => !allowed.includes(key));
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function trimmed(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function isMood(v: unknown): v is Mood {
  return typeof v === 'string' && (MOODS as readonly string[]).includes(v);
}

/**
 * Validates one parsed track JSON file. Returns human-readable errors, empty
 * when valid — the same shape as the ancestor's content validator, so a failure
 * names the file and the field instead of throwing from inside a build.
 */
export function validateTrack(value: unknown, slug = ''): string[] {
  const errs: string[] = [];
  const p = slug ? `${slug}: ` : '';
  if (!isRecord(value)) return [`${p}not an object`];
  const t = value;
  const today = todayISO();

  const id = trimmed(t.id);
  if (!id || id.length > TRACK_LIMITS.id || !SLUG.test(id)) errs.push(`${p}id must match ${SLUG} and be <=${TRACK_LIMITS.id} chars`);

  const slugValue = trimmed(t.slug);
  if (!slugValue || !SLUG.test(slugValue)) errs.push(`${p}slug must match ${SLUG}`);
  else if (slug && slugValue !== slug) errs.push(`${p}slug must equal the file name (${slug})`);

  const title = trimmed(t.title);
  if (!title || title.length > TRACK_LIMITS.title) errs.push(`${p}title must be 1-${TRACK_LIMITS.title} chars`);

  if (t.description !== undefined) {
    const description = trimmed(t.description);
    if (!description || description.length > TRACK_LIMITS.description)
      errs.push(`${p}description must be 1-${TRACK_LIMITS.description} chars when present`);
  }

  if (t.titleLocal !== undefined) {
    const local = trimmed(t.titleLocal);
    if (!local || local.length > TRACK_LIMITS.titleLocal) errs.push(`${p}titleLocal must be 1-${TRACK_LIMITS.titleLocal} chars when present`);
  }

  if (!isMood(t.mood)) errs.push(`${p}mood must be one of ${MOODS.join('/')}`);
  if (!LANGUAGE.test(trimmed(t.language))) errs.push(`${p}language must be a BCP-47 style tag (e.g. en)`);

  if (!Array.isArray(t.tags) || t.tags.length > TRACK_LIMITS.tags) {
    errs.push(`${p}tags must be an array of <=${TRACK_LIMITS.tags} strings`);
  } else {
    const seen = new Set<string>();
    for (const tag of t.tags) {
      const clean = trimmed(tag);
      if (!clean || clean.length > TRACK_LIMITS.tag) errs.push(`${p}each tag must be 1-${TRACK_LIMITS.tag} chars`);
      else if (seen.has(clean)) errs.push(`${p}duplicate tag "${clean}"`);
      else seen.add(clean);
    }
  }

  if (typeof t.durationSec !== 'number' || !Number.isInteger(t.durationSec) || t.durationSec < 1 || t.durationSec > TRACK_LIMITS.durationSec)
    errs.push(`${p}durationSec must be a whole number of seconds in 1-${TRACK_LIMITS.durationSec}`);

  if (typeof t.aiLabel !== 'boolean') errs.push(`${p}aiLabel must be a boolean`);
  if (!DATE.test(trimmed(t.createdOn))) errs.push(`${p}createdOn must be YYYY-MM-DD`);
  else if (trimmed(t.createdOn) > today) errs.push(`${p}createdOn must not be in the future (today is ${today})`);
  if (t.updatedOn !== undefined) {
    const updatedOn = trimmed(t.updatedOn);
    if (!DATE.test(updatedOn)) errs.push(`${p}updatedOn must be YYYY-MM-DD when present`);
    else if (updatedOn > today) errs.push(`${p}updatedOn must not be in the future (today is ${today})`);
    else if (DATE.test(trimmed(t.createdOn)) && updatedOn < trimmed(t.createdOn))
      errs.push(`${p}updatedOn must not be before createdOn`);
  }

  const kind = t.kind;
  if (kind !== 'walzer' && kind !== 'embed') {
    errs.push(`${p}kind must be walzer or embed`);
  } else if (kind === 'walzer') {
    // SPEC §6: a rendered track carries audio, a Walzer score path and no embed.
    if (!isRecord(t.audio)) errs.push(`${p}kind=walzer requires audio{url,bytes,format}`);
    else {
      const audio = t.audio;
      for (const key of unknownKeys(audio, AUDIO_FIELDS)) errs.push(`${p}unknown field audio.${key}`);
      if (!HTTP_URL.test(trimmed(audio.url))) errs.push(`${p}audio.url must be an http(s) URL`);
      else if (slug && !trimmed(audio.url).endsWith(`/${slug}.mp3`)) errs.push(`${p}audio.url must end with /${slug}.mp3`);
      if (typeof audio.bytes !== 'number' || !Number.isInteger(audio.bytes) || audio.bytes < 1) errs.push(`${p}audio.bytes must be a positive whole number`);
      if (audio.format !== 'mp3') errs.push(`${p}audio.format must be mp3`);
    }
    if (t.embed !== undefined) errs.push(`${p}kind=walzer must not carry embed`);
    const source = trimmed(t.songSource);
    if (!source) errs.push(`${p}kind=walzer requires songSource`);
    else if (slug && source !== `songs/${slug}.music.js`) errs.push(`${p}songSource must be songs/${slug}.music.js`);
  } else {
    if (!isRecord(t.embed)) errs.push(`${p}kind=embed requires embed{provider,url}`);
    else {
      const embed = t.embed;
      for (const key of unknownKeys(embed, EMBED_FIELDS)) errs.push(`${p}unknown field embed.${key}`);
      const provider = trimmed(embed.provider);
      // The provider is a ledger id (content/providers.json), not a display name:
      // `npm run check:embeds` resolves it, and a name like "Bandcamp" would not.
      if (!provider) errs.push(`${p}embed.provider must be a non-empty string`);
      else if (!PROVIDER_ID.test(provider)) errs.push(`${p}embed.provider must be a provider id matching ${PROVIDER_ID} (e.g. bandcamp)`);
      // https only: a third-party player over http is blocked as mixed content on
      // the https site, so it would ship as a facade that never loads.
      if (!HTTP_URL.test(trimmed(embed.url))) errs.push(`${p}embed.url must be an http(s) URL`);
      else if (!/^https:\/\//.test(trimmed(embed.url))) errs.push(`${p}embed.url must be https`);
    }
    if (t.audio !== undefined) errs.push(`${p}kind=embed must not carry audio`);
    if (t.songSource !== undefined) errs.push(`${p}kind=embed must not carry songSource`);
  }

  if (!isRecord(t.license)) {
    errs.push(`${p}license must be {type,sourceUrl,checkedOn}`);
  } else {
    const license = t.license;
    for (const key of unknownKeys(license, LICENSE_FIELDS)) errs.push(`${p}unknown field license.${key}`);
    if (!trimmed(license.type)) errs.push(`${p}license.type must be a non-empty string`);
    if (!HTTP_URL.test(trimmed(license.sourceUrl))) errs.push(`${p}license.sourceUrl must be an http(s) URL`);
    if (!DATE.test(trimmed(license.checkedOn))) errs.push(`${p}license.checkedOn must be YYYY-MM-DD`);
    else if (trimmed(license.checkedOn) > today) errs.push(`${p}license.checkedOn must not be in the future (today is ${today})`);
  }

  for (const key of unknownKeys(t, TRACK_FIELDS)) errs.push(`${p}unknown field "${key}"`);

  return errs;
}

/** FNV-1a 32-bit. Stable seeds for tilt and cover art (never Math.random). */
export function fnv1a(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: tiny deterministic PRNG, returns [0, 1). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tilt classes, -1° to +1° (DESIGN §4 says ±1.5°; the ancestor's card device is
 *  ±1°, and the ancestor wins on shared shape). There is no 0° class: a card on
 *  0° is a card where the device is invisible, and the old five-class list put 3
 *  of the 5 catalog cards exactly there. */
export const TILT_CLASSES = ['tilt-a', 'tilt-b', 'tilt-d', 'tilt-e'] as const;
export const TILT_DEGREES = [-1, -0.5, 0.5, 1] as const;

/**
 * Deterministic tilt. A rail or grid knows each card's position, so when `index`
 * is supplied adjacent cards lean opposite ways (±1°) — the tilt is then a
 * visible device on every row instead of a hash that can land on 0°. Without an
 * index, the slug hash picks one of the four classes (never 0°).
 */
export function slugTilt(slug: string, index?: number): (typeof TILT_CLASSES)[number] {
  if (index !== undefined && Number.isInteger(index) && index >= 0) {
    return index % 2 === 0 ? 'tilt-a' : 'tilt-e';
  }
  const hash = fnv1a(`pm-tilt:${slug}`) % TILT_CLASSES.length;
  return TILT_CLASSES[hash] as (typeof TILT_CLASSES)[number];
}

/** A mood label as it reads inside a sentence: `CHILL` -> `Chill`. DESIGN §3
 *  keeps ALL CAPS for chips and eyebrows only. */
export function moodInProse(label: string): string {
  const lower = label.toLowerCase();
  return `${lower.charAt(0).toUpperCase()}${lower.slice(1)}`;
}

/**
 * `['lofi', 'rain', 'swung']` -> `lofi, rain and swung`. Used for the track hint,
 * where a JSON-ish `a, b, c` list reads like a field dump rather than a sentence.
 * Empty lists give '', one item gives itself, two items give `a and b`.
 */
export function sentenceList(items: readonly string[]): string {
  const words = items.map((item) => item.trim()).filter(Boolean);
  if (words.length <= 1) return words[0] ?? '';
  if (words.length === 2) return `${words[0]} and ${words[1]}`;
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

export function moodIndexOf(mood: Mood): number {
  return MOODS.indexOf(mood);
}

/** 0:07, 3:12, 12:05. Non-finite, negative and fractional input is clamped. */
export function formatDuration(seconds: number): string {
  const total = Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : 0;
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

/** Default audio origin used by the fixtures and by a local build (SPEC §9:
 *  the mp3s are produced by the music lane and served from R2 in production). */
export const DEFAULT_AUDIO_ORIGIN = 'http://localhost:4321/audio';

/**
 * `PUBLIC_AUDIO_ORIGIN` -> a trailing-slash-free origin. Blank, missing or
 * malformed values fall back to the local default, so a check build never
 * bakes "undefined" into an <audio src>.
 */
export function audioOriginFromEnv(raw: string | undefined | null): string {
  const value = (raw ?? '').trim();
  if (!value) return DEFAULT_AUDIO_ORIGIN;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return DEFAULT_AUDIO_ORIGIN;
    return value.replace(/\/+$/, '');
  } catch {
    return DEFAULT_AUDIO_ORIGIN;
  }
}

/**
 * The mp3 URL a page should use. The JSON records the local default
 * (`http://localhost:4321/audio/<slug>.mp3`) so the fixtures are readable and
 * checkable offline; the origin is rebuilt here from the build environment so a
 * production build points at R2 without rewriting content files.
 */
export function audioSrc(origin: string, slug: string): string {
  return `${origin.replace(/\/+$/, '')}/${slug}.mp3`;
}

/**
 * The moods that actually have tracks, in the canonical mood order. Navigation
 * (home chips, mood pages) links only to these: `/mood/<slug>/` exists for every
 * mood, but a link into an empty page is still a dead end for the reader.
 */
export function moodsWithTracks<T extends { mood: string }>(tracks: T[]): Mood[] {
  const present = new Set(tracks.map((track) => track.mood));
  return MOODS.filter((mood) => present.has(mood));
}

/** The four fields the related-tracks rule reads; anything carrying them works. */
export interface RelatedCandidate {
  slug: string;
  mood: string;
  language: string;
  tags: string[];
}

/** Related tracks: same mood first, then same language, then shared tags.
 *  Pure and stable (ties break on slug) so the track page is reproducible. */
export function relatedTracks<T extends RelatedCandidate>(tracks: T[], current: T, limit = 6): T[] {
  const score = (candidate: T): number => {
    if (candidate.slug === current.slug) return -1;
    let s = 0;
    if (candidate.mood === current.mood) s += 4;
    if (candidate.language === current.language) s += 2;
    for (const tag of candidate.tags) if (current.tags.includes(tag)) s += 1;
    return s;
  };
  return tracks
    .filter((candidate) => candidate.slug !== current.slug)
    .map((candidate) => ({ candidate, score: score(candidate) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || a.candidate.slug.localeCompare(b.candidate.slug))
    .slice(0, limit)
    .map((row) => row.candidate);
}
