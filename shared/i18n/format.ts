// Pure message formatting, plural selection, list joining and language-name
// lookup. No DOM, no build-time env: safe for Astro frontmatter and unit tests.
//
// Interpolation uses named `{placeholders}`. A dictionary value is either a
// template string or a partial CLDR plural map; `t` reads a plain string (or the
// `other` plural form), while `tp` selects a CLDR category with
// Intl.PluralRules. Missing locales/categories fall back to the localized
// `other` form and then to English.

import type { LocaleCode } from './locales.ts';
import { en } from './messages/en.ts';
import type { MessageKey, MessageValue, Messages } from './messages/en.ts';
import { MESSAGES } from './messages/index.ts';

export type MessageParams = Record<string, string | number | undefined>;

/** Replaces named `{placeholders}` in a template. Unknown placeholders are left
 *  untouched so a missing param is visible in tests instead of silently
 *  collapsing to an empty string. */
export function formatMessage(template: string, params: MessageParams = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}

const pluralRulesCache = new Map<string, Intl.PluralRules>();
function pluralRules(locale: LocaleCode): Intl.PluralRules {
  let rules = pluralRulesCache.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(locale);
    pluralRulesCache.set(locale, rules);
  }
  return rules;
}

function localizedValue(locale: LocaleCode, key: MessageKey): MessageValue | undefined {
  const dict: Messages = MESSAGES[locale] ?? MESSAGES.en;
  return dict[key] ?? en[key];
}

function stringValue(value: MessageValue | undefined): string | undefined {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') return value.other;
  return undefined;
}

function pluralValue(value: MessageValue | undefined, category: Intl.LDMLPluralRule): string | undefined {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return undefined;
  return value[category] ?? value.other;
}

/** Plain lookup: returns the template (or the plural entry's `other` form) with
 *  params interpolated. Always falls back to English when a locale or key is
 *  absent. */
export function t(locale: LocaleCode, key: MessageKey, params: MessageParams = {}): string {
  const value = localizedValue(locale, key);
  const template = stringValue(value) ?? stringValue(en[key]) ?? '';
  return formatMessage(template, params);
}

/** Plural lookup: picks the CLDR category for `count` in `locale` via
 *  Intl.PluralRules. Falls back from localized category -> localized `other` ->
 *  English category -> English `other`. `count` is available to the template as
 *  `{count}` unless overridden in params. */
export function tp(locale: LocaleCode, key: MessageKey, count: number, params: MessageParams = {}): string {
  const category = pluralRules(locale).select(count);
  const value = localizedValue(locale, key);
  const template =
    pluralValue(value, category) ??
    pluralValue(value, 'other') ??
    pluralValue(en[key], category) ??
    pluralValue(en[key], 'other') ??
    '';
  return formatMessage(template, { count, ...params });
}

function englishListJoin(words: string[]): string {
  if (words.length <= 1) return words[0] ?? '';
  if (words.length === 2) return `${words[0]} and ${words[1]}`;
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

/**
 * Joins a list for use inside a sentence. English deliberately matches the
 * existing `sentenceList` in shared/tracks.ts (`a, b and c`, no Oxford comma) so
 * built English pages do not change. Other locales use Intl.ListFormat.
 */
export function localizedListJoin(locale: LocaleCode, items: readonly string[]): string {
  const words = items.map((item) => item.trim()).filter(Boolean);
  if (words.length <= 1) return words[0] ?? '';
  if (locale === 'en') return englishListJoin(words);
  try {
    return new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(words);
  } catch {
    return englishListJoin(words);
  }
}

/** Reviewed English language names matching the previous track-page map, so the
 *  built English hint (`Instrumental, in Urdu.`) is unchanged. */
const ENGLISH_LANGUAGE_NAMES: Record<string, string> = {
  am: 'Amharic',
  ar: 'Arabic',
  bn: 'Bengali',
  de: 'German',
  en: 'English',
  es: 'Spanish',
  fa: 'Persian',
  fr: 'French',
  ha: 'Hausa',
  hi: 'Hindi',
  id: 'Indonesian',
  ig: 'Igbo',
  it: 'Italian',
  ja: 'Japanese',
  ko: 'Korean',
  nl: 'Dutch',
  pa: 'Punjabi',
  pl: 'Polish',
  pt: 'Portuguese',
  ru: 'Russian',
  sv: 'Swedish',
  sw: 'Swahili',
  ta: 'Tamil',
  te: 'Telugu',
  th: 'Thai',
  tr: 'Turkish',
  ur: 'Urdu',
  vi: 'Vietnamese',
  yo: 'Yoruba',
  zh: 'Chinese',
};

/**
 * A language tag's display name in `locale`. English uses the reviewed map
 * above; other locales ask Intl.DisplayNames. An unknown/catalog-less tag (or a
 * runtime without Intl.DisplayNames) falls back to the lowercased base tag,
 * never to ALL-CAPS.
 */
export function languageName(locale: LocaleCode, tag: string): string {
  const base = tag.toLowerCase().split('-')[0] ?? '';
  if (!base) return '';
  if (locale === 'en') return ENGLISH_LANGUAGE_NAMES[base] ?? base;
  try {
    const display = new Intl.DisplayNames(locale, { type: 'language', fallback: 'none' });
    const name = display.of(base);
    if (typeof name === 'string' && name.trim() !== '' && name.toLowerCase() !== base) return name;
  } catch {
    /* fall through to the raw lowercased tag */
  }
  return base;
}
