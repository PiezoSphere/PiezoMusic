import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { MOODS, MOOD_LABELS, moodInProse } from '../shared/tracks.ts';
import {
  DEFAULT_LOCALE,
  LOCALES,
  NON_DEFAULT_LOCALES,
  getLocale,
  hreflangAlternates,
  isLocale,
  localeBasePath,
  localeDir,
  localeFromPathname,
  localizePath,
  stripLocale,
  type LocaleCode,
} from '../shared/i18n/locales.ts';
import { MOOD_COPY, moodLabel, moodProse } from '../shared/i18n/moods.ts';
import { en } from '../shared/i18n/messages/en.ts';
import type { MessageKey, MessageValue } from '../shared/i18n/messages/en.ts';
import { MESSAGES, messagesFor } from '../shared/i18n/messages/index.ts';
import {
  formatMessage,
  languageName,
  localizedListJoin,
  t,
  tp,
} from '../shared/i18n/format.ts';
import { RUNTIME_MESSAGE_KEYS, runtimeJson, runtimePayload } from '../shared/i18n/runtime.ts';
import {
  breadcrumbSchema,
  moodBreadcrumbSchema,
  searchActionTarget,
  sitemapEntries,
  trackSchema,
  websiteSchema,
} from '../shared/seo.ts';

const LOCALE_CODES = LOCALES.map((locale) => locale.code);
const EN_KEYS = Object.keys(en) as MessageKey[];
const ORIGIN = 'https://pochimusic.example.test';

function placeholders(value: MessageValue): Set<string> {
  const strings = typeof value === 'string' ? [value] : Object.values(value).filter((s): s is string => typeof s === 'string');
  const found = new Set<string>();
  for (const text of strings) for (const match of text.matchAll(/\{(\w+)\}/g)) found.add(match[1] as string);
  return found;
}

function allStrings(value: MessageValue): string[] {
  return typeof value === 'string' ? [value] : Object.values(value).filter((s): s is string => typeof s === 'string');
}

describe('locale registry', () => {
  it('has the top ten total-speaker launch locales in stable order', () => {
    expect(LOCALE_CODES).toEqual(['en', 'zh-Hans', 'hi', 'es', 'fr', 'ar', 'bn', 'pt', 'ru', 'ur']);
    expect(LOCALES).toHaveLength(10);
    expect(NON_DEFAULT_LOCALES.map((locale) => locale.code)).toEqual([
      'zh-Hans',
      'hi',
      'es',
      'fr',
      'ar',
      'bn',
      'pt',
      'ru',
      'ur',
    ]);
    expect(DEFAULT_LOCALE).toBe('en');
  });

  it('describes English root, localized prefixes, scripts and text directions', () => {
    expect(getLocale('en')).toMatchObject({
      code: 'en',
      pathPrefix: '',
      bcp47: 'en',
      hreflang: 'en',
      dir: 'ltr',
      nativeName: 'English',
      englishName: 'English',
      ogLocale: 'en_US',
      enabled: true,
    });
    expect(getLocale('zh-Hans')).toMatchObject({
      pathPrefix: 'zh',
      bcp47: 'zh-Hans',
      nativeName: '简体中文',
      englishName: 'Chinese (Simplified)',
      ogLocale: 'zh_CN',
      dir: 'ltr',
    });
    expect(getLocale('hi')).toMatchObject({ nativeName: 'हिन्दी', englishName: 'Hindi', ogLocale: 'hi_IN' });
    expect(getLocale('es')).toMatchObject({ nativeName: 'Español', englishName: 'Spanish', ogLocale: 'es_ES' });
    expect(getLocale('fr')).toMatchObject({ nativeName: 'Français', englishName: 'French', ogLocale: 'fr_FR' });
    expect(getLocale('ar')).toMatchObject({ nativeName: 'العربية', dir: 'rtl' });
    expect(getLocale('bn')).toMatchObject({ nativeName: 'বাংলা', englishName: 'Bengali', ogLocale: 'bn_BD' });
    expect(getLocale('pt')).toMatchObject({ nativeName: 'Português', englishName: 'Portuguese', ogLocale: 'pt_BR' });
    expect(getLocale('ru')).toMatchObject({ nativeName: 'Русский', englishName: 'Russian', ogLocale: 'ru_RU' });
    expect(getLocale('ur')).toMatchObject({ nativeName: 'اردو', englishName: 'Urdu', ogLocale: 'ur_PK', dir: 'rtl' });
    expect(LOCALES.filter((locale) => locale.dir === 'rtl').map((locale) => locale.code)).toEqual(['ar', 'ur']);
    expect(localeDir('ar')).toBe('rtl');
    expect(localeDir('hi')).toBe('ltr');
    for (const locale of LOCALES) {
      expect(locale.enabled, locale.code).toBe(true);
      expect(locale.pathPrefix === '' || /^[a-z]+$/.test(locale.pathPrefix), locale.code).toBe(true);
    }
  });

  it('guards locale codes', () => {
    for (const code of LOCALE_CODES) expect(isLocale(code), code).toBe(true);
    for (const bad of ['zh', 'zh-Hant', 'EN', 'de', '', null, undefined, 3]) expect(isLocale(bad), String(bad)).toBe(false);
    expect(() => getLocale('de' as LocaleCode)).toThrow();
  });
});

