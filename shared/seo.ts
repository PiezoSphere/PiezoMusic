// SEO output as pure functions: JSON-LD, the sitemap and robots.txt are all
// strings built from the catalog, so they can be unit-tested without a build and
// the routes (portal/src/pages/*.ts) stay three lines long.
//
// Two rules that are not negotiable here:
//  - a JSON-LD block is a *data block*, not a script. It is allowed to be inline
//    under `script-src 'self'` (browsers never execute it and CSP does not apply),
//    and it must therefore be exactly JSON — tools/budgets.mjs re-parses every one
//    of them in the built tree.
//  - every absolute URL is built from one origin (`PUBLIC_SITE_ORIGIN` through
//    Astro's `site`), never hard-coded, so a check build emits loopback URLs and
//    the deploy build emits the real domain from the same code.
import type { Mood } from './tracks.ts';
import { MOODS } from './tracks.ts';
import { DEFAULT_LOCALE, NON_DEFAULT_LOCALES, getLocale, localizePath, type LocaleCode } from './i18n/locales.ts';

export const SITE_NAME = 'PiezoSphere Music';

/** The Open Graph card size, in `og:image:width`/`height` and in the renderer
 *  (shared/og-image.ts). Kept here so a page can advertise the size without
 *  importing the renderer, which pulls in node:zlib. */
export const OG_CARD_WIDTH = 1200;
export const OG_CARD_HEIGHT = 630;
/** ADR-017: the launch language is English, so every page declares it. A track
 *  page declares the *track's* language instead; this is the fallback. */
export const SITE_LANGUAGE = 'en';

/** What the site is, in one organisation-level sentence. `/credits` describes
 *  the publisher, so it uses this rather than that page's meta description: a
 *  page summary ("third-party notices for…") is not an organisation's
 *  description, and JSON-LD on the trust page is the Organization node. */
export const SITE_DESCRIPTION =
  'PiezoSphere Music is a free, no-login music site: AI-composed instrumental tracks to put on by mood, with no autoplay and no third-party player before the first tap.';

/** Joins an origin and a root-relative path without doubling the slash. */
export function absoluteUrl(origin: string, path: string): string {
  const base = origin.replace(/\/+$/, '');
  const suffix = path.startsWith('/') ? path : `/${path}`;
  return `${base}${suffix}`;
}

/** Seconds as an ISO 8601 duration: 120 -> PT2M0S, 65 -> PT1M5S, 3600 -> PT1H0M0S. */
export function isoDuration(seconds: number): string {
  const total = Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : 0;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  return `PT${hours > 0 ? `${hours}H` : ''}${minutes}M${rest}S`;
}

/**
 * Serialises structured data for an inline `<script type="application/ld+json">`.
 * `<`, `>` and `&` become JSON escapes, so a title containing `</script>` cannot
 * end the element — the parser only ever sees JSON.
 */
export function ldJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

/** Stable entity identifiers. The Organization and WebSite nodes appear on
 *  more than one page (home, credits), so both pages point at the same @id
 *  instead of inventing two disconnected copies of the brand. */
export function organizationId(origin: string): string {
  return `${absoluteUrl(origin, '/')}#organization`;
}

export function websiteId(origin: string): string {
  return `${absoluteUrl(origin, '/')}#website`;
}

export interface OrganizationSchemaOptions {
  origin: string;
  /** Public contact address; `/credits/` passes the configured rights inbox. */
  email?: string | undefined;
  name?: string | undefined;
  description?: string | undefined;
  /** Root-relative logo path; defaults to the 512px app icon. */
  logoPath?: string | undefined;
}

/** The publisher entity, reused on home and `/credits/`. */
export function organizationSchema({
  origin,
  email,
  name = SITE_NAME,
  description = SITE_DESCRIPTION,
  logoPath = '/icons/icon-512.png',
}: OrganizationSchemaOptions): Record<string, unknown> {
  const node: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': organizationId(origin),
    name,
    url: absoluteUrl(origin, '/'),
    description,
    logo: {
      '@type': 'ImageObject',
      url: absoluteUrl(origin, logoPath),
      width: 512,
      height: 512,
    },
  };
  if (email) node.email = email;
  return node;
}

export interface SiteSchemaOptions {
  origin: string;
  description: string;
  /** Optional localized site name/description override; defaults to English
   *  output byte-for-byte. */
  name?: string;
  /** Optional locale for url/inLanguage/SearchAction target; defaults to en. */
  locale?: LocaleCode;
}

/** The SearchAction target for a locale's home page. English is
 *  `<origin>/?q={search_term_string}`; non-English uses its localized home. */
