// Locale -> dictionary map. Importing this module is safe at build time and in
// tests, but it must never be imported by client scripts: the client reads a
// small JSON runtime payload (shared/i18n/runtime.ts) instead, so the
// dictionaries never enter the initial JS bundle.

import type { LocaleCode } from '../locales.ts';
import { en } from './en.ts';
import type { Messages } from './en.ts';
import { zhHans } from './zh-Hans.ts';
import { hi } from './hi.ts';
import { es } from './es.ts';
import { fr } from './fr.ts';
import { ar } from './ar.ts';
import { bn } from './bn.ts';
import { pt } from './pt.ts';
import { ru } from './ru.ts';
import { ur } from './ur.ts';

export { en, zhHans, hi, es, fr, ar, bn, pt, ru, ur };
export type { MessageKey, MessageValue, Messages } from './en.ts';

export const MESSAGES: Record<LocaleCode, Messages> = {
  en,
  'zh-Hans': zhHans,
  hi,
  es,
  fr,
  ar,
  bn,
  pt,
  ru,
  ur,
};

export function messagesFor(locale: LocaleCode): Messages {
  return MESSAGES[locale] ?? MESSAGES.en;
}