describe('locale path helpers', () => {
  it('detects the locale from a pathname without prefix confusion', () => {
    expect(localeFromPathname('/')).toBe('en');
    expect(localeFromPathname('')).toBe('en');
    expect(localeFromPathname('/browse/')).toBe('en');
    expect(localeFromPathname('/zh')).toBe('zh-Hans');
    expect(localeFromPathname('/zh/')).toBe('zh-Hans');
    expect(localeFromPathname('/zh/browse/')).toBe('zh-Hans');
    expect(localeFromPathname('/zhx/')).toBe('en');
    expect(localeFromPathname('/zhx')).toBe('en');
    expect(localeFromPathname('/english/')).toBe('en');
    for (const locale of NON_DEFAULT_LOCALES) {
      expect(localeFromPathname(`/${locale.pathPrefix}/`), locale.code).toBe(locale.code);
      expect(localeFromPathname(`/${locale.pathPrefix}/track/x/`), locale.code).toBe(locale.code);
      expect(localeFromPathname(`/${locale.pathPrefix}x/`), locale.code).toBe('en');
    }
  });

  it('localizes paths, keeps English unchanged and never emits /en/', () => {
    expect(localizePath('en', '/')).toBe('/');
    expect(localizePath('en', '/browse/')).toBe('/browse/');
    expect(localizePath('en', '/browse')).toBe('/browse');
    expect(localizePath('zh-Hans', '/')).toBe('/zh/');
    expect(localizePath('zh-Hans', '/browse/')).toBe('/zh/browse/');
    expect(localizePath('zh-Hans', '/browse')).toBe('/zh/browse');
    expect(localizePath('ar', '/mood/chill/')).toBe('/ar/mood/chill/');
    expect(localizePath('ar', '/')).toBe('/ar/');
    for (const locale of NON_DEFAULT_LOCALES) {
      for (const base of ['/', '/browse/', '/mood/chill/', '/track/x/']) {
        const localized = localizePath(locale.code, base);
        expect(localized.startsWith(`/${locale.pathPrefix}/`), localized).toBe(true);
        expect(localized).not.toContain('/en/');
        expect(localized.endsWith('/'), base).toBe(base.endsWith('/'));
        // Idempotent even if a caller hands in an already localized path.
        expect(localizePath(locale.code, localized)).toBe(localized);
      }
    }
    expect(localizePath('en', '/browse/')).not.toContain('/en/');
  });

  it('strips locale prefixes and leaves non-prefixed paths untouched', () => {
    expect(stripLocale('/zh/')).toBe('/');
    expect(stripLocale('/zh')).toBe('/');
    expect(stripLocale('/zh/browse/')).toBe('/browse/');
    expect(stripLocale('/ar/track/x/')).toBe('/track/x/');
    expect(stripLocale('/browse/')).toBe('/browse/');
    expect(stripLocale('/')).toBe('/');
    expect(stripLocale('/zhx/')).toBe('/zhx/');
    expect(localeBasePath('/fr/mood/chill/')).toBe('/mood/chill/');
    expect(localeBasePath('/mood/chill/')).toBe('/mood/chill/');
  });

  it('emits reciprocal hreflang alternates plus x-default English', () => {
    const alternates = hreflangAlternates(ORIGIN, '/browse/');
    expect(alternates).toHaveLength(LOCALES.length + 1);
    expect(alternates.map((entry) => entry.hreflang)).toEqual([...LOCALES.map((l) => l.hreflang), 'x-default']);
    expect(alternates[0]).toEqual({ hreflang: 'en', href: `${ORIGIN}/browse/` });
    expect(alternates.find((entry) => entry.hreflang === 'zh-Hans')?.href).toBe(`${ORIGIN}/zh/browse/`);
    expect(alternates.at(-1)).toEqual({ hreflang: 'x-default', href: `${ORIGIN}/browse/` });
    for (const entry of alternates) {
      expect(entry.href.startsWith(ORIGIN)).toBe(true);
      expect(entry.href).not.toContain('/en/');
    }
    // Reciprocity: every localized page emits the exact same alternate set.
    for (const locale of LOCALES) {
      const localized = localizePath(locale.code, '/browse/');
      expect(hreflangAlternates(ORIGIN, localized), locale.code).toEqual(alternates);
    }
    const home = hreflangAlternates(ORIGIN, '/');
    expect(home.find((entry) => entry.hreflang === 'zh-Hans')?.href).toBe(`${ORIGIN}/zh/`);
    expect(home[0]?.href).toBe(`${ORIGIN}/`);
  });
});