export function searchActionTarget(origin: string, locale: LocaleCode = DEFAULT_LOCALE): string {
  return `${absoluteUrl(origin, localizePath(locale, '/'))}?q={search_term_string}`;
}

/** `/` — the site itself, with the client-side search as a SearchAction. The
 *  target honours `?q=` (portal/src/scripts/search.ts reads it back), so the
 *  template points at a URL that really does show results. */
export function websiteSchema({
  origin,
  description,
  name = SITE_NAME,
  locale = DEFAULT_LOCALE,
}: SiteSchemaOptions): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': websiteId(origin),
    name,
    url: absoluteUrl(origin, localizePath(locale, '/')),
    description,
    inLanguage: getLocale(locale).bcp47,
    publisher: { '@id': organizationId(origin) },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: searchActionTarget(origin, locale),
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export interface CreditSchemaOptions {
  origin: string;
  email: string;
  /** The page's meta description. Deliberately ignored: see SITE_DESCRIPTION.
   *  Optional so the existing `/credits` call site still type-checks. */
  description?: string;
}

/** `/credits/` — who publishes the site and where to write, plus the site node
 *  so a crawler can attach the catalog to one entity. */
export function creditSchema({ origin, email }: CreditSchemaOptions): Record<string, unknown>[] {
  return [
    organizationSchema({ origin, email }),
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': websiteId(origin),
      name: SITE_NAME,
      url: absoluteUrl(origin, '/'),
      inLanguage: SITE_LANGUAGE,
      publisher: { '@id': organizationId(origin) },
    },
  ];
}

export interface TrackSchemaOptions {
  origin: string;
  slug: string;
  title: string;
  mood: Mood;
  durationSec: number;
  description: string;
  datePublished: string;
  /** The track's own `language` (SPEC §6). Falls back to SITE_LANGUAGE when a
   *  caller does not have one; every track page passes its own. */
  language?: string | undefined;
  /** Absolute mp3 URL, or undefined for an embed track. */
  audioUrl?: string | undefined;
  /** The provider's player URL for an embed track. */
  embedUrl?: string | undefined;
  /** Root-relative illustrated sleeve path (for example `/covers/slug.webp`).
   *  Only real file URLs belong here: generated `data:` sleeves are not valid
   *  schema image URLs. */
  imagePath?: string | undefined;
  /** True when the page states the recording was AI-composed; the site's
   *  Organization is then named as the creator. */
  aiComposed?: boolean | undefined;
  /** Last significant edit date (YYYY-MM-DD), emitted as dateModified. */
  updatedOn?: string | undefined;
  /** Track tags; combined with the mood as `keywords` (moods are not genres). */
  tags?: readonly string[] | undefined;
  /** Optional locale for the page URL and breadcrumb; defaults to English. The
   *  recording's `name` stays the track title itself (titles are not translated). */
  locale?: LocaleCode;
  /** Localized breadcrumb labels; defaults keep the English names. */
  homeLabel?: string | undefined;
  moodLabel?: string | undefined;
}

/** `/track/<slug>/` — the recording itself, and the trail that leads to it. */
export function trackSchema(options: TrackSchemaOptions): Record<string, unknown>[] {
  const {
    origin,
    slug,
    title,
    mood,
    durationSec,
    description,
    datePublished,
    language,
    audioUrl,
    embedUrl,
    imagePath,
    aiComposed,
    updatedOn,
    tags = [],
    locale = DEFAULT_LOCALE,
    homeLabel,
    moodLabel,
  } = options;
  const url = absoluteUrl(origin, localizePath(locale, `/track/${slug}/`));
  const duration = isoDuration(durationSec);
  const recording: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'MusicRecording',
    '@id': url,
    name: title,
    url,
    description,
    // B22: the recording's language is the track's, not the site's. A track
    // sung/labelled in another language must not be advertised as English.
    inLanguage: language ?? SITE_LANGUAGE,
    // Moods like "happy" are not musical genres; keep them as keywords with
    // the track's own tags instead of asserting a false genre.
    keywords: [mood, ...tags].join(', '),
    duration,
    datePublished,
    isAccessibleForFree: true,
    publisher: {
      '@type': 'Organization',
      '@id': organizationId(origin),
      name: SITE_NAME,
      url: absoluteUrl(origin, '/'),
    },
  };
  if (audioUrl) {
    recording.audio = {
      '@type': 'AudioObject',
      contentUrl: audioUrl,
      encodingFormat: 'audio/mpeg',
      duration,
    };
  }
  if (embedUrl) recording.embedUrl = embedUrl;
  if (updatedOn) recording.dateModified = updatedOn;
  if (imagePath) recording.image = absoluteUrl(origin, imagePath);
  if (aiComposed) {
    recording.creator = {
      '@type': 'Organization',
      '@id': organizationId(origin),
      name: SITE_NAME,
      url: absoluteUrl(origin, '/'),
    };
  }

  return [recording, breadcrumbSchema({ origin, mood, title, slug, locale, homeLabel, moodLabel })];
}

