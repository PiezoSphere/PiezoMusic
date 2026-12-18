// Locale registry and pure path helpers for the Phase 1 i18n foundation.
//
// English is the default locale and lives at `/` with no prefix (there is never
// an `/en/` route). Every other locale lives under its short static URL prefix
// (`/zh/`, `/hi/`, ...). The set is the top ten languages by total speakers
// (native + second-language), with Simplified Chinese using the `zh` URL prefix
// and the `zh-Hans` BCP-47 tag. See ADR-023 in Docs/DECISIONS.md.
//
// This module stays dependency-free and pure so Astro frontmatter, build scripts
// and vitest can all import it. It intentionally does not import shared/seo.ts
// (seo.ts imports this module for localized URLs).

export type LocaleCode = 'en' | 'zh-Hans' | 'hi' | 'es' | 'fr' | 'ar' | 'bn' | 'pt' | 'ru' | 'ur';

export type TextDirection = 'ltr' | 'rtl';

export interface LocaleDef {
  /** Stable locale code used by dictionaries and locale-aware Intl. */
  code: LocaleCode;
  /** URL path segment without slashes; '' for the root English locale. */
  pathPrefix: string;
  /** BCP-47 tag used for `<html lang>` and Intl APIs. */
  bcp47: string;
  /** Value emitted in `<link rel="alternate" hreflang="...">` and sitemaps. */
  hreflang: string;
  dir: TextDirection;
  /** Endonym shown in a language switcher. */
  nativeName: string;
  /** English name, kept for editors and non-localized contexts. */
  englishName: string;
  /** Open Graph locale (language_TERRITORY where a territory is conventional). */
  ogLocale: string;
  enabled: boolean;
}

export const DEFAULT_LOCALE: LocaleCode = 'en';

/** Ordered registry: English first, then the nine non-default locales in the
 *  launch order (top-10 by total speakers). Keep this order stable — navigation,
 *  hreflang alternates and the sitemap all follow it. */
export const LOCALES: readonly LocaleDef[] = [
  {
    code: 'en',
    pathPrefix: '',
    bcp47: 'en',
    hreflang: 'en',
    dir: 'ltr',
    nativeName: 'English',
    englishName: 'English',
    ogLocale: 'en_US',
    enabled: true,
  },
  {
    code: 'zh-Hans',
    pathPrefix: 'zh',
    bcp47: 'zh-Hans',
    hreflang: 'zh-Hans',
    dir: 'ltr',
    nativeName: '简体中文',
    englishName: 'Chinese (Simplified)',
    ogLocale: 'zh_CN',
    enabled: true,
  },
  {
    code: 'hi',
    pathPrefix: 'hi',
    bcp47: 'hi',
    hreflang: 'hi',
    dir: 'ltr',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    ogLocale: 'hi_IN',
    enabled: true,
  },
  {
    code: 'es',
    pathPrefix: 'es',
    bcp47: 'es',
    hreflang: 'es',
    dir: 'ltr',
    nativeName: 'Español',
    englishName: 'Spanish',
    ogLocale: 'es_ES',
    enabled: true,
  },
  {
    code: 'fr',
    pathPrefix: 'fr',
    bcp47: 'fr',
    hreflang: 'fr',
    dir: 'ltr',
    nativeName: 'Français',
    englishName: 'French',
    ogLocale: 'fr_FR',
    enabled: true,
  },
  {
    code: 'ar',
    pathPrefix: 'ar',
    bcp47: 'ar',
    hreflang: 'ar',
    dir: 'rtl',
    nativeName: 'العربية',
    englishName: 'Arabic',
    ogLocale: 'ar',
    enabled: true,
  },
  {
    code: 'bn',
    pathPrefix: 'bn',
    bcp47: 'bn',
    hreflang: 'bn',
    dir: 'ltr',
    nativeName: 'বাংলা',
    englishName: 'Bengali',
    ogLocale: 'bn_BD',
    enabled: true,
  },
  {
    code: 'pt',
    pathPrefix: 'pt',
    bcp47: 'pt',
    hreflang: 'pt',
    dir: 'ltr',
    nativeName: 'Português',
    englishName: 'Portuguese',
    ogLocale: 'pt_BR',
    enabled: true,
  },
  {
    code: 'ru',
    pathPrefix: 'ru',
    bcp47: 'ru',
    hreflang: 'ru',
    dir: 'ltr',
    nativeName: 'Русский',
    englishName: 'Russian',
    ogLocale: 'ru_RU',
    enabled: true,
  },
  {
    code: 'ur',
    pathPrefix: 'ur',
    bcp47: 'ur',
    hreflang: 'ur',
    dir: 'rtl',
    nativeName: 'اردو',
    englishName: 'Urdu',
    ogLocale: 'ur_PK',
    enabled: true,
  },
];