describe('dictionaries', () => {
  it('covers exactly the same keys in every locale with no empty values', () => {
    const expectedKeys = [...EN_KEYS].sort();
    for (const code of LOCALE_CODES) {
      const dict = MESSAGES[code];
      expect(dict, code).toBeTruthy();
      expect(messagesFor(code)).toBe(dict);
      expect(Object.keys(dict).sort(), code).toEqual(expectedKeys);
      for (const key of EN_KEYS) {
        const strings = allStrings(dict[key]);
        expect(strings.length, `${code} ${key}`).toBeGreaterThan(0);
        for (const value of strings) expect(value.trim(), `${code} ${key}`).not.toBe('');
      }
    }
  });

  it('keeps placeholder sets identical to English for every key and plural form', () => {
    for (const key of EN_KEYS) {
      const expected = placeholders(en[key]);
      for (const code of LOCALE_CODES) {
        const actual = placeholders(MESSAGES[code][key]);
        expect([...actual].sort(), `${code} ${key}`).toEqual([...expected].sort());
      }
    }
  });

  it('provides every CLDR plural category its locale needs plus other', () => {
    const pluralKeys = EN_KEYS.filter((key) => typeof en[key] === 'object');
    expect(pluralKeys.length).toBeGreaterThan(0);
    for (const code of LOCALE_CODES) {
      const categories = new Intl.PluralRules(code).resolvedOptions().pluralCategories;
      for (const key of pluralKeys) {
        const value = MESSAGES[code][key];
        expect(typeof value, `${code} ${key}`).toBe('object');
        if (typeof value !== 'object') continue;
        expect(value.other, `${code} ${key} other`).toBeTruthy();
        for (const category of categories) {
          expect(value[category], `${code} ${key} ${category}`).toBeTruthy();
        }
      }
    }
  });

  it('selects CLDR plural categories for counts across locales', () => {
    const counts = [0, 1, 2, 5, 11, 21, 100];
    const seen: Record<string, Set<string>> = {};
    for (const code of LOCALE_CODES) {
      const rules = new Intl.PluralRules(code);
      const value = MESSAGES[code]['count.tracks'];
      expect(typeof value).toBe('object');
      if (typeof value !== 'object') continue;
      seen[code] = new Set();
      for (const count of counts) {
        const category = rules.select(count);
        seen[code]?.add(category);
        const template = value[category] ?? value.other ?? '';
        expect(formatMessage(template, { count }), `${code} ${count}`).toBe(tp(code, 'count.tracks', count));
        const result = tp(code, 'count.tracks', count);
        expect(result).toContain(String(count));
      }
    }
    expect(seen.en).toEqual(new Set(['one', 'other']));
    expect(seen['zh-Hans']).toEqual(new Set(['other']));
    expect(seen.ar).toEqual(new Set(['zero', 'one', 'two', 'few', 'many', 'other']));
    expect(seen.ru?.has('one')).toBe(true);
    expect(seen.ru?.has('few')).toBe(true);
    expect(seen.ru?.has('many')).toBe(true);
    // Singular/plural English outputs match the existing UI strings exactly.
    expect(tp('en', 'count.tracks', 1)).toBe('1 track');
    expect(tp('en', 'count.tracks', 2)).toBe('2 tracks');
    expect(tp('en', 'count.songs', 1)).toBe('1 song');
    expect(tp('en', 'count.songs', 2)).toBe('2 songs');
    expect(tp('en', 'count.trackLabel', 1)).toBe('track');
    expect(tp('en', 'count.trackLabel', 2)).toBe('tracks');
    expect(tp('en', 'search.firstOfTotal', 24, { shown: 24, total: 35 })).toBe('first 24 of 35 songs');
  });

  it('reproduces the current English navigation, home, search and player copy verbatim', () => {
    expect(en['base.skip']).toBe('Skip to content');
    expect(en['base.footer.tagline']).toBe('Free music to put on. No account, no download, no autoplay.');
    expect(en['base.footer.legal']).toBe(
      '© {year} PochiMusic. Tracks are AI-composed unless a page says otherwise. Playback preferences stay on this device.',
    );
    expect(en['nav.allMusic']).toBe('All music');
    expect(en['nav.browse']).toBe('Browse');
    expect(en['nav.settings']).toBe('Settings');
    expect(en['tabs.home']).toBe('Home');
    expect(en['tabs.search']).toBe('Search');
    expect(en['home.metaTitle']).toBe('PochiMusic — free music by mood');
    expect(en['home.title']).toBe('Music to put on.');
    expect(tp('en', 'home.lede', 1)).toBe(
      '1 track, sorted by how you feel rather than who made them. Tap a sleeve and it plays on this page. Nothing starts on its own.',
    );
    expect(tp('en', 'home.lede', 5)).toBe(
      '5 tracks, sorted by how you feel rather than who made them. Tap a sleeve and it plays on this page. Nothing starts on its own.',
    );
    expect(formatMessage(tp('en', 'mood.lede.tracks', 5, { mood: 'Chill' }))).toBe(
      '5 tracks. Chill is one of eight moods; pick another any time.',
    );
    expect(en['search.hint.idle']).toBe('Press / to search. Results replace the mood rows.');
    expect(en['search.hint.active']).toBe('Esc clears the search.');
    expect(en['search.loading']).toBe('Loading songs…');
    expect(en['search.failed']).toBe("Search didn't load. Check your connection, then try again.");
    expect(en['search.empty']).toBe('No songs match that.');
    expect(t('en', 'search.active', { position: 3, total: 24, title: 'Rain on the Coromandel', more: ', chill' })).toBe(
      '3 of 24: Rain on the Coromandel, chill',
    );
    expect(t('en', 'embed.note', { provider: 'Bandcamp' })).toBe(
      'Plays on Bandcamp. The player loads after you tap, and Bandcamp may set its own cookies once it does.',
    );
    expect(en['embed.loading']).toBe('Loading the player…');
    expect(en['embed.failed']).toBe("This player didn't load. Check your connection, then tap Play.");
    expect(en['track.error']).toBe("This song didn't load. Check your connection, then tap Play.");
    expect(en['track.fullscreen']).toBe('Fullscreen');
    expect(en['track.exitFullscreen']).toBe('Exit fullscreen');
    expect(en['track.related']).toBe('Related');
    expect(en['common.play']).toBe('Play');
    expect(en['common.pause']).toBe('Pause');
    expect(en['common.open']).toBe('Open');
    expect(en['common.aiComposed']).toBe('AI-composed');
    expect(en['ad.label']).toBe('Ad');
    expect(en['ad.reserved']).toBe('Reserved space for advertising');
    expect(t('en', 'track.hint.tagged', { kind: 'Instrumental', language: 'English', tags: 'lofi, rain and swung' })).toBe(
      'Instrumental, in English. Tagged lofi, rain and swung.',
    );

    // Spot-check that the source view/components/scripts still use the
    // dictionary keys that carry those exact strings (the English literal lives
    // in the en dictionary; the portal reads it through `t`, ADR-023).
    expect(readFileSync('portal/src/layouts/Base.astro', 'utf8')).toContain("t(locale, 'base.skip')");
    expect(readFileSync('portal/src/scripts/player.ts', 'utf8')).toContain("t('track.error')");
    expect(readFileSync('portal/src/scripts/search.ts', 'utf8')).toContain("t('search.failed')");
    expect(readFileSync('portal/src/scripts/embed.ts', 'utf8')).toContain("t('embed.loading')");
    expect(readFileSync('portal/src/views/HomeView.astro', 'utf8')).toContain("t(locale, 'home.title')");
  });

  it('uses no unapproved ALL-CAPS words in localized prose values', () => {
    const allowed = new Set(['AI', 'SIL', 'MIT', 'SPEC', 'SVG', 'PNG', 'CDN', 'CC0', 'ADR', 'WAV', 'MP3']);
    for (const code of LOCALE_CODES) {
      if (code === 'en') continue; // English mood labels/eyebrows are the pinned source copy
      for (const key of EN_KEYS) {
        for (const value of allStrings(MESSAGES[code][key])) {
          for (const word of value.match(/\b[A-Z]{2,}\b/g) ?? []) {
            expect(allowed.has(word), `${code} ${key}: ${word}`).toBe(true);
          }
        }
      }
    }
  });
});

