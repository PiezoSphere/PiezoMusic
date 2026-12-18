// /sitemap.xml (SPEC §12 M4). Built from the catalog at build time, so it can
// never list a page the build did not produce, and a new track appears in it
// without anyone remembering to add it.
//
// Phase 1 (ADR-023): English indexable pages once, plus every non-default
// locale's home, eight mood pages, track pages, browse and settings. English
// trust pages stay English-only and appear once; localized track entries carry
// no lastmod (the date belongs to the catalog record, not the translation).
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { sitemapEntries, sitemapXml } from '../../../shared/seo.ts';
import { LOCALES } from '../../../shared/i18n/locales.ts';

export const GET: APIRoute = async ({ site }) => {
  const origin = (site ?? new URL('http://localhost:4321')).origin;
  const entries = await getCollection('tracks');
  const xml = sitemapXml(
    sitemapEntries(
      origin,
      entries.map((entry) => ({
        slug: entry.id,
        createdOn: entry.data.createdOn,
        updatedOn: entry.data.updatedOn,
      })),
      { locales: LOCALES.map((locale) => locale.code) },
    ),
  );
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
};
