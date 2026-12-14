// /robots.txt. Everything on this site is meant to be indexed: there is no admin
// area, no staging tree and no private route, so the file allows all and points at
// the sitemap. Adding a `Disallow` here would be the only way to hide a page from
// search, which is why there is nothing to get wrong by accident.
import type { APIRoute } from 'astro';
import { robotsTxt } from '../../../shared/seo.ts';

export const GET: APIRoute = ({ site }) => {
  const origin = (site ?? new URL('http://localhost:4321')).origin;
  return new Response(robotsTxt(origin), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
};