describe('mood copy', () => {
  it('covers all eight moods in all ten locales', () => {
    for (const code of LOCALE_CODES) {
      expect(Object.keys(MOOD_COPY[code]).sort()).toEqual([...MOODS].sort());
      for (const mood of MOODS) {
        const copy = MOOD_COPY[code][mood];
        expect(copy.label.trim(), `${code} ${mood} label`).not.toBe('');
        expect(copy.prose.trim(), `${code} ${mood} prose`).not.toBe('');
        expect(moodLabel(code, mood)).toBe(copy.label);
        expect(moodProse(code, mood)).toBe(copy.prose);
      }
    }
  });

  it('keeps the existing English ALL-CAPS labels and prose behavior', () => {
    for (const mood of MOODS) {
      expect(moodLabel('en', mood)).toBe(MOOD_LABELS[mood]);
      expect(moodProse('en', mood)).toBe(moodInProse(MOOD_LABELS[mood]));
      expect(MOOD_COPY.en[mood]).toEqual({ label: MOOD_LABELS[mood], prose: moodInProse(MOOD_LABELS[mood]) });
    }
    expect(moodLabel('en', 'chill')).toBe('CHILL');
    expect(moodProse('en', 'chill')).toBe('Chill');
  });

  it('uses natural-case labels for non-English locales (no imported ALL-CAPS shouting)', () => {
    for (const code of LOCALE_CODES) {
      if (code === 'en') continue;
      const labels = MOODS.map((mood) => moodLabel(code, mood));
      expect(new Set(labels).size, `${code} mood labels distinct`).toBe(MOODS.length);
      for (const label of labels) expect(label).not.toMatch(/\b[A-Z]{2,}\b/);
    }
  });
});

