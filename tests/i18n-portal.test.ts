import { beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { MOODS } from '../shared/tracks.ts';
import {
  LOCALES,
  NON_DEFAULT_LOCALES,
  getLocale,
  localeFromPathname,
  localizePath,
  type LocaleCode,
} from '../shared/i18n/locales.ts';
import { languageName, localizedListJoin, t } from '../shared/i18n/format.ts';
import { moodLabel, moodProse } from '../shared/i18n/moods.ts';
import { runtimePayload, runtimeJson } from '../shared/i18n/runtime.ts';
import { hreflangAlternates } from '../shared/i18n/locales.ts';
import { sitemapPaths, walk } from '../tools/budgets.mjs';
import { htmlPaths } from '../tools/headers.mjs';
import { requireBuiltTree } from './global-setup';

const DIST = 'portal/dist';
const read = (path: string): string => readFileSync(join(DIST, path), 'utf8');
const catalog = readdirSync('content/tracks')
  .filter((name) => name.endsWith('.json'))
  .map((name) => JSON.parse(readFileSync(join('content/tracks', name), 'utf8')) as { slug: string; title: string; mood: string; createdOn: string; tags: string[] });
const CORE_PER_LOCALE = 3 + MOODS.length + catalog.length;
const EXPECTED_PAGES = CORE_PER_LOCALE * (1 + NON_DEFAULT_LOCALES.length) + 3 + 1;

function jsonLd(html: string): Record<string, unknown>[] {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((match) =>
    (() => {
      const parsed: unknown = JSON.parse(match[1] as string);
      return (Array.isArray(parsed) ? parsed : [parsed]) as Record<string, unknown>[];
    })(),
  );
}

function originOf(html: string): string {
  const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1] ?? '';
  return new URL(canonical).origin;
}

