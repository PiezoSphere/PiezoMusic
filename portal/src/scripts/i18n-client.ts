// Runtime localization for client scripts. The build serializes a small runtime
// payload into the `<html data-i18n="...">` attribute (shared/i18n/runtime.ts);
// client scripts read that JSON instead of importing the message dictionaries,
// which keeps the initial-JS bundle small (ADR-023). If the attribute is absent
// (e.g. a unit-test stub) English fallback copy keeps the old behavior.

export type RuntimeValue = string | Record<string, string>;
export type RuntimeLocale = 'en' | 'zh-Hans' | 'hi' | 'es' | 'fr' | 'ar' | 'bn' | 'pt' | 'ru' | 'ur';

export interface RuntimeData {
  locale: RuntimeLocale;
  bcp47: string;
  dir: 'ltr' | 'rtl';
  pathPrefix: string;
  moods: Record<string, string>;
  messages: Record<string, RuntimeValue>;
}

const EN_FALLBACK: RuntimeData = {
  locale: 'en',
  bcp47: 'en',
  dir: 'ltr',
  pathPrefix: '',
  moods: {
    chill: 'CHILL',
    focus: 'FOCUS',
    happy: 'HAPPY',
    romantic: 'ROMANTIC',
    sad: 'SAD',
    workout: 'WORKOUT',
    festive: 'FESTIVE',
    sleep: 'SLEEP',
  },
  messages: {
    'common.play': 'Play',
    'common.pause': 'Pause',
    'common.open': 'Open',
    'common.aiComposed': 'AI-composed',
    'theme.toDark': 'Switch to dark theme',
    'theme.toLight': 'Switch to light theme',
    'theme.switch': 'Switch theme',
    'search.hint.idle': 'Press / to search. Results replace the mood rows.',
    'search.hint.active': 'Esc clears the search.',
    'search.loading': 'Loading songs…',
    'search.failed': "Search didn't load. Check your connection, then try again.",
    'search.empty': 'No songs match that.',
    'search.active': '{position} of {total}: {title}{more}',
    'search.firstOfTotal': 'first {shown} of {total} songs',
    'search.tagged': 'tagged {value}',
    'count.songs': { one: '{count} song', other: '{count} songs' },
    'track.error': "This song didn't load. Check your connection, then tap Play.",
    'track.fullscreen': 'Fullscreen',
    'track.exitFullscreen': 'Exit fullscreen',
    'track.closeFullscreen': 'Close fullscreen',
    'track.previous': 'Previous track',
    'track.next': 'Next track',
    'track.nowPlaying': 'Now playing',
    'track.nothingPlaying': 'Nothing playing',
    'track.progress': 'Track progress',
    'track.seek': 'Seek in {title}',
    'track.suggested': 'suggested',
    'embed.loading': 'Loading the player…',
    'embed.failed': "This player didn't load. Check your connection, then tap Play.",
    'embed.iframeTitle': '{title} player on {provider}',
    'ad.label': 'Ad',
    'ad.aria': 'Advertisement',
    'ad.reserved': 'Reserved space for advertising',
  },
};

function isRuntimeValue(value: unknown): value is RuntimeValue {
  if (typeof value === 'string') return true;
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  return Object.values(value as Record<string, unknown>).every((item) => typeof item === 'string');
}

function isRuntimeData(value: unknown): value is RuntimeData {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (typeof record.locale !== 'string' || typeof record.bcp47 !== 'string') return false;
  if (record.dir !== 'ltr' && record.dir !== 'rtl') return false;
  if (typeof record.pathPrefix !== 'string') return false;
  if (typeof record.moods !== 'object' || record.moods === null) return false;
  if (typeof record.messages !== 'object' || record.messages === null) return false;
  return (
    Object.values(record.moods as Record<string, unknown>).every((item) => typeof item === 'string') &&
    Object.values(record.messages as Record<string, unknown>).every(isRuntimeValue)
  );
}

let cachedRaw: string | undefined;
let cached: RuntimeData = EN_FALLBACK;

/** Current page's runtime payload, read from `<html data-i18n>` (or body). */
export function runtime(): RuntimeData {
  let raw: string | undefined;
  if (typeof document !== 'undefined') {
    raw = document.documentElement?.dataset?.i18n ?? document.body?.dataset?.i18n;
  }
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  if (!raw) {
    cached = EN_FALLBACK;
    return cached;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    cached = isRuntimeData(parsed) ? parsed : EN_FALLBACK;
  } catch {
    cached = EN_FALLBACK;
  }
  return cached;
}

export function localeCode(): RuntimeLocale {
  return runtime().locale;
}

export function isRtl(): boolean {
  return runtime().dir === 'rtl';
}

export function formatMessage(template: string, params: Record<string, string | number | undefined> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}

function lookupValue(messages: Record<string, RuntimeValue>, key: string): RuntimeValue | undefined {
  const value = messages[key];
  if (value !== undefined) return value;
  return EN_FALLBACK.messages[key];
}

function stringTemplate(value: RuntimeValue | undefined): string | undefined {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') return value.other;
  return undefined;
}

function pluralTemplate(value: RuntimeValue | undefined, category: Intl.LDMLPluralRule): string | undefined {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return undefined;
  return value[category] ?? value.other;
}

export function t(key: string, params: Record<string, string | number | undefined> = {}): string {
  const data = runtime();
  const template = stringTemplate(lookupValue(data.messages, key)) ?? stringTemplate(EN_FALLBACK.messages[key]) ?? '';
  return formatMessage(template, params);
}

const rulesCache = new Map<string, Intl.PluralRules>();

function rulesFor(locale: string): Intl.PluralRules {
  let rules = rulesCache.get(locale);
  if (!rules) {
    try {
      rules = new Intl.PluralRules(locale);
    } catch {
      rules = new Intl.PluralRules('en');
    }
    rulesCache.set(locale, rules);
  }
  return rules;
}

export function tp(key: string, count: number, params: Record<string, string | number | undefined> = {}): string {
  const data = runtime();
  const category = rulesFor(data.locale).select(count);
  const localized = lookupValue(data.messages, key);
  const template =
    pluralTemplate(localized, category) ??
    pluralTemplate(localized, 'other') ??
    pluralTemplate(EN_FALLBACK.messages[key], category) ??
    pluralTemplate(EN_FALLBACK.messages[key], 'other') ??
    '';
  return formatMessage(template, { count, ...params });
}

export function moodLabel(mood: string): string {
  const data = runtime();
  return data.moods[mood] ?? EN_FALLBACK.moods[mood] ?? mood;
}

/** Prefix an unprefixed root-relative path for the current locale. */
export function clientPath(basePath: string): string {
  const prefix = runtime().pathPrefix;
  if (!prefix) return basePath;
  const path = basePath.startsWith('/') ? basePath : `/${basePath}`;
  if (path === '/') return `/${prefix}/`;
  return `/${prefix}${path}`;
}

/** Remove the current locale prefix from a pathname (for route comparisons). */
export function stripClientPath(pathname: string): string {
  const prefix = runtime().pathPrefix;
  if (!prefix) return pathname;
  const base = `/${prefix}`;
  if (pathname === base) return '/';
  if (pathname.startsWith(`${base}/`)) return pathname.slice(base.length) || '/';
  return pathname;
}