describe('formatting helpers', () => {
  it('interpolates named placeholders and leaves unknown ones visible', () => {
    expect(formatMessage('Hello {name}, {count} items', { name: 'Ada', count: 3 })).toBe('Hello Ada, 3 items');
    expect(formatMessage('Hi {missing}', {})).toBe('Hi {missing}');
    expect(formatMessage('plain')).toBe('plain');
    expect(t('en', 'track.seek', { title: 'A Track' })).toBe('Seek in A Track');
  });

  it('joins lists like the existing English sentenceList and localizes others', () => {
    expect(localizedListJoin('en', [])).toBe('');
    expect(localizedListJoin('en', ['a'])).toBe('a');
    expect(localizedListJoin('en', ['a', 'b'])).toBe('a and b');
    expect(localizedListJoin('en', ['a', 'b', 'c'])).toBe('a, b and c');
    expect(localizedListJoin('en', ['a', 'b', 'c', 'd'])).toBe('a, b, c and d');
    expect(localizedListJoin('en', [' a ', 'b', '  ', 'c'])).toBe('a, b and c');
    for (const code of LOCALE_CODES) {
      if (code === 'en') continue;
      const expected = new Intl.ListFormat(code, { style: 'long', type: 'conjunction' }).format(['a', 'b', 'c']);
      expect(localizedListJoin(code, ['a', 'b', 'c']), code).toBe(expected);
      expect(localizedListJoin(code, ['only']), code).toBe('only');
      expect(localizedListJoin(code, []), code).toBe('');
    }
    expect(localizedListJoin('zh-Hans', ['a', 'b', 'c'])).not.toBe('a, b and c');
  });

  it('names catalog languages and falls back to the lowercased tag', () => {
    expect(languageName('en', 'en')).toBe('English');
    expect(languageName('en', 'en-GB')).toBe('English');
    expect(languageName('en', 'ur')).toBe('Urdu');
    expect(languageName('en', 'zh')).toBe('Chinese');
    expect(languageName('en', 'hi')).toBe('Hindi');
    expect(languageName('en', 'pt-BR')).toBe('Portuguese');
    expect(languageName('en', 'zz')).toBe('zz');
    expect(languageName('en', '')).toBe('');
    for (const code of LOCALE_CODES) {
      for (const tag of ['en', 'hi', 'ur', 'zh-Hans']) {
        const name = languageName(code, tag);
        expect(name.trim(), `${code} ${tag}`).not.toBe('');
        expect(name, `${code} ${tag}`).not.toMatch(/^[A-Z]{2,}$/);
      }
      expect(languageName(code, 'zz'), `${code} unknown`).toBe('zz');
    }
    expect(languageName('fr', 'en')).not.toBe('en');
    expect(languageName('ar', 'ur')).not.toBe('ur');
  });
});