export interface BreadcrumbOptions {
  origin: string;
  mood: Mood;
  title: string;
  slug: string;
  /** Optional locale for URLs; defaults to English. */
  locale?: LocaleCode;
  /** Optional localized breadcrumb labels; default English values. */
  homeLabel?: string | undefined;
  moodLabel?: string | undefined;
}

/** Home > mood > track, the same order the page itself shows. */
export function breadcrumbSchema({
  origin,
  mood,
  title,
  slug,
  locale = DEFAULT_LOCALE,
  homeLabel,
  moodLabel,
}: BreadcrumbOptions): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: homeLabel ?? SITE_NAME, item: absoluteUrl(origin, localizePath(locale, '/')) },
      {
        '@type': 'ListItem',
        position: 2,
        name: moodLabel ?? `${mood.charAt(0).toUpperCase()}${mood.slice(1)}`,
        item: absoluteUrl(origin, localizePath(locale, `/mood/${mood}/`)),
      },
      { '@type': 'ListItem', position: 3, name: title, item: absoluteUrl(origin, localizePath(locale, `/track/${slug}/`)) },
    ],
  };
}

export interface MoodBreadcrumbOptions {
  origin: string;
  mood: Mood;
  /** Optional locale for URLs; defaults to English. */
  locale?: LocaleCode;
  homeLabel?: string | undefined;
  moodLabel?: string | undefined;
}

/** Home > mood, for a mood page that shows the same visible trail. */
export function moodBreadcrumbSchema({
  origin,
  mood,
  locale = DEFAULT_LOCALE,
  homeLabel,
  moodLabel,
}: MoodBreadcrumbOptions): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: homeLabel ?? SITE_NAME, item: absoluteUrl(origin, localizePath(locale, '/')) },
      {
        '@type': 'ListItem',
        position: 2,
        name: moodLabel ?? `${mood.charAt(0).toUpperCase()}${mood.slice(1)}`,
        item: absoluteUrl(origin, localizePath(locale, `/mood/${mood}/`)),
      },
    ],
  };
}

export interface MoodPageSchemaOptions extends MoodBreadcrumbOptions {
  /** CollectionPage name; defaults to the mood's label. */
  name: string;
  description: string;
  tracks: readonly { slug: string; title: string }[];
}

/** `/mood/<mood>/` — a collection page whose main entity is the ordered track
 *  list, plus the same Home > Mood trail the page displays. */
export function moodPageSchema(options: MoodPageSchemaOptions): Record<string, unknown>[] {
  const { origin, mood, name, description, tracks, locale = DEFAULT_LOCALE, ...crumb } = options;
  const url = absoluteUrl(origin, localizePath(locale, `/mood/${mood}/`));
  const page: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': url,
    name,
    url,
    description,
    inLanguage: getLocale(locale).bcp47,
    isPartOf: { '@id': websiteId(origin) },
  };
  if (tracks.length > 0) {
    page.mainEntity = {
      '@type': 'ItemList',
      '@id': `${url}#tracks`,
      numberOfItems: tracks.length,
      itemListOrder: 'https://schema.org/ItemListOrderAscending',
      itemListElement: tracks.map((track, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: track.title,
        url: absoluteUrl(origin, localizePath(locale, `/track/${track.slug}/`)),
      })),
    };
  }
  return [page, moodBreadcrumbSchema({ origin, mood, locale, ...crumb })];
}

export interface BrowsePageSchemaOptions {
  origin: string;
  locale?: LocaleCode;
  /** CollectionPage name and the final breadcrumb label. */
  name: string;
  homeLabel: string;
  description: string;
  moods: readonly { label: string; href: string }[];
}

/** `/browse/` — the mood directory as a CollectionPage/ItemList and its
 *  Home > Browse breadcrumb. */
export function browsePageSchema(options: BrowsePageSchemaOptions): Record<string, unknown>[] {
  const { origin, locale = DEFAULT_LOCALE, name, homeLabel, description, moods } = options;
  const url = absoluteUrl(origin, localizePath(locale, '/browse/'));
  const home = absoluteUrl(origin, localizePath(locale, '/'));
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': url,
      name,
      url,
      description,
      inLanguage: getLocale(locale).bcp47,
      isPartOf: { '@id': websiteId(origin) },
      mainEntity: {
        '@type': 'ItemList',
        '@id': `${url}#moods`,
        numberOfItems: moods.length,
        itemListElement: moods.map((mood, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: mood.label,
          url: absoluteUrl(origin, mood.href),
        })),
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: homeLabel, item: home },
        { '@type': 'ListItem', position: 2, name, item: url },
      ],
    },
  ];
}