describe('Phase 1 localized portal routes', () => {
  beforeAll(() => requireBuiltTree('tests/i18n-portal.test.ts'));

  it(`builds the expected ${EXPECTED_PAGES}-page inventory from the catalog, moods and locales`, () => {
    const pages = walk(DIST, ['.html']);
    expect(pages).toHaveLength(EXPECTED_PAGES);
    for (const locale of LOCALES) {
      if (locale.code === 'en') {
        expect(existsSync(join(DIST, 'index.html'))).toBe(true);
        expect(existsSync(join(DIST, 'browse/index.html'))).toBe(true);
        expect(existsSync(join(DIST, 'settings/index.html'))).toBe(true);
        for (const mood of MOODS) expect(existsSync(join(DIST, `mood/${mood}/index.html`))).toBe(true);
        for (const track of catalog) expect(existsSync(join(DIST, `track/${track.slug}/index.html`))).toBe(true);
      } else {
        expect(existsSync(join(DIST, locale.pathPrefix, 'index.html'))).toBe(true);
        expect(existsSync(join(DIST, locale.pathPrefix, 'browse/index.html'))).toBe(true);
        expect(existsSync(join(DIST, locale.pathPrefix, 'settings/index.html'))).toBe(true);
        for (const mood of MOODS) expect(existsSync(join(DIST, locale.pathPrefix, `mood/${mood}/index.html`))).toBe(true);
        for (const track of catalog) expect(existsSync(join(DIST, locale.pathPrefix, `track/${track.slug}/index.html`))).toBe(true);
        // Trust pages and 404 are not duplicated under locale prefixes.
        expect(existsSync(join(DIST, locale.pathPrefix, 'credits/index.html'))).toBe(false);
        expect(existsSync(join(DIST, locale.pathPrefix, 'privacy/index.html'))).toBe(false);
        expect(existsSync(join(DIST, locale.pathPrefix, 'takedown/index.html'))).toBe(false);
      }
    }
    expect(existsSync(join(DIST, '404.html'))).toBe(true);
    expect(walk(DIST, ['.html']).filter((file) => /\/en\//.test(file))).toEqual([]);
  });

  it('gives every page the right lang/dir, canonical, og:locale and runtime payload', () => {
    for (const file of walk(DIST, ['.html'])) {
      const rel = file.slice(DIST.length + 1).split('\\').join('/');
      const pathname = `/${rel}`;
      const html = readFileSync(file, 'utf8');
      const code = localeFromPathname(pathname) as LocaleCode;
      const def = getLocale(code);
      expect(html, rel).toContain(`<html lang="${def.bcp47}" dir="${def.dir}"`);
      expect(html, rel).toMatch(new RegExp(`<html[^>]*data-i18n="`));
      const rawAttr = /<html[^>]*data-i18n="([^"]*)"/.exec(html)?.[1] ?? '';
      const decoded = rawAttr
        .replace(/&#34;/g, '"')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&');
      expect(JSON.parse(decoded), rel).toEqual(runtimePayload(code));
      expect(html, rel).toContain(`property="og:locale" content="${def.ogLocale}"`);
      if (pathname !== '/404.html') {
        const canonicalPath = "/" + rel.replace(/index\.html$/, '');
        const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1] ?? '';
        expect(new URL(canonical).pathname, rel).toBe(canonicalPath);
      }
    }
  });

  it('emits reciprocal hreflang alternates on core pages and none on English-only trust/404 pages', () => {
    for (const locale of LOCALES) {
      for (const basePath of ['/', '/browse/', '/settings/', `/mood/${MOODS[0]}/`, `/track/${catalog[0]?.slug}/`]) {
        const path = localizePath(locale.code, basePath);
        const file = `${path === '/' ? '' : path.slice(1)}index.html`;
        const html = read(file);
        const origin = originOf(html);
        const expected = hreflangAlternates(origin, basePath);
        const found = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => ({
          hreflang: m[1],
          href: m[2],
        }));
        expect(found, `${locale.code} ${basePath}`).toEqual(expected);
        expect(found.at(-1)?.hreflang).toBe('x-default');
        expect(found.at(-1)?.href).toBe(`${origin}${basePath}`);
      }
    }
    for (const file of ['credits/index.html', 'privacy/index.html', 'takedown/index.html', '404.html']) {
      const html = read(file);
      expect(html, file).not.toMatch(/<link rel="alternate" hreflang=/);
      // Language switcher targets each locale home and carries the English-only notice.
      expect(html, file).toContain('class="lang-switcher"');
      expect(html, file).toContain(t('en', 'lang.englishOnlyNotice'));
      for (const locale of NON_DEFAULT_LOCALES) {
        const target = localizePath(locale.code, '/');
        expect(html, `${file} -> ${locale.code}`).toContain(`href="${target}"`);
      }
      // On English-only trust pages the English option stays on the current
      // page; the 404 (no page of its own) targets the home page.
      const englishTarget = file === '404.html' ? '/' : `/${file.replace('index.html', '')}`;
      const menu = /<details class="lang-switcher"([\s\S]*?)<\/details>/.exec(html)?.[1] ?? '';
      const englishOption = /<a\b[^>]*hreflang="en"[^>]*>/.exec(menu)?.[0] ?? '';
      expect(englishOption, `${file} English option`).toContain(`href="${englishTarget}"`);
    }
  });

  it('renders a server-side language switcher preserving equivalent paths and marking the current locale', () => {
    const html = read('es/track/' + (catalog[0]?.slug ?? '') + '/index.html');
    const menu = /<details class="lang-switcher">([\s\S]*?)<\/details>/.exec(html)?.[1] ?? '';
    expect(menu).toContain('<summary');
    for (const locale of LOCALES) {
      expect(menu, locale.code).toContain(`hreflang="${locale.hreflang}"`);
      expect(menu, locale.code).toContain(`lang="${locale.bcp47}"`);
      expect(menu, locale.code).toContain(`dir="${locale.dir}"`);
      expect(menu, locale.code).toContain(locale.nativeName);
      const href = localizePath(locale.code, `/track/${catalog[0]?.slug}/`);
      expect(menu, locale.code).toContain(`href="${href}"`);
    }
    expect(menu).toMatch(/lang="es"[^>]*aria-current="true"/);
    expect(menu).not.toContain(t('es', 'lang.englishOnlyNotice'));
  });

  it('localizes representative copy, metadata, ad slots and RTL isolation', () => {
    const zh = read('zh/index.html');
    expect(zh).toContain(`<h1 class="display display-2" id="home-title">${t('zh-Hans', 'home.title')}</h1>`);
    expect(zh).toContain(`<nav class="mobile-tabs" aria-label="${t('zh-Hans', 'tabs.primaryAria')}">`);
    expect(zh).toContain(`<span class="when-paused">${t('zh-Hans', 'home.playSong')}</span>`);
    expect(zh).toContain(`alt="${t('zh-Hans', 'ad.support')}"`);
    expect(zh).not.toContain('<nav class="chips"');
    expect(zh).toContain(`class="sidebar-mood tint-chill" href="/zh/mood/chill/"`);
    expect(zh).toContain(moodLabel('zh-Hans', 'chill'));
    expect(zh).toMatch(/class="search-empty"[\s\S]*?href="\/zh\/browse\/"[\s\S]*?/);

    const esBrowse = read('es/browse/index.html');
    expect(esBrowse).toContain(`<h1 class="display display-2">${t('es', 'browse.title')}</h1>`);
    expect(esBrowse).toContain(t('es', 'browse.lede'));
    expect(esBrowse).toContain(moodLabel('es', 'chill'));
    expect(esBrowse).toContain(`alt="${t('es', 'ad.support')}"`);

    const arTrack = read(`ar/track/${catalog.find((track) => track.slug === 'rain-on-the-coromandel')?.slug}/index.html`);
    expect(arTrack).toContain('<html lang="ar" dir="rtl"');
    expect(arTrack).toContain(`<bdi dir="ltr" lang="en">${catalog.find((track) => track.slug === 'rain-on-the-coromandel')?.title}</bdi>`);
    expect(arTrack).toContain(moodLabel('ar', 'chill'));
    const arTags = localizedListJoin('ar', ['lofi', 'rain', 'swung']);
    expect(arTrack).toContain(t('ar', 'track.hint.tagged', {
      kind: t('ar', 'track.kind.instrumental'),
      language: languageName('ar', 'en'),
      tags: arTags,
    }).replace(arTags, `<bdi dir="ltr" lang="en">${arTags}</bdi>`));
    expect(arTrack).toContain(`alt="${t('ar', 'ad.support')}"`);
    expect(arTrack).toContain(`aria-label="${t('ar', 'theme.toDark')}"`);

    const urHome = read('ur/index.html');
    expect(urHome).toContain('<html lang="ur" dir="rtl"');
    expect(urHome).toContain(`alt="${t('ur', 'ad.support')}"`);
  });

  it('localizes website, mood and track JSON-LD while leaving track titles untranslated', () => {
    const esHome = jsonLd(read('es/index.html'));
    const site = esHome.find((node) => node['@type'] === 'WebSite');
    expect(site?.inLanguage).toBe('es');
    expect(site?.url).toBe(`${originOf(read('es/index.html'))}/es/`);
    expect((site?.potentialAction as Record<string, unknown>).target).toMatchObject({
      urlTemplate: `${originOf(read('es/index.html'))}/es/?q={search_term_string}`,
    });

    const mood = jsonLd(read('es/mood/chill/index.html')).find((node) => node['@type'] === 'BreadcrumbList');
    const moodItems = mood?.itemListElement as Record<string, unknown>[];
    expect(moodItems.map((item) => item.name)).toEqual([t('es', 'breadcrumbs.home'), moodLabel('es', 'chill')]);
    expect(moodItems.map((item) => item.item)).toEqual([
      `${originOf(read('es/mood/chill/index.html'))}/es/`,
      `${originOf(read('es/mood/chill/index.html'))}/es/mood/chill/`,
    ]);

    const trackSlug = 'rain-on-the-coromandel';
    const track = catalog.find((item) => item.slug === trackSlug);
    const arHtml = read(`ar/track/${trackSlug}/index.html`);
    const nodes = jsonLd(arHtml);
    const recording = nodes.find((node) => node['@type'] === 'MusicRecording');
    const breadcrumb = nodes.find((node) => node['@type'] === 'BreadcrumbList');
    expect(recording?.name).toBe(track?.title);
    expect(recording?.url).toBe(`${originOf(arHtml)}/ar/track/${trackSlug}/`);
    const items = breadcrumb?.itemListElement as Record<string, unknown>[];
    expect(items.map((item) => item.name)).toEqual([
      t('ar', 'breadcrumbs.home'),
      moodLabel('ar', track?.mood as never),
      track?.title,
    ]);
  });

  it('includes every localized indexable page in the sitemap exactly once, and trust pages once', () => {
    const paths = sitemapPaths(read('sitemap.xml'));
    expect(new Set(paths).size).toBe(paths.length);
    const built = htmlPaths(walk(DIST, ['.html']).map((file) => file.slice(DIST.length + 1))).filter((path) => path !== '/404.html');
    expect([...paths].sort()).toEqual([...built].sort());
    for (const locale of NON_DEFAULT_LOCALES) {
      const prefix = `/${locale.pathPrefix}/`;
      const localized = paths.filter((path) => path.startsWith(prefix));
      expect(localized, locale.code).toHaveLength(CORE_PER_LOCALE);
      expect(localized).toContain(prefix);
      expect(localized).toContain(`${prefix}browse/`);
      expect(localized).toContain(`${prefix}settings/`);
      for (const mood of MOODS) expect(localized).toContain(`${prefix}mood/${mood}/`);
      for (const track of catalog) expect(localized).toContain(`${prefix}track/${track.slug}/`);
    }
    for (const page of ['credits', 'privacy', 'takedown']) {
      expect(paths.filter((path) => path === `/${page}/`), page).toHaveLength(1);
      for (const locale of NON_DEFAULT_LOCALES) expect(paths).not.toContain(`/${locale.pathPrefix}/${page}/`);
    }
  });

  it('shows the localized English-only legal notice on non-default locales only', () => {
    for (const code of ['es', 'ar', 'zh-Hans'] as const) {
      const prefix = getLocale(code).pathPrefix;
      const html = read(`${prefix}/index.html`);
      expect(html, `${code} footer notice`).toContain(`data-legal-notice>${t(code, 'legal.englishOnlyNotice')}<`);
      const settings = read(`${prefix}/settings/index.html`);
      expect(settings, `${code} settings notice`).toContain(t(code, 'legal.englishOnlyNotice'));
      expect((settings.match(/data-legal-notice/g) ?? []).length, `${code} settings notices`).toBe(2);
    }
    expect(read('index.html')).not.toContain('data-legal-notice');
    expect(read('index.html')).not.toContain(t('en', 'legal.englishOnlyNotice'));
  });

  it('tags untranslated English track titles, tags and durations with lang=en on every non-English locale', () => {
    const slug = 'rain-on-the-coromandel';
    const track = catalog.find((item) => item.slug === slug);
    expect(track).toBeTruthy();
    const title = track?.title ?? '';
    const tags = localizedListJoin('ar', ['lofi', 'rain', 'swung']);
    for (const locale of NON_DEFAULT_LOCALES) {
      const prefix = locale.pathPrefix;
      const trackHtml = read(`${prefix}/track/${slug}/index.html`);
      expect(trackHtml, `${locale.code} track title`).toContain(`<bdi dir="ltr" lang="en">${title}</bdi>`);
      expect(trackHtml, `${locale.code} duration`).toMatch(/<span dir="ltr" lang="en">\d+:\d{2}<\/span>/);
      expect(trackHtml, `${locale.code} breadcrumb`).toContain(`<bdi dir="ltr" lang="en">${title}</bdi>`);
      const hintTags = localizedListJoin(locale.code, track?.tags ?? []);
      if (hintTags) expect(trackHtml, `${locale.code} tags`).toContain(`<bdi dir="ltr" lang="en">${hintTags}</bdi>`);
      const home = read(`${prefix}/index.html`);
      expect(home, `${locale.code} hero title`).toContain(`<bdi dir="ltr" lang="en">`);
      expect(home, `${locale.code} hero duration`).toMatch(/<span dir="ltr" lang="en">\d+:\d{2}<\/span>/);
      expect(read(`es/track/${slug}/index.html`), 'es title').toContain(`<bdi dir="ltr" lang="en">${title}</bdi>`);
    }
    const enTrack = read(`track/${slug}/index.html`);
    expect(enTrack).not.toContain('lang="en">' + title);
    expect(tags.length).toBeGreaterThan(0);
  });

  it('keeps English core copy and routes intact', () => {
    const home = read('index.html');
    expect(home).toContain('<html lang="en" dir="ltr"');
    expect(home).toContain('<h1 class="display display-2" id="home-title">Free music for your mood.</h1>');
    expect(home).toContain('<span class="when-paused">Play this track</span>');
    expect(home).toContain('alt="Buy me a coffee"');
    expect(home).not.toContain('Reserved space for advertising');
    expect(home).not.toContain('/en/');
    const track = read('track/rain-on-the-coromandel/index.html');
    expect(track).toContain('Instrumental, in English. Tagged lofi, rain and swung.');
    expect(track).toContain('href="/mood/chill/"');
    expect(track).not.toContain('/en/');
    const mood = read('mood/chill/index.html');
    expect(mood).toContain(`<span aria-current="page">${moodProse('en', 'chill')}</span>`);
    expect(mood).toContain('<p class="eyebrow">Mood</p>');
    expect(runtimeJson('en')).toBe(JSON.stringify(runtimePayload('en')));
  });
});
