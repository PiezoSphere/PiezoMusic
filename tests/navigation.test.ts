import { beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { MOODS } from '../shared/tracks.ts';
import { requireBuiltTree } from './global-setup';

const DIST = 'portal/dist';
const read = (path: string): string => readFileSync(join(DIST, path), 'utf8');

const catalog = readdirSync('content/tracks')
  .filter((name) => name.endsWith('.json'))
  .map((name) => JSON.parse(readFileSync(join('content/tracks', name), 'utf8')) as { slug: string; title: string; mood: string });

describe('navigation and new pages', () => {
  beforeAll(() => requireBuiltTree('tests/navigation.test.ts'));

  it('renders the mood breadcrumb trail Home > Mood with the last item current', () => {
    const html = read('mood/chill/index.html');
    const nav = html.match(/<nav class="breadcrumbs" aria-label="Breadcrumb">([\s\S]*?)<\/nav>/)?.[1] ?? '';
    expect(nav).toContain('<ol>');
    expect(nav).toContain('href="/"');
    expect(nav).toContain('>Home</a>');
    expect(nav).toMatch(/<span aria-current="page">Chill<\/span>/);
    expect((nav.match(/aria-hidden="true"/g) ?? []).length).toBe(1);
  });

  it('renders the track breadcrumb trail Home > Mood > Track in JSON-LD order', () => {
    const track = catalog.find((entry) => entry.slug === 'rain-on-the-coromandel');
    expect(track).toBeTruthy();
    const html = read(`track/${track?.slug}/index.html`);
    const nav = html.match(/<nav class="breadcrumbs" aria-label="Breadcrumb">([\s\S]*?)<\/nav>/)?.[1] ?? '';
    const links = [...nav.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map((m) => [m[1], m[2]]);
    expect(links[0]).toEqual(['/', 'Home']);
    expect(links[1]?.[0]).toBe(`/mood/${track?.mood}/`);
    expect(nav).toMatch(new RegExp(`<span aria-current="page">${track?.title}</span>`));
    // The last crumb is not a link.
    expect(nav).not.toContain(`<a href="/track/${track?.slug}/"`);
    expect((nav.match(/class="crumb-sep" aria-hidden="true"/g) ?? []).length).toBe(2);
  });

  it('/browse/ lists all eight moods with labels, counts and links', () => {
    expect(existsSync(join(DIST, 'browse/index.html'))).toBe(true);
    const html = read('browse/index.html');
    for (const mood of MOODS) {
      expect(html).toContain(`href="/mood/${mood}/"`);
      const count = catalog.filter((track) => track.mood === mood).length;
      expect(html).toMatch(new RegExp(`${count} ${count === 1 ? 'track' : 'tracks'}`));
    }
    expect((html.match(/data-ad-slot/g) ?? []).length).toBe(1);
  });

  it('/settings/ has a synced theme toggle, trust links and the local-only sentence', () => {
    expect(existsSync(join(DIST, 'settings/index.html'))).toBe(true);
    const html = read('settings/index.html');
    expect((html.match(/data-theme-toggle/g) ?? []).length).toBe(2);
    expect((html.match(/data-theme-glyph/g) ?? []).length).toBe(2);
    // Settings button's accessible name contains its visible label; the header
    // icon keeps the dynamic action name (synced by theme.ts).
    expect(html).toMatch(/data-theme-toggle="settings"[^>]*aria-label="Switch theme"/);
    for (const href of ['/privacy/', '/credits/', '/takedown/']) expect(html).toContain(`href="${href}"`);
    expect(html).toContain('stored locally on this device only');
    expect((html.match(/data-ad-slot/g) ?? []).length).toBe(1);
  });

  it('ships the desktop sidebar and mobile primary tab bar on every page shell', () => {
    const home = read('index.html');
    // Horizontal mood chips were moved into the styled left navigation.
    expect(home).not.toContain('<nav class="chips"');
    const sidebar = home.match(/<nav class="mood-sidebar" aria-label="Browse moods">([\s\S]*?)<\/nav>/)?.[1] ?? '';
    expect(sidebar).toContain('All music');
    expect(sidebar).toContain(String(catalog.length));
    const populated = new Set(catalog.map((track) => track.mood));
    for (const mood of MOODS) {
      if (populated.has(mood)) {
        expect(sidebar).toContain(`href="/mood/${mood}/"`);
        expect(sidebar).toMatch(new RegExp(`class="sidebar-mood tint-${mood}"`));
      } else {
        expect(sidebar).not.toContain(`href="/mood/${mood}/"`);
      }
    }
    // Desktop also links the new pages in a separate labelled sidebar nav.
    const siteLinks = home.match(/<nav class="sidebar-links" aria-label="Site links">([\s\S]*?)<\/nav>/)?.[1] ?? '';
    expect(siteLinks).toContain('href="/browse/"');
    expect(siteLinks).toContain('href="/settings/"');

    const tabs = home.match(/<nav class="mobile-tabs" aria-label="Primary">([\s\S]*?)<\/nav>/)?.[1] ?? '';
    const hrefs = [...tabs.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs).toEqual(['/', '/browse/', '/?focus=search', '/settings/']);
    expect((tabs.match(/<a\b/g) ?? []).length).toBe(4);

    // The no-results box on home offers one way out to /browse/, not mood chips.
    const empty = home.match(/<div class="search-empty" data-search-empty hidden>([\s\S]*?)<\/div>/)?.[1] ?? '';
    expect(empty).not.toContain('<nav');
    expect([...empty.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map((m) => m[1])).toEqual(['/browse/']);
  });

  it('marks the current page in the sidebar and tab bar per route', () => {
    const mood = read('mood/chill/index.html');
    const moodSidebar = mood.match(/<nav class="mood-sidebar" aria-label="Browse moods">([\s\S]*?)<\/nav>/)?.[1] ?? '';
    expect(moodSidebar).toMatch(/<a class="sidebar-mood tint-chill" href="\/mood\/chill\/" aria-current="page">/);
    expect(mood).toMatch(/<a class="tab-item" href="\/browse\/" aria-current="page">/);

    const browse = read('browse/index.html');
    expect(browse).toMatch(/<a class="tab-item" href="\/browse\/" aria-current="page">/);

    const settings = read('settings/index.html');
    expect(settings).toMatch(/<a class="tab-item" href="\/settings\/" aria-current="page">/);

    const home = read('index.html');
    expect(home).toMatch(/<a class="tab-item" href="\/" aria-current="page">/);
    expect(home).toMatch(/<a class="sidebar-all" href="\/" aria-current="page">/);
  });
});
