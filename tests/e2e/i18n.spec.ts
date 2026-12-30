// Phase 1 localization (ADR-023): localized static routes, server-side language
// switcher, RTL, runtime payload and localized client behaviour. Representative
// locales: zh-Hans, ar, es and ur, plus the pinned English root.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { LOCALES, NON_DEFAULT_LOCALES, getLocale, localizePath, type LocaleCode } from '../../shared/i18n/locales.ts';
import { languageName, t } from '../../shared/i18n/format.ts';
import { moodLabel, moodProse } from '../../shared/i18n/moods.ts';
import type { Mood } from '../../shared/tracks.ts';
import { BASE_URL, PLAYER_TRACK, catalog } from './support.ts';

const REPRESENTATIVE = ['zh-Hans', 'ar', 'es', 'ur'] as const satisfies readonly LocaleCode[];
const FAILING_IMPACTS = ['serious', 'critical'];

async function jsonLdOn(page: Page): Promise<Record<string, unknown>[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((script) => {
      const parsed: unknown = JSON.parse(script.textContent ?? 'null');
      return (Array.isArray(parsed) ? parsed : [parsed]) as Record<string, unknown>[];
    }),
  );
}

test.describe('localized portal', () => {
  for (const code of REPRESENTATIVE) {
    test(`${code} home renders lang/dir, translated shell copy and runtime payload`, async ({ page }) => {
      const def = getLocale(code);
      const response = await page.goto(localizePath(code, '/'));
      expect(response?.status()).toBe(200);
      const html = page.locator('html');
      await expect(html).toHaveAttribute('lang', def.bcp47);
      await expect(html).toHaveAttribute('dir', def.dir);
      const payload = await html.evaluate((element) => JSON.parse((element as HTMLElement).dataset.i18n ?? '{}'));
      expect(payload.locale).toBe(code);
      expect(payload.pathPrefix).toBe(def.pathPrefix);
      expect(payload.messages['common.play']).toBe(t(code, 'common.play'));

      await expect(page.locator('#home-title')).toHaveText(t(code, 'home.title'));
      await expect(page.locator('.home-hero .page-head .eyebrow')).toHaveText(t(code, 'home.eyebrow'));
      await expect(page.locator('header a.brand')).toHaveAttribute('href', localizePath(code, '/'));
      await expect(page.locator('nav.mobile-tabs')).toHaveAttribute('aria-label', t(code, 'tabs.primaryAria'));
      await expect(page.locator('a.tab-item[href="' + localizePath(code, '/browse/') + '"]')).toContainText(t(code, 'tabs.browse'));
      await expect(page.locator('.hero-play-btn .when-paused')).toHaveText(t(code, 'home.playSong'));
      await expect(page.locator('a.rail-all').first()).toContainText(
        t(code, 'rail.all', { mood: moodLabel(code, 'chill') }),
      );
      await expect(page.locator('main nav.chips')).toHaveCount(0);
      const moodLink = page.locator(`nav.mood-sidebar a.sidebar-mood[href="${localizePath(code, '/mood/chill/')}"]`);
      await expect(moodLink).toContainText(moodLabel(code, 'chill'));
      await expect(moodLink.locator('.sidebar-count')).toContainText(/\d+/);
      await expect(moodLink).toHaveClass(/\btint-chill\b/);

      const dark = (await html.getAttribute('data-theme')) === 'dark';
      await expect(page.locator('header [data-theme-toggle]')).toHaveAttribute(
        'aria-label',
        t(code, dark ? 'theme.toLight' : 'theme.toDark'),
      );
      await expect(page.locator(`.lang-option[lang="${def.bcp47}"]`)).toHaveAttribute('aria-current', 'true');
    });
  }

  test('language switcher preserves the equivalent path and trust pages stay English-only', async ({ page }) => {
    await page.goto(localizePath('es', `/track/${PLAYER_TRACK}/`));
    await page.locator('.lang-summary').click();
    const menu = page.locator('.lang-menu');
    await expect(menu).toBeVisible();
    for (const locale of LOCALES) {
      const option = menu.locator(`a.lang-option[lang="${locale.bcp47}"]`);
      await expect(option).toHaveAttribute('href', localizePath(locale.code, `/track/${PLAYER_TRACK}/`));
      await expect(option).toHaveAttribute('hreflang', locale.hreflang);
      await expect(option).toHaveAttribute('dir', locale.dir);
      await expect(option).toContainText(locale.nativeName);
    }
    await expect(menu.locator('a.lang-option[lang="es"]')).toHaveAttribute('aria-current', 'true');

    const alternates = await page
      .locator('link[rel="alternate"][hreflang]')
      .evaluateAll((links) => links.map((link) => [link.getAttribute('hreflang'), link.getAttribute('href')]));
    expect(alternates).toHaveLength(LOCALES.length + 1);
    expect(alternates.map(([hreflang]) => hreflang)).toContain('x-default');
    expect(alternates.find(([hreflang]) => hreflang === 'es')?.[1]).toBe(
      `${BASE_URL}/es/track/${PLAYER_TRACK}/`,
    );
    expect(alternates.find(([hreflang]) => hreflang === 'x-default')?.[1]).toBe(
      `${BASE_URL}/track/${PLAYER_TRACK}/`,
    );

    await page.goto('/credits/');
    await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${BASE_URL}/credits/`);
    await page.locator('.lang-summary').click();
    await expect(page.locator('.lang-menu a.lang-option[lang="en"]')).toHaveAttribute('href', '/credits/');
    for (const locale of NON_DEFAULT_LOCALES) {
      await expect(page.locator(`.lang-menu a.lang-option[lang="${locale.bcp47}"]`)).toHaveAttribute(
        'href',
        localizePath(locale.code, '/'),
      );
    }
    await expect(page.locator('.lang-note')).toHaveText(t('en', 'lang.englishOnlyNotice'));

    await page.goto('/no-such-page/');
    await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
    await expect(page.locator('.lang-menu a.lang-option[lang="en"]')).toHaveAttribute('href', '/');
    await expect(page.locator('.lang-menu a.lang-option[lang="ar"]')).toHaveAttribute('href', '/ar/');
    await expect(page.locator('.lang-note')).toHaveText(t('en', 'lang.englishOnlyNotice'));
  });

  test('language switcher preserves query and hash on equivalent core pages', async ({ page }) => {
    await page.goto(localizePath('es', '/') + '?q=rain#results');
    await page.locator('.lang-summary').click();
    await expect(page.locator('.lang-menu a.lang-option[lang="en"]')).toHaveAttribute('href', '/?q=rain#results');
    await expect(page.locator('.lang-menu a.lang-option[lang="fr"]')).toHaveAttribute('href', '/fr/?q=rain#results');
    await expect(page.locator('.lang-menu a.lang-option[lang="es"]')).toHaveAttribute('href', '/es/?q=rain#results');

    await page.goto(localizePath('es', '/browse/') + '?focus=search#top');
    await page.locator('.lang-summary').click();
    await expect(page.locator('.lang-menu a.lang-option[lang="en"]')).toHaveAttribute(
      'href',
      '/browse/?focus=search#top',
    );
    await page.locator('.lang-menu a.lang-option[lang="en"]').click();
    await expect(page).toHaveURL(`${BASE_URL}/browse/?focus=search#top`);
  });

  test('language switcher closes on Escape (restoring focus) and outside pointerdown, and passes axe open', async ({ page }) => {
    await page.goto('/es/');
    const details = page.locator('details.lang-switcher');
    const summary = page.locator('.lang-summary');
    await summary.click();
    await expect(details).toHaveAttribute('open', '');
    let results = await new AxeBuilder({ page }).analyze();
    let bad = results.violations.filter((violation) => FAILING_IMPACTS.includes(violation.impact ?? ''));
    expect(bad, `open language menu axe: ${bad.map((v) => v.id).join(', ')}`).toHaveLength(0);

    await page.keyboard.press('Escape');
    await expect(details).not.toHaveAttribute('open', '');
    await expect(summary).toBeFocused();

    await summary.click();
    await expect(details).toHaveAttribute('open', '');
    await page.locator('main').click({ position: { x: 5, y: 5 } });
    await expect(details).not.toHaveAttribute('open', '');
    // 44px option targets when open.
    await summary.click();
    for (const option of await page.locator('.lang-menu a.lang-option').all()) {
      const box = await option.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
  });

  test('localized home, browse, settings, mood and track routes answer 200 with self canonical', async ({ page }) => {
    for (const code of REPRESENTATIVE) {
      const paths = ['/', '/browse/', '/settings/', '/mood/chill/', `/track/${PLAYER_TRACK}/`];
      for (const basePath of paths) {
        const localized = localizePath(code, basePath);
        const response = await page.goto(localized);
        expect(response?.status(), localized).toBe(200);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${BASE_URL}${localized}`);
        await expect(page.locator('html')).toHaveAttribute('lang', getLocale(code).bcp47);
        expect(await page.locator('link[rel="alternate"][hreflang]').count()).toBe(LOCALES.length + 1);
      }
    }
  });

  test('English root stays unchanged', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    const html = page.locator('html');
    await expect(html).toHaveAttribute('lang', 'en');
    await expect(html).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('#home-title')).toHaveText('Free music for your mood.');
    await expect(page.locator('.home-hero .page-head .eyebrow')).toHaveText('Mood first');
    await expect(page.locator('.hero-play-btn')).toContainText('Play this track');
    await expect(page.locator('nav.mobile-tabs')).toHaveAttribute('aria-label', 'Primary');
    await expect(page.locator('main nav.chips')).toHaveCount(0);
    await expect(page.locator('nav.mobile-tabs a')).toHaveCount(4);
    const hrefs = await page
      .locator('nav.mobile-tabs a')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    expect(hrefs).toEqual(['/', '/browse/', '/?focus=search', '/settings/']);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${BASE_URL}/`);
    expect(await page.locator('link[rel="alternate"][hreflang]').count()).toBe(LOCALES.length + 1);
    await expect(page.locator('a[href^="/en/"]')).toHaveCount(0);
  });

  test('search runtime copy and result links are localized', async ({ page }) => {
    const code = 'es';
    await page.goto(localizePath(code, '/'));
    const input = page.locator('[data-search-input]');
    await expect(page.locator('[data-search-hint]')).toHaveText(t(code, 'search.hint.idle'));

    await input.fill('zzzqqqx');
    await expect(page.locator('[data-search-status]')).toHaveText(t(code, 'search.empty'));
    await expect(page.locator('[data-search-empty] .empty')).toHaveText(t(code, 'home.searchEmpty'));
    await expect(page.locator('[data-search-hint]')).toHaveText(t(code, 'search.hint.active'));
    await expect(page.locator('[data-search-empty] nav.chips')).toHaveCount(0);
    const escape = page.locator('[data-search-empty] a');
    await expect(escape).toHaveCount(1);
    await expect(escape).toHaveAttribute('href', `/${getLocale(code).pathPrefix}/browse/`);
    await expect(escape).toHaveText(t(code, 'nav.browse'));

    await input.fill('rain');
    const first = page.locator('[data-search-results] a.search-result').first();
    await expect(first).toBeVisible();
    expect(await first.getAttribute('href')).toMatch(new RegExp(`^/${getLocale(code).pathPrefix}/track/`));
  });

  test('player labels and error copy come from the runtime payload', async ({ page }) => {
    const code = 'es';
    await page.route('**/audio/*.mp3', (route) => route.abort());
    await page.goto(localizePath(code, `/track/${PLAYER_TRACK}/`));
    await expect(page.locator('.transport [data-player-prev]')).toHaveAttribute('aria-label', t(code, 'track.previous'));
    await expect(page.locator('.transport [data-player-next]')).toHaveAttribute('aria-label', t(code, 'track.next'));
    await expect(page.locator('.transport [data-player-fullscreen]')).toHaveAttribute('aria-label', t(code, 'track.fullscreen'));
    await expect(page.locator('.transport [data-play] .when-paused')).toHaveText(t(code, 'common.play'));

    await page.locator('.transport [data-play]').click();
    await expect(page.locator('[data-player-status]')).toHaveText(t(code, 'track.error'));
    await expect(page.locator('[data-mini] [data-player-next]')).toHaveAttribute('aria-label', t(code, 'track.next'));
  });

  test('localized JSON-LD carries the locale, URLs and translated breadcrumb labels', async ({ page }) => {
    await page.goto('/es/');
    const site = (await jsonLdOn(page)).find((node) => node['@type'] === 'WebSite');
    expect(site?.inLanguage).toBe('es');
    expect(site?.url).toBe(`${BASE_URL}/es/`);
    expect((site?.potentialAction as Record<string, unknown>).target).toMatchObject({
      urlTemplate: `${BASE_URL}/es/?q={search_term_string}`,
    });

    await page.goto('/es/mood/chill/');
    const mood = (await jsonLdOn(page)).find((node) => node['@type'] === 'BreadcrumbList');
    const moodItems = mood?.itemListElement as Record<string, unknown>[];
    expect(moodItems.map((item) => item.name)).toEqual([t('es', 'breadcrumbs.home'), moodLabel('es', 'chill')]);
    expect(moodItems.map((item) => item.item)).toEqual([`${BASE_URL}/es/`, `${BASE_URL}/es/mood/chill/`]);

    await page.goto(`/ar/track/${PLAYER_TRACK}/`);
    const nodes = await jsonLdOn(page);
    const track = catalog().find((item) => item.slug === PLAYER_TRACK);
    const recording = nodes.find((node) => node['@type'] === 'MusicRecording');
    expect(recording?.name).toBe(track?.title);
    expect(recording?.url).toBe(`${BASE_URL}/ar/track/${PLAYER_TRACK}/`);
    const breadcrumb = nodes.find((node) => node['@type'] === 'BreadcrumbList');
    const items = breadcrumb?.itemListElement as Record<string, unknown>[];
    expect(items.map((item) => item.name)).toEqual([
      t('ar', 'breadcrumbs.home'),
      moodProse('ar', track?.mood as never),
      track?.title,
    ]);
    await expect(page.locator('bdi[dir="ltr"]').filter({ hasText: track?.title ?? '' }).first()).toBeVisible();
    await expect(page.locator('body')).toContainText(languageName('ar', 'en'));
  });

  test('RTL pages do not overflow at the phone viewports', async ({ page }) => {
    const pages = ['/ar/', '/ar/browse/', '/ar/mood/chill/', `/ar/track/${PLAYER_TRACK}/`, '/ur/'];
    for (const path of pages) {
      await page.goto(path);
      const metrics = await page.evaluate(() => {
        const header = document.querySelector('.header-bar')?.getBoundingClientRect();
        const tabs = document.querySelector('.mobile-tabs')?.getBoundingClientRect();
        return {
          innerWidth: window.innerWidth,
          docWidth: document.documentElement.scrollWidth,
          bodyWidth: document.body.scrollWidth,
          direction: getComputedStyle(document.documentElement).direction,
          headerLeft: header?.left ?? 0,
          headerRight: header?.right ?? 0,
          tabsLeft: tabs?.left ?? 0,
          tabsRight: tabs?.right ?? 0,
        };
      });
      expect(metrics.direction, path).toBe('rtl');
      expect(metrics.docWidth, `${path} document overflow`).toBeLessThanOrEqual(metrics.innerWidth + 1);
      expect(metrics.bodyWidth, `${path} body overflow`).toBeLessThanOrEqual(metrics.innerWidth + 1);
      expect(metrics.headerLeft, `${path} header left`).toBeGreaterThanOrEqual(-1);
      expect(metrics.headerRight, `${path} header right`).toBeLessThanOrEqual(metrics.innerWidth + 1);
      expect(metrics.tabsLeft, `${path} tabs left`).toBeGreaterThanOrEqual(-1);
      expect(metrics.tabsRight, `${path} tabs right`).toBeLessThanOrEqual(metrics.innerWidth + 1);
    }
  });

  test('desktop localized sidebar uses tinted mood pills, natural-case labels and accessible active state', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    await page.goto('/');
    const enChill = page.locator('nav.mood-sidebar a.sidebar-mood[href="/mood/chill/"]');
    await expect(enChill).toBeVisible();
    await expect(enChill).toContainText('CHILL');
    await expect(enChill).toHaveClass(/tint-chill/);
    expect(await enChill.evaluate((element) => getComputedStyle(element).textTransform)).toBe('uppercase');
    await expect(page.locator('main nav.chips')).toHaveCount(0);

    await page.goto('/es/');
    const esChill = page.locator('nav.mood-sidebar a.sidebar-mood[href="/es/mood/chill/"]');
    await expect(esChill).toBeVisible();
    await expect(esChill).toContainText(moodLabel('es', 'chill'));
    await expect(esChill).toHaveClass(/tint-chill/);
    expect(await esChill.evaluate((element) => getComputedStyle(element).textTransform)).toBe('none');
    const box = await esChill.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);

    await page.goto('/ar/mood/chill/');
    const active = page.locator('nav.mood-sidebar a.sidebar-mood[href="/ar/mood/chill/"]');
    await expect(active).toHaveAttribute('aria-current', 'page');
    await expect(active).toHaveClass(/tint-chill/);
    expect(await active.evaluate((element) => getComputedStyle(element).backgroundColor)).not.toBe(
      'rgba(0, 0, 0, 0)',
    );

    for (const theme of ['light', 'dark'] as const) {
      const html = page.locator('html');
      if ((await html.getAttribute('data-theme')) !== theme) {
        await page.locator('header [data-theme-toggle]').click();
        await expect(html).toHaveAttribute('data-theme', theme);
      }
      const results = await new AxeBuilder({ page }).analyze();
      const bad = results.violations.filter((violation) => FAILING_IMPACTS.includes(violation.impact ?? ''));
      expect(
        bad,
        `/ar/mood/chill/ desktop ${theme} sidebar axe: ${bad.map((v) => v.id).join(', ')}`,
      ).toHaveLength(0);
    }
    await context.close();
  });

  test('localized pages show the English-only legal notice near footer and Settings More links', async ({ page }) => {
    for (const code of ['es', 'ar'] as const) {
      await page.goto(localizePath(code, '/'));
      const notice = page.locator('footer [data-legal-notice]');
      await expect(notice).toBeVisible();
      await expect(notice).toHaveText(t(code, 'legal.englishOnlyNotice'));
      await page.goto(localizePath(code, '/settings/'));
      await expect(page.locator('.prose [data-legal-notice]')).toHaveText(t(code, 'legal.englishOnlyNotice'));
    }
    await page.goto('/');
    await expect(page.locator('[data-legal-notice]')).toHaveCount(0);
  });

  test('localized mood search finds tracks by the localized mood label', async ({ page }) => {
    const samples: Array<[LocaleCode, string, Mood]> = [
      ['es', 'relajante', 'chill'],
      ['es', 'concentración', 'focus'],
      ['hi', 'आराम', 'chill'],
      ['bn', 'মনোযোগ', 'focus'],
      ['zh-Hans', '专注', 'focus'],
      ['ar', 'استرخاء', 'chill'],
      ['ur', 'سکون', 'chill'],
    ];
    for (const [code, query, mood] of samples) {
      await page.goto(localizePath(code, '/'));
      await page.locator('[data-search-input]').fill(query);
      const rows = page.locator('[data-search-results] a.search-result');
      await expect(rows.first(), `${code} ${query}`).toBeVisible();
      expect(await rows.count(), `${code} ${query}`).toBeGreaterThan(0);
      await expect(rows.first(), `${code} ${query}`).toContainText(moodLabel(code, mood));
    }
  });

  test('RTL timeline stays LTR with elapsed before total, and directional glyphs mirror', async ({ page }) => {
    await page.goto(localizePath('ar', `/track/${PLAYER_TRACK}/`));
    const metrics = await page.evaluate(() => {
      const dirOf = (selector: string) => {
        const element = document.querySelector(selector);
        return element ? getComputedStyle(element).direction : '';
      };
      const current = document.querySelector('[data-scrub-current]')?.getBoundingClientRect();
      const total = document.querySelector('[data-scrub-total]')?.getBoundingClientRect();
      const transformOf = (selector: string) => {
        const element = document.querySelector(selector);
        return element ? getComputedStyle(element).transform : '';
      };
      return {
        row: dirOf('.scrubber-row'),
        scrubber: dirOf('.scrubber'),
        miniProgress: dirOf('.mini-progress'),
        currentLeft: current?.left ?? 0,
        totalLeft: total?.left ?? 0,
        prevTransform: transformOf('.transport [data-player-prev] svg'),
        nextTransform: transformOf('.transport [data-player-next] svg'),
      };
    });
    expect(metrics.row).toBe('ltr');
    expect(metrics.scrubber).toBe('ltr');
    expect(metrics.miniProgress).toBe('ltr');
    expect(metrics.currentLeft).toBeLessThan(metrics.totalLeft);
    for (const transform of [metrics.prevTransform, metrics.nextTransform]) {
      expect(transform, transform).toMatch(/^matrix\(-1, 0, 0, 1/);
    }

    // The mini-player stays hidden on its own track page; a soft navigation home
    // shows it, and its Next glyph flips too.
    await page.locator('.transport [data-play]').click();
    await page.locator('header a.brand').click();
    await expect(page).toHaveURL(`${BASE_URL}/ar/`);
    await expect(page.locator('[data-mini]')).toBeVisible();
    const miniNextTransform = await page
      .locator('[data-mini] [data-player-next] svg')
      .evaluate((element) => getComputedStyle(element).transform);
    expect(miniNextTransform).toMatch(/^matrix\(-1, 0, 0, 1/);
    const arrowTransform = await page.locator('.rail-all .rail-arrow').first().evaluate((element) => getComputedStyle(element).transform);
    expect(arrowTransform).toMatch(/^matrix\(-1, 0, 0, 1/);
  });

  test('non-English headings reset tracking and give non-Latin scripts enough line-height', async ({ page }) => {
    const samples: Array<[LocaleCode, number]> = [
      ['ar', 1.4],
      ['ur', 1.65],
      ['zh-Hans', 1.25],
      ['hi', 1.45],
      ['bn', 1.45],
    ];
    for (const [code, minRatio] of samples) {
      await page.goto(localizePath(code, '/'));
      const styles = await page.evaluate(() => {
        const read = (selector: string) => {
          const element = document.querySelector(selector);
          if (!element) return null;
          const style = getComputedStyle(element);
          return {
            letterSpacing: style.letterSpacing,
            lineHeight: parseFloat(style.lineHeight),
            fontSize: parseFloat(style.fontSize),
          };
        };
        return { display: read('h1.display'), section: read('.section-title') };
      });
      for (const [name, style] of Object.entries(styles)) {
        expect(style, `${code} ${name}`).not.toBeNull();
        if (!style) continue;
        expect(Math.abs(parseFloat(style.letterSpacing) || 0), `${code} ${name} tracking`).toBeLessThanOrEqual(0.01);
        expect(style.lineHeight / style.fontSize, `${code} ${name} line-height`).toBeGreaterThan(minRatio);
      }
    }
  });

  test('non-English locales tag English titles, tags and durations with lang=en', async ({ page }) => {
    for (const code of ['ar', 'es', 'zh-Hans', 'hi', 'bn'] as const) {
      await page.goto(localizePath(code, `/track/${PLAYER_TRACK}/`));
      const title = await page.locator('h1.track-title').textContent();
      const titleBdi = page.locator('h1.track-title bdi');
      await expect(titleBdi).toHaveAttribute('dir', 'ltr');
      await expect(titleBdi).toHaveAttribute('lang', 'en');
      await expect(titleBdi).toHaveText((title ?? '').trim());
      await expect(page.locator('.track-meta .chip span[lang="en"][dir="ltr"]')).toHaveCount(1);
      await expect(page.locator('nav.breadcrumbs [aria-current="page"] bdi[lang="en"][dir="ltr"]')).toHaveCount(1);
      await expect(page.locator('.hint bdi[lang="en"][dir="ltr"]')).toHaveCount(1);
      if (code === 'es') {
        await page.goto('/es/');
        const heroBdi = page.locator('.hero-title bdi');
        await expect(heroBdi).toHaveAttribute('lang', 'en');
        await page.locator('[data-search-input]').fill('rain');
        const resultTitle = page.locator('.search-result-title').first();
        await expect(resultTitle).toHaveAttribute('lang', 'en');
        await expect(resultTitle).toHaveAttribute('dir', 'ltr');
      }
    }
  });

  test('es/pt/fr/ru home pages and header fit at 360 and 390 including hero CTA bounds', async ({ page }) => {
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: width === 360 ? 640 : 844 });
      for (const code of ['es', 'pt', 'fr', 'ru'] as const) {
        await page.goto(localizePath(code, '/'));
        const metrics = await page.evaluate(() => {
          const rect = (selector: string) => {
            const element = document.querySelector(selector);
            const box = element?.getBoundingClientRect();
            return box
              ? { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height }
              : null;
          };
          const header = rect('.header-bar');
          const brand = rect('.brand');
          const actions = rect('.header-actions');
          const summary = rect('.lang-summary');
          const icon = rect('header .icon-btn');
          const hero = rect('.hero-play');
          const cta = rect('.hero-play-btn');
          return {
            innerWidth: window.innerWidth,
            docWidth: document.documentElement.scrollWidth,
            bodyWidth: document.body.scrollWidth,
            header, brand, actions, summary, icon, hero, cta,
          };
        });
        expect(metrics.docWidth, `${code} ${width} doc overflow`).toBeLessThanOrEqual(metrics.innerWidth + 1);
        expect(metrics.bodyWidth, `${code} ${width} body overflow`).toBeLessThanOrEqual(metrics.innerWidth + 1);
        expect(metrics.header, `${code} ${width} header`).not.toBeNull();
        expect(metrics.brand, `${code} ${width} brand`).not.toBeNull();
        expect(metrics.actions, `${code} ${width} actions`).not.toBeNull();
        expect(metrics.icon, `${code} ${width} icon`).not.toBeNull();
        expect(metrics.summary, `${code} ${width} summary`).not.toBeNull();
        expect(metrics.header?.left ?? -1, `${code} ${width} header left`).toBeGreaterThanOrEqual(-1);
        expect(metrics.header?.right ?? 9999, `${code} ${width} header right`).toBeLessThanOrEqual(metrics.innerWidth + 1);
        expect(metrics.brand?.left ?? -1, `${code} ${width} brand inside header`).toBeGreaterThanOrEqual((metrics.header?.left ?? 0) - 1);
        expect(metrics.brand?.right ?? 9999, `${code} ${width} brand inside header`).toBeLessThanOrEqual((metrics.header?.right ?? 0) + 1);
        expect(metrics.actions?.left ?? -1, `${code} ${width} actions inside header`).toBeGreaterThanOrEqual((metrics.header?.left ?? 0) - 1);
        expect(metrics.actions?.right ?? 9999, `${code} ${width} actions inside header`).toBeLessThanOrEqual((metrics.header?.right ?? 0) + 1);
        expect(metrics.brand?.right ?? 9999, `${code} ${width} brand/actions do not overlap`).toBeLessThanOrEqual((metrics.actions?.left ?? 9999) + 1);
        expect(metrics.summary?.right ?? 9999, `${code} ${width} summary inside header`).toBeLessThanOrEqual((metrics.header?.right ?? 0) + 1);
        expect(metrics.summary?.height ?? 0, `${code} ${width} lang target`).toBeGreaterThanOrEqual(44);
        expect(metrics.icon?.width ?? 0, `${code} ${width} icon width`).toBeGreaterThanOrEqual(44);
        expect(metrics.icon?.height ?? 0, `${code} ${width} icon height`).toBeGreaterThanOrEqual(44);
        expect(metrics.hero, `${code} ${width} hero`).not.toBeNull();
        expect(metrics.cta, `${code} ${width} cta`).not.toBeNull();
        expect(metrics.hero?.right ?? 9999, `${code} ${width} hero inside viewport`).toBeLessThanOrEqual(metrics.innerWidth + 1);
        expect(metrics.cta?.left ?? -1, `${code} ${width} cta inside hero`).toBeGreaterThanOrEqual((metrics.hero?.left ?? 0) - 1);
        expect(metrics.cta?.right ?? 9999, `${code} ${width} cta inside hero`).toBeLessThanOrEqual((metrics.hero?.right ?? 0) + 1);
      }
    }
  });

  test('dark sidebar counts clear 4.5:1 contrast on all dark mood tints', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    await page.goto('/');
    await page.locator('header [data-theme-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const ratios = await page.evaluate(() => {
      const parse = (value: string): [number, number, number] => {
        const match = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(value);
        return [Number(match?.[1] ?? 0), Number(match?.[2] ?? 0), Number(match?.[3] ?? 0)];
      };
      const lum = ([r, g, b]: [number, number, number]) => {
        const channel = (v: number) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
      };
      const contrast = (a: string, b: string) => {
        const l1 = lum(parse(a));
        const l2 = lum(parse(b));
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      };
      return [...document.querySelectorAll<HTMLElement>('nav.mood-sidebar a.sidebar-mood')].map((link) => {
        const count = link.querySelector<HTMLElement>('.sidebar-count');
        return {
          mood: link.getAttribute('href') ?? '',
          ratio: contrast(getComputedStyle(count ?? link).color, getComputedStyle(link).backgroundColor),
        };
      });
    });
    expect(ratios.length).toBeGreaterThan(0);
    for (const entry of ratios) expect(entry.ratio, `${entry.mood} count contrast`).toBeGreaterThanOrEqual(4.5);
    await context.close();
  });

  test('representative localized pages have no serious or critical axe violations', async ({ page }) => {
    for (const path of ['/zh/', '/ar/', '/es/browse/', `/ur/track/${PLAYER_TRACK}/`]) {
      await page.goto(path);
      await expect(page.locator('h1').first()).toBeVisible();
      const results = await new AxeBuilder({ page }).analyze();
      const bad = results.violations.filter((violation) => FAILING_IMPACTS.includes(violation.impact ?? ''));
      const summary = bad
        .map((violation) => `${violation.id} (${violation.impact}): ${violation.help} → ${violation.nodes[0]?.target.join(' ')}`)
        .join('\n');
      expect(bad, `${path} has ${bad.length} serious/critical violation(s):\n${summary}`).toHaveLength(0);
    }
  });
});
