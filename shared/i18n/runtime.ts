// Build-time builder for the small JSON-serializable runtime payload that
// localized pages hand to client scripts (search.ts, player.ts, theme.ts,
// embed.ts, nav-state.ts, theme toggles).
//
// The client must never import the dictionaries: they would blow the initial-JS
// budget. Each page serialises only the keys listed in RUNTIME_MESSAGE_KEYS
// (about 2 KB of JSON per locale) into a data attribute; `messages` stores the
// exact same template/plural values as the dictionary so client code can
// interpolate named {placeholders} and select CLDR plural forms with
// Intl.PluralRules. Mood chip labels come from `moods`.

import { MOODS, type Mood } from '../tracks.ts';
import { getLocale, type LocaleCode, type TextDirection } from './locales.ts';
import { moodLabel } from './moods.ts';
import { en } from './messages/en.ts';
import type { MessageKey, Messages, MessageValue } from './messages/en.ts';
import { MESSAGES } from './messages/index.ts';

/** The subset of dictionary keys the browser scripts need. Keep this small and
 *  keep every entry either a plain template or a partial plural map. */
export const RUNTIME_MESSAGE_KEYS = [
  'common.play',
  'common.pause',
  'common.open',
  'common.aiComposed',
  'theme.toDark',
  'theme.toLight',
  'theme.switch',
  'search.hint.idle',
  'search.hint.active',
  'search.loading',
  'search.failed',
  'search.empty',
  'search.tagged',
  'search.active',
  'search.firstOfTotal',
  'count.songs',
  'track.error',
  'track.fullscreen',
  'track.exitFullscreen',
  'track.closeFullscreen',
  'track.previous',
  'track.next',
  'track.nowPlaying',
  'track.nothingPlaying',
  'track.progress',
  'track.seek',
  'track.suggested',
  'embed.loading',
  'embed.failed',
  'embed.iframeTitle',
  'ad.label',
  'ad.aria',
  'ad.reserved',
] as const satisfies readonly MessageKey[];

export type RuntimeMessageKey = (typeof RUNTIME_MESSAGE_KEYS)[number];

export interface RuntimePayload {
  locale: LocaleCode;
  /** BCP-47 tag for <html lang> / Intl. */
  bcp47: string;
  dir: TextDirection;
  /** URL path segment without slashes; '' for English. */
  pathPrefix: string;
  /** Localized mood labels keyed by canonical mood id. */
  moods: Record<Mood, string>;
  messages: Record<RuntimeMessageKey, MessageValue>;
}

/** Pure builder: deterministic, JSON-serializable, no DOM or env access. */
export function runtimePayload(locale: LocaleCode): RuntimePayload {
  const def = getLocale(locale);
  const dict: Messages = MESSAGES[locale] ?? MESSAGES.en;
  const messages = {} as Record<RuntimeMessageKey, MessageValue>;
  for (const key of RUNTIME_MESSAGE_KEYS) {
    messages[key] = dict[key] ?? en[key];
  }
  const moods = {} as Record<Mood, string>;
  for (const mood of MOODS) moods[mood] = moodLabel(locale, mood);
  return {
    locale,
    bcp47: def.bcp47,
    dir: def.dir,
    pathPrefix: def.pathPrefix,
    moods,
    messages,
  };
}

/** Serialise for a data attribute / JSON script block. */
export function runtimeJson(locale: LocaleCode): string {
  return JSON.stringify(runtimePayload(locale));
}