describe('runtime payload', () => {
  it('includes every runtime key for every locale and stays JSON-serializable and small', () => {
    for (const code of LOCALE_CODES) {
      const payload = runtimePayload(code);
      const roundTrip = JSON.parse(JSON.stringify(payload)) as typeof payload;
      expect(roundTrip).toEqual(payload);
      expect(payload.locale).toBe(code);
      expect(payload.dir).toBe(getLocale(code).dir);
      expect(payload.pathPrefix).toBe(getLocale(code).pathPrefix);
      expect(payload.bcp47).toBe(getLocale(code).bcp47);
      expect(Object.keys(payload.messages).sort()).toEqual([...RUNTIME_MESSAGE_KEYS].sort());
      expect(Object.keys(payload.moods).sort()).toEqual([...MOODS].sort());
      for (const mood of MOODS) expect(payload.moods[mood], `${code} ${mood}`).toBe(moodLabel(code, mood));
      for (const key of RUNTIME_MESSAGE_KEYS) {
        expect(payload.messages[key], `${code} ${key}`).toEqual(MESSAGES[code][key]);
      }
      const json = runtimeJson(code);
      expect(json).toBe(JSON.stringify(payload));
      expect(new TextEncoder().encode(json).length, `${code} payload size`).toBeLessThan(3072);
    }
  });

  it('interpolates and pluralizes runtime values with the same helpers', () => {
    const enPayload = runtimePayload('en');
    expect(
      formatMessage(enPayload.messages['search.active'] as string, { position: 1, total: 2, title: 'X', more: '' }),
    ).toBe(
      '1 of 2: X',
    );
    expect(enPayload.messages['search.failed']).toBe(en['search.failed']);
    for (const code of LOCALE_CODES) {
      const payload = runtimePayload(code);
      const value = payload.messages['count.songs'];
      expect(typeof value).toBe('object');
      if (typeof value !== 'object') continue;
      for (const count of [0, 1, 2, 5, 11, 21, 100]) {
        const category = new Intl.PluralRules(code).select(count);
        const template = value[category] ?? value.other ?? '';
        expect(formatMessage(template, { count }), `${code} ${count}`).toBe(tp(code, 'count.songs', count));
      }
      expect(
        formatMessage(payload.messages['embed.iframeTitle'] as string, { title: 'Track', provider: 'Bandcamp' }),
      ).toBe(
        t(code, 'embed.iframeTitle', { title: 'Track', provider: 'Bandcamp' }),
      );
    }
  });
});