/** All enabled non-default locales, in launch order. */
export const NON_DEFAULT_LOCALES: readonly LocaleDef[] = LOCALES.filter(
  (locale) => locale.enabled && locale.code !== DEFAULT_LOCALE,
);

const BY_CODE = new Map<string, LocaleDef>(LOCALES.map((locale) => [locale.code, locale]));

export function isLocale(value: unknown): value is LocaleCode {
  return typeof value === 'string' && BY_CODE.has(value);
}

export function getLocale(code: LocaleCode): LocaleDef {
  const found = BY_CODE.get(code);
  if (!found) throw new RangeError(`Unknown locale: ${String(code)}`);
  return found;
}

/** Text direction for a locale; handy for `<html dir>` and RTL CSS hooks. */
export function localeDir(code: LocaleCode): TextDirection {
  return getLocale(code).dir;
}

function joinOrigin(origin: string, path: string): string {
  const base = origin.replace(/\/+$/, '');
  const suffix = path.startsWith('/') ? path : `/${path}`;
  return `${base}${suffix}`;
}

/**
 * The locale for a pathname. `/` (and every unprefixed route) is English;
 * `/zh/...` is `zh-Hans`; a segment such as `/zhx/` is not mistaken for `/zh`.
 */
export function localeFromPathname(pathname: string): LocaleCode {
  const path = pathname || '/';
  for (const locale of LOCALES) {
    if (!locale.enabled || locale.pathPrefix === '') continue;
    const prefix = `/${locale.pathPrefix}`;
    if (path === prefix || path.startsWith(`${prefix}/`)) return locale.code;
  }
  return DEFAULT_LOCALE;
}

/**
 * Localizes an unprefixed root-relative path. English returns the input path
 * unchanged (including its trailing slash); non-English prefixes `/<prefix>`
 * and preserves a trailing slash. For example:
 *   localizePath('zh-Hans', '/')          -> '/zh/'
 *   localizePath('zh-Hans', '/browse/')   -> '/zh/browse/'
 *   localizePath('zh-Hans', '/browse')    -> '/zh/browse'
 *   localizePath('en', '/browse/')        -> '/browse/'
 * It never emits `/en/`.
 */
export function localizePath(locale: LocaleCode, basePath: string): string {
  const def = getLocale(locale);
  if (def.code === DEFAULT_LOCALE) return basePath;
  const path = basePath === '' ? '/' : basePath.startsWith('/') ? basePath : `/${basePath}`;
  const prefix = `/${def.pathPrefix}`;
  if (path === '/') return `${prefix}/`;
  // Strip any accidental existing locale prefix so callers cannot double it.
  const unprefixed = stripLocale(path);
  return `${prefix}${unprefixed.startsWith('/') ? unprefixed : `/${unprefixed}`}`;
}

/** Removes a locale URL prefix; the result is the equivalent English path.
 *  Unprefixed paths (and `/zhx/`) are returned unchanged. */
export function stripLocale(pathname: string): string {
  const locale = localeFromPathname(pathname);
  if (locale === DEFAULT_LOCALE) return pathname;
  const def = getLocale(locale);
  const prefix = `/${def.pathPrefix}`;
  const rest = pathname.slice(prefix.length);
  if (rest === '' || rest === '/') return '/';
  return rest.startsWith('/') ? rest : `/${rest}`;
}

/** The unprefixed base path for a pathname (alias of stripLocale, named for
 *  callers computing href/canonical/hreflang from the current URL). */
export function localeBasePath(pathname: string): string {
  return stripLocale(pathname);
}

export interface HreflangAlternate {
  hreflang: string;
  href: string;
}

/**
 * One absolute alternate per enabled locale for `basePath`, plus an `x-default`
 * pointing at the English root. Every alternate is reciprocal (the same list is
 * emitted on every localized page) and includes the current page itself.
 */
export function hreflangAlternates(origin: string, basePath: string): HreflangAlternate[] {
  const unprefixed = stripLocale(basePath === '' ? '/' : basePath);
  const alternates: HreflangAlternate[] = LOCALES.filter((locale) => locale.enabled).map((locale) => ({
    hreflang: locale.hreflang,
    href: joinOrigin(origin, localizePath(locale.code, unprefixed)),
  }));
  alternates.push({
    hreflang: 'x-default',
    href: joinOrigin(origin, localizePath(DEFAULT_LOCALE, unprefixed)),
  });
  return alternates;
}
