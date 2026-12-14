// /sitemap.xml (SPEC §12 M4). Built from the catalog at build time, so it can
// never list a page the build did not produce, and a new track appears in it
// without anyone remembering to add it.
//
// The URL set is deliberately boring: `/`, all eight mood pages (they exist even
// when empty, SPEC §6), every track page with its `createdOn` as `lastmod`, and
// the three trust pages (a rights-holder should be able to find /takedown from a
// search result). No priorities, no changefreq — both are ignored and a wrong
// value is worse than none.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { sitemapEntries, sitemapXml } from '../../../shared/seo.ts';

export const GET: APIRoute = async ({ site }) => {
  // `site` is PUBLIC_SITE_ORIGIN (with the loopback default) from astro.config.mjs.
  const origin = (site ?? new URL('http://localhost:4321')).origin;
  const entries = await getCollection('tracks');
  const xml = sitemapXml(
    sitemapEntries(
      origin,
      entries.map((entry) => ({ slug: entry.id, createdOn: entry.data.createdOn })),
    ),
  );
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
};