describe('localized SEO helpers', () => {
  it('keeps English defaults byte-identical', () => {
    const site = websiteSchema({ origin: ORIGIN, description: 'd' });
    expect(site.url).toBe(`${ORIGIN}/`);
    expect(site.inLanguage).toBe('en');
    expect(site.name).toBe('PochiMusic');
    expect((site.potentialAction as Record<string, unknown>).target).toEqual({
      '@type': 'EntryPoint',
      urlTemplate: `${ORIGIN}/?q={search_term_string}`,
    });
    expect(searchActionTarget(ORIGIN)).toBe(`${ORIGIN}/?q={search_term_string}`);
  });

  it('localizes the website schema and its SearchAction target', () => {
    const site = websiteSchema({ origin: ORIGIN, description: 'وصف', name: 'PochiMusic', locale: 'ar' });
    expect(site.name).toBe('PochiMusic');
    expect(site.url).toBe(`${ORIGIN}/ar/`);
    expect(site.inLanguage).toBe('ar');
    expect(site.description).toBe('وصف');
    expect((site.potentialAction as Record<string, unknown>).target).toEqual({
      '@type': 'EntryPoint',
      urlTemplate: `${ORIGIN}/ar/?q={search_term_string}`,
    });
    expect(searchActionTarget(ORIGIN, 'zh-Hans')).toBe(`${ORIGIN}/zh/?q={search_term_string}`);
    for (const locale of NON_DEFAULT_LOCALES) {
      expect(searchActionTarget(ORIGIN, locale.code)).toBe(
        `${ORIGIN}/${locale.pathPrefix}/?q={search_term_string}`,
      );
      expect(searchActionTarget(ORIGIN, locale.code)).not.toContain('/en/');
    }
  });

  it('localizes track page URL and breadcrumb while leaving the recording name alone', () => {
    const [recording, breadcrumb] = trackSchema({
      origin: ORIGIN,
      slug: 'rain-on-the-coromandel',
      title: 'Rain on the Coromandel',
      mood: 'chill',
      durationSec: 125,
      description: 'description localisée',
      datePublished: '2026-12-14',
      locale: 'fr',
      homeLabel: 'Accueil',
      moodLabel: 'Détente',
    });
    expect(recording?.name).toBe('Rain on the Coromandel');
    expect(recording?.description).toBe('description localisée');
    expect(recording?.url).toBe(`${ORIGIN}/fr/track/rain-on-the-coromandel/`);
    const items = breadcrumb?.itemListElement as Record<string, unknown>[];
    expect(items.map((item) => item.name)).toEqual(['Accueil', 'Détente', 'Rain on the Coromandel']);
    expect(items.map((item) => item.item)).toEqual([
      `${ORIGIN}/fr/`,
      `${ORIGIN}/fr/mood/chill/`,
      `${ORIGIN}/fr/track/rain-on-the-coromandel/`,
    ]);
  });

  it('localizes standalone breadcrumb helpers with optional labels', () => {
    const moodCrumb = moodBreadcrumbSchema({ origin: ORIGIN, mood: 'chill', locale: 'es' });
    const items = moodCrumb.itemListElement as Record<string, unknown>[];
    expect(items.map((item) => item.name)).toEqual(['PochiMusic', 'Chill']);
    expect(items.map((item) => item.item)).toEqual([`${ORIGIN}/es/`, `${ORIGIN}/es/mood/chill/`]);
    const localized = breadcrumbSchema({
      origin: ORIGIN,
      mood: 'chill',
      title: 'Track',
      slug: 'track',
      locale: 'ar',
      homeLabel: 'الرئيسية',
      moodLabel: 'استرخاء',
    });
    const arItems = localized.itemListElement as Record<string, unknown>[];
    expect(arItems.map((item) => item.name)).toEqual(['الرئيسية', 'استرخاء', 'Track']);
    expect(arItems[0]?.item).toBe(`${ORIGIN}/ar/`);
  });

  it('emits localized indexable sitemap entries while keeping English trust pages once', () => {
    const tracks = [
      { slug: 'b-track', createdOn: '2026-12-14' },
      { slug: 'a-track', createdOn: '2026-12-10' },
    ];
    const defaultEntries = sitemapEntries(ORIGIN, tracks);
    expect(sitemapEntries(ORIGIN, tracks, {})).toEqual(defaultEntries);
    expect(sitemapEntries(ORIGIN, tracks, { locales: ['en'] })).toEqual(defaultEntries);
    expect(defaultEntries.map((entry) => entry.loc)).toEqual([
      `${ORIGIN}/`,
      ...MOODS.map((mood) => `${ORIGIN}/mood/${mood}/`),
      `${ORIGIN}/track/a-track/`,
      `${ORIGIN}/track/b-track/`,
      `${ORIGIN}/browse/`,
      `${ORIGIN}/credits/`,
      `${ORIGIN}/privacy/`,
      `${ORIGIN}/settings/`,
      `${ORIGIN}/takedown/`,
    ]);
    expect(defaultEntries.filter((entry) => entry.lastmod)).toHaveLength(tracks.length);

    const all = sitemapEntries(ORIGIN, tracks, { locales: LOCALE_CODES });
    const locs = all.map((entry) => entry.loc);
    expect(new Set(locs).size).toBe(locs.length);
    expect(locs).not.toContain(`${ORIGIN}/en/`);
    for (const loc of locs) expect(loc).not.toContain('/en/');
    // English trust pages stay English-only and appear exactly once.
    for (const page of ['credits', 'privacy', 'takedown']) {
      expect(locs.filter((loc) => loc === `${ORIGIN}/${page}/`), page).toHaveLength(1);
    }
    // Every non-default locale gets home + 8 moods + tracks + browse + settings.
    for (const locale of NON_DEFAULT_LOCALES) {
      const prefix = `/${locale.pathPrefix}/`;
      const localized = locs.filter((loc) => new URL(loc).pathname.startsWith(prefix));
      expect(localized.length, locale.code).toBe(1 + MOODS.length + tracks.length + 2);
      expect(localized, locale.code).toContain(`${ORIGIN}${prefix}`);
      for (const mood of MOODS) expect(localized, `${locale.code} ${mood}`).toContain(`${ORIGIN}${prefix}mood/${mood}/`);
      for (const track of tracks) expect(localized, `${locale.code} ${track.slug}`).toContain(`${ORIGIN}${prefix}track/${track.slug}/`);
      expect(localized).toContain(`${ORIGIN}${prefix}browse/`);
      expect(localized).toContain(`${ORIGIN}${prefix}settings/`);
      expect(localized).not.toContain(`${ORIGIN}${prefix}credits/`);
    }
    // Localized track pages do not duplicate lastmod; only English tracks carry it.
    expect(all.filter((entry) => entry.lastmod)).toHaveLength(tracks.length);

    const frOnly = sitemapEntries(ORIGIN, tracks, { locales: ['fr'] });
    expect(frOnly.map((entry) => entry.loc)).toContain(`${ORIGIN}/fr/`);
    expect(frOnly.map((entry) => entry.loc)).not.toContain(`${ORIGIN}/es/`);
  });
});