// ---- sitemap ---------------------------------------------------------------

export interface SitemapEntry {
  loc: string;
  /** YYYY-MM-DD. The track's `createdOn`: the date the page's content changed. */
  lastmod?: string;
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * The sitemap document. One `<url>` per page, no priorities and no changefreq:
 * both are ignored by Google and a wrong value is worse than no value.
 */
export function sitemapXml(entries: readonly SitemapEntry[]): string {
  const rows = entries.map((entry) => {
    const parts = [`    <loc>${xmlEscape(entry.loc)}</loc>`];
    if (entry.lastmod) parts.push(`    <lastmod>${xmlEscape(entry.lastmod)}</lastmod>`);
    return `  <url>\n${parts.join('\n')}\n  </url>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...rows,
    '</urlset>',
    '',
  ].join('\n');
}

export interface SitemapOptions {
  /**
   * Extra enabled non-default locales to include after the English block.
   * Omitted/`['en']` preserves the original English-only output byte-for-byte.
   * English indexable pages and the English-only trust pages are always
   * emitted exactly once; each requested non-default locale adds its localized
   * home, 8 mood pages, track pages, browse page and settings page (ADR-023).
   */
  locales?: readonly LocaleCode[];
}

/** Every page the site publishes, in a stable order. Mood pages exist for all
 *  eight moods (SPEC §6), tracks carry their own `createdOn`, and the trust pages
 *  are listed because they are the pages a rights-holder may need to find.
 *
 *  Localized track entries deliberately carry no `lastmod`: the date belongs to
 *  the original catalog record, and repeating it on translations would inflate
 *  `lastmod` counts without new content. Trust pages stay English-only in
 *  Phase 1, so they are never duplicated under a locale prefix. */
export function sitemapEntries(
  origin: string,
  tracks: readonly { slug: string; createdOn: string; updatedOn?: string | undefined }[],
  options: SitemapOptions = {},
): SitemapEntry[] {
  const orderedTracks = [...tracks].sort((a, b) => a.slug.localeCompare(b.slug));
  const entries: SitemapEntry[] = [{ loc: absoluteUrl(origin, '/') }];
  for (const mood of MOODS) entries.push({ loc: absoluteUrl(origin, `/mood/${mood}/`) });
  for (const track of orderedTracks) {
    entries.push({
      loc: absoluteUrl(origin, `/track/${track.slug}/`),
      lastmod: track.updatedOn ?? track.createdOn,
    });
  }
  for (const page of ['/browse/', '/credits/', '/privacy/', '/settings/', '/takedown/']) entries.push({ loc: absoluteUrl(origin, page) });

  const requested = new Set<LocaleCode>(
    (options.locales ?? []).filter((code): code is LocaleCode => code !== DEFAULT_LOCALE),
  );
  if (requested.size > 0) {
    for (const locale of NON_DEFAULT_LOCALES) {
      if (!requested.has(locale.code)) continue;
      const at = (path: string): string => absoluteUrl(origin, localizePath(locale.code, path));
      entries.push({ loc: at('/') });
      for (const mood of MOODS) entries.push({ loc: at(`/mood/${mood}/`) });
      for (const track of orderedTracks) entries.push({ loc: at(`/track/${track.slug}/`) });
      entries.push({ loc: at('/browse/') }, { loc: at('/settings/') });
    }
  }
  return entries;
}

/** robots.txt: everything public, one sitemap. Nothing here is private, so there
 *  is no `Disallow` line to get wrong later. Named AI groups make the open
 *  policy explicit instead of leaving every AI crawler to fall through to `*`;
 *  Content-Signal states the same preference in the Cloudflare/IETF syntax. */
export function robotsTxt(origin: string): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Content-Signal: search=yes, ai-input=yes, ai-train=yes',
    '',
    'User-agent: GPTBot',
    'User-agent: OAI-SearchBot',
    'User-agent: ChatGPT-User',
    'User-agent: ClaudeBot',
    'User-agent: Claude-SearchBot',
    'User-agent: PerplexityBot',
    'User-agent: Google-Extended',
    'User-agent: Applebot-Extended',
    'User-agent: CCBot',
    'User-agent: Bytespider',
    'Allow: /',
    'Content-Signal: search=yes, ai-input=yes, ai-train=yes',
    '',
    `Sitemap: ${absoluteUrl(origin, '/sitemap.xml')}`,
    '',
  ].join('\n');
}
