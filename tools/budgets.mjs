#!/usr/bin/env node
// Size and shape gates for the built portal (SPEC §9, DESIGN §10), enforced in
// CI. Fails (exit 1) naming the budget that broke; the output format is
// `ok|FAIL label: value <= limit`.
//
// Everything is measured on portal/dist, because the numbers that matter are the
// bytes a phone downloads. A missing artifact is a hard failure naming the path:
// a skipped check (or a deleted fonts collection) must never look like a pass.
//
// Coverage is part of the gate: every track JSON must have a built page, every
// mood present in the catalog must have one, no page may carry inline CSS or
// inline JS, every internal <a href> must resolve to a file the build produced,
// and every emitted fetch-bearing `<link href>` (stylesheet, preload, prefetch,
// icon, manifest, apple-touch-icon, modulepreload), `<img src>`, srcset/source,
// video poster and `<script src>` must resolve too. The initial-JS budget is
// measured on the *static import closure*
// of the home page's entry scripts, because a module's own bytes are only part of
// what the browser fetches: the review found the old sum under-counted a build by
// 33% by ignoring `import` statements. The shipped CSP is script-src 'self' and
// style-src 'self' with no 'unsafe-inline', so an inline <style>, an inline
// <script> or a style="..." attribute would be blocked in production rather than
// merely discouraged.
//
// `--deploy` turns the same walk into the deploy guard: it validates
// PUBLIC_SITE_ORIGIN / PUBLIC_AUDIO_ORIGIN and refuses a built tree that still
// carries a loopback origin (see deployAudit).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { cacheControlFor, htmlPaths, parseHeaderBlocks, SECURITY_HEADERS } from './headers.mjs';
import { contactEmailFromEnv, DEFAULT_CONTACT_EMAIL } from './config.mjs';

/** SPEC §9 / §10 budgets, in bytes.
 *
 * SPEC §9 states two of these as "30 KB gzip" and "50 KB gzip". They are read
 * as binary kilobytes, exactly as before: 30 KB = 30 × 1024 = 30,720 bytes and
 * 50 KB = 51,200 bytes. That is the *stricter* reading of the two (30,720 >
 * 30,000), so it is not a loosened limit, and it is the number the shipped
 * comments and tests have always meant. The comparison is `<=` because SPEC §9
 * writes "<= 30 KB gzip"; it is not a `<`. Limits that SPEC does not state are
 * the same kind of byte count so no budget is a rounded display value. */
export const KB = 1024;
export const LIMITS = {
  /** Home HTML, gzip. */
  homeHtml: 30 * KB,
  /** Scripts the home page loads before any interaction, gzip. */
  initialJs: 50 * KB,
  /** Every stylesheet in the build, gzip. */
  css: 12 * KB,
  /** Self-hosted fonts, raw (woff2 is already compressed). */
  fonts: 60 * KB,
  /** One page plus all CSS, gzip. */
  pageHtmlCss: 150 * KB,
  /** /search.json, gzip: the whole client-side search index (SPEC §5). 6 KB is
   *  generous for the current catalog and starts to hurt at roughly 40 tracks,
   *  which is the point where a field stops earning its bytes. */
  searchIndex: 6 * KB,
  /** /queue.json, gzip: the session queue manifest (slug, title, mood, cover,
   *  duration, audio URL per playable track). Fetched on the first tap, never on
   *  load, so it costs nothing before the reader asks to play - but it is still
   *  bytes over a phone connection, and a field that does not earn its place
   *  shows up here. */
  queueManifest: 6 * KB,
};

export const DIST = 'portal/dist';
const TRACKS = 'content/tracks';

const ARTIFACTS = [
  [`${DIST}/index.html`, 'home page (npm run build)'],
  [`${DIST}/fonts`, 'self-hosted fonts'],
  [`${DIST}/scripts/theme-boot.js`, 'theme boot script (node tools/boot.mjs)'],
  [`${DIST}/notices/third-party-notices.txt`, 'third-party notices (node tools/notices.mjs)'],
  [`${DIST}/notices/third-party-license.txt`, 'third-party licence (node tools/notices.mjs)'],
  [`${DIST}/search.json`, 'client-side search index (/search.json)'],
  [`${DIST}/queue.json`, 'session queue manifest (/queue.json)'],
  [`${DIST}/_headers`, 'shipped CSP and cache policy (node tools/headers.mjs)'],
  [`${DIST}/robots.txt`, 'crawler policy (/robots.txt)'],
  [`${DIST}/sitemap.xml`, 'sitemap (/sitemap.xml)'],
  [`${DIST}/og/site.png`, 'Open Graph card (/og/site.png)'],
  [`${DIST}/credits/index.html`, 'trust page /credits'],
  [`${DIST}/takedown/index.html`, 'trust page /takedown'],
  [`${DIST}/privacy/index.html`, 'trust page /privacy'],
];

const gz = (file) => gzipSync(readFileSync(file)).length;
const raw = (file) => statSync(file).size;

/** Recursively lists files under dir, optionally filtered by extension list. */
export function walk(dir, exts = null, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, exts, out);
    else if (!exts || exts.includes(extname(entry.name))) out.push(path);
  }
  return out;
}

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * Internal destination paths of every `<a href>` in a document, in page order.
 * Absolute-path links only: `#fragment`, `mailto:`, `tel:` and other origins are
 * somebody else's to keep alive. Query strings and fragments are dropped, because
 * a static server resolves `/x/?a=1#b` to `/x/`.
 */
export function internalLinks(html) {
  const found = [];
  for (const match of html.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["']/gi)) {
    const href = (match[1] ?? '').trim();
    if (!href.startsWith('/') || href.startsWith('//')) continue;
    const path = href.split('#')[0].split('?')[0] ?? '';
    if (path) found.push(path);
  }
  return [...new Set(found)];
}

/**
 * True when the built tree holds the file this path asks for. Directories are
 * served as `/dir/index.html`, which is how Astro writes every route, and a
 * trailing-slash-free path (`/credits`) also resolves to its directory index.
 */
export function resolves(root, path) {
  const clean = path.replace(/^\/+/, '');
  const base = join(root, DIST);
  const candidates = clean === '' ? ['index.html'] : [clean, `${clean}.html`, `${clean}/index.html`];
  return candidates.some((candidate) => existsSync(join(base, candidate)) && statSync(join(base, candidate)).isFile());
}

/** True when the built tree holds this exact file (no directory-index guessing).
 *  Assets are served literally, so `/covers/x.webp` must be that file. */
export function fileResolves(root, path) {
  const clean = path.split('#')[0].split('?')[0].replace(/^\/+/, '');
  if (!clean) return false;
  const file = join(root, DIST, clean);
  return existsSync(file) && statSync(file).isFile();
}

const FETCH_LINK_RELS = new Set([
  'stylesheet',
  'preload',
  'modulepreload',
  'prefetch',
  'icon',
  'manifest',
  'apple-touch-icon',
]);

/** Attributes of one tag (lower-cased names, parsed whether quoted or bare). */
function tagAttributes(tag) {
  const attrs = {};
  for (const match of String(tag).matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
    const name = match[1]?.toLowerCase();
    if (!name || Object.hasOwn(attrs, name)) continue;
    attrs[name] = match[2] ?? match[3] ?? match[4] ?? '';
  }
  return attrs;
}

/** Candidate URLs in a `srcset`: comma-separated, each URL then an optional descriptor. */
function srcsetUrls(value) {
  return String(value ?? '')
    .split(',')
    .map((candidate) => candidate.trim().split(/\s+/)[0])
    .filter(Boolean);
}

/**
 * Every stylesheet, fetch link, image and script a built document asks the
 * browser to fetch.
 *
 * The review's B2: the gate counted HTML and JS but never checked that a
 * referenced asset existed, so deleting the stylesheet (or a cover, or a
 * non-home `<script src>`) still printed `ok`. Round 2 extended that hole to
 * preloaded fonts and the favicon: a `<link rel=preload>` or `<link rel=icon>`
 * that names a deleted file is just as broken. Paths are returned verbatim; the
 * caller decides which ones are self-hosted.
 */
export function referencedAssets(html) {
  const source = String(html);
  const stylesheets = [];
  const links = [];
  for (const match of source.matchAll(/<link\b[^>]*>/gi)) {
    const attrs = tagAttributes(match[0]);
    const href = attrs.href;
    if (!href) continue;
    const rels = (attrs.rel ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    if (rels.includes('stylesheet')) stylesheets.push(href);
    // modulepreload is part of the initial script payload and lives in scripts.
    else if (rels.some((rel) => FETCH_LINK_RELS.has(rel) && rel !== 'modulepreload')) links.push(href);
  }
  const images = [];
  for (const match of source.matchAll(/<(img|source|video)\b[^>]*>/gi)) {
    const tag = match[1]?.toLowerCase();
    const attrs = tagAttributes(match[0]);
    if (tag === 'video') {
      if (attrs.poster) images.push(attrs.poster);
      continue;
    }
    if (attrs.src) images.push(attrs.src);
    if (attrs.srcset) images.push(...srcsetUrls(attrs.srcset));
  }
  return {
    stylesheets,
    links,
    images,
    scripts: referencedScripts(source),
  };
}

/**
 * Static `import`/`export ... from` specifiers in a built module, in source order.
 * Minified Astro/Vite output is one line, so this is a token scan rather than a
 * parser: `from "..."`, `from '...'` and the side-effect form `import "..."`.
 * Dynamic `import(...)` is deliberately not matched — it is fetched on demand,
 * not as part of the initial payload.
 */
export function moduleImports(source) {
  const found = [];
  for (const pattern of [/\bfrom\s*["']([^"']+)["']/g, /\bimport\s*["']([^"']+)["']/g]) {
    for (const match of String(source).matchAll(pattern)) if (match[1]) found.push(match[1]);
  }
  return [...new Set(found)];
}

/** Resolves an import specifier against the importing module's request path, or
 *  null when it is not a same-origin relative module (`./x.js`, `../y.js`). */
export function importedPath(importerPath, specifier) {
  if (!specifier.startsWith('.') && !specifier.startsWith('/')) return null;
  try {
    return new URL(specifier, `http://pm.invalid${importerPath}`).pathname;
  } catch {
    return null;
  }
}

/**
 * The static import closure of a set of entry scripts, as built files.
 *
 * B1: summing the `<script src>`/`modulepreload` URLs measured a fraction of what
 * a phone actually downloads. Astro splits the client into entry chunks that
 * import `router.*.js` and `store.*.js`, so the real initial payload is the whole
 * graph reachable through static imports. `maxFiles` is a runaway guard: a
 * self-referential or enormous graph is reported, never silently summed.
 *
 * @returns {{ files: {path: string, file: string}[], missing: string[] }}
 */
export function scriptClosure(root, entries, { maxFiles = 250 } = {}) {
  const queue = [...new Set(entries)];
  const visited = new Set();
  const files = [];
  const missing = [];
  while (queue.length > 0) {
    const path = queue.shift();
    if (visited.has(path)) continue;
    if (visited.size >= maxFiles) {
      missing.push(`${path} (static import graph exceeded ${maxFiles} files)`);
      break;
    }
    visited.add(path);
    const file = join(root, DIST, path.replace(/^\/+/, ''));
    if (!existsSync(file) || !statSync(file).isFile()) {
      missing.push(path);
      continue;
    }
    files.push({ path, file });
    for (const specifier of moduleImports(readFileSync(file, 'utf8'))) {
      const next = importedPath(path, specifier);
      if (next && !visited.has(next)) queue.push(next);
    }
  }
  return { files, missing };
}

/** The catalog as the build sees it: file name is the slug (SPEC §6). */
export function catalog(root = '.') {
  const dir = join(root, TRACKS);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => {
      const entry = readJson(join(dir, name)) ?? {};
      return { slug: name.replace(/\.json$/, ''), mood: typeof entry.mood === 'string' ? entry.mood : '', kind: entry.kind };
    });
}

/** Script sources the browser fetches for this document (module + modulepreload). */
export function referencedScripts(html) {
  const source = String(html);
  const found = [];
  for (const match of source.matchAll(/<script\b[^>]*>/gi)) {
    const attrs = tagAttributes(match[0]);
    if (attrs.src) found.push(attrs.src);
  }
  for (const match of source.matchAll(/<link\b[^>]*>/gi)) {
    const attrs = tagAttributes(match[0]);
    const rels = (attrs.rel ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    if (rels.includes('modulepreload') && attrs.href) found.push(attrs.href);
  }
  return [...new Set(found)];
}

/**
 * Inline-style and inline-script sinks in a built document. Empty means the page
 * is CSP-clean: external CSS, external JS, no style attributes.
 *
 * One inline form is allowed: `<script type="application/ld+json">`. It is a data
 * block, not a script - browsers never execute it, so `script-src 'self'` does not
 * apply and no CSP violation is reported (the exemption Google relies on for
 * structured data). It is allowed only when the body parses as JSON: a "data
 * block" that is not JSON is a script in disguise.
 */
export function inlineViolations(html) {
  const problems = [];
  if (/<style[\s>]/i.test(html)) problems.push('inline <style> element');
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = match[1] ?? '';
    const body = (match[2] ?? '').trim();
    if (/\bsrc\s*=/.test(attrs)) continue;
    if (/\btype\s*=\s*["']application\/ld\+json["']/i.test(attrs)) {
      try {
        JSON.parse(body);
      } catch {
        problems.push('inline ld+json that is not JSON');
      }
      continue;
    }
    if (body !== '') problems.push('inline <script> with body');
  }
  // The tag scan runs on a copy with the JSON-LD data blocks removed: a
  // structured-data body is not markup the browser parses, so a `"style="` or an
  // `"onClick"` inside a JSON string is not an inline sink. (B6: the old check
  // only looked for quoted style attributes, missing `style=color:red` and every
  // `onclick=`. The CSP blocks both at runtime, so the gate has to name them.)
  const markup = html.replace(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, '');
  for (const match of markup.matchAll(/<[a-zA-Z][^>]*>/g)) {
    const tag = match[0];
    if (/(^|\s)style\s*=\s*["']/i.test(tag)) problems.push('style="" attribute');
    else if (/(^|\s)style\s*=\s*[^"'\s>]/i.test(tag)) problems.push('unquoted style= attribute');
    const handler = /(^|\s)(on[a-z]+)\s*=/i.exec(tag);
    if (handler) problems.push(`inline ${handler[2].toLowerCase()} handler`);
  }
  return [...new Set(problems)];
}

/** Canonical hrefs in a document: exactly one is the contract. */
export function canonicalHrefs(html) {
  return [...html.matchAll(/<link\b[^>]*\brel=["']canonical["'][^>]*\bhref=["']([^"']+)["']/gi)].map((match) => match[1]);
}

/** `og:title` values in a document: exactly one is the contract. */
export function ogTitles(html) {
  return [...html.matchAll(/<meta\b[^>]*\bproperty=["']og:title["'][^>]*\bcontent=["']([^"']*)["']/gi)].map((match) => match[1]);
}

/** `<loc>` values of a sitemap, as request paths, in document order. */
export function sitemapPaths(xml) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => {
    try {
      return new URL(match[1]).pathname;
    } catch {
      return match[1];
    }
  });
}

/**
 * Problems with a `_headers` file, as the gate sees it.
 *
 * Split out of `audit` so the failure modes that need a built tree can still be
 * proven from a string: B7 is a zero-byte file that skipped the CSP *and* the
 * cache walk, and B4 is an asset family with no rule. `pageFiles` are dist-relative
 * HTML names, `assetPaths` are every other served request path.
 * @returns {string[]}
 */
export function headersProblems({ headersText = '', pageFiles = [], assetPaths = [] } = {}) {
  const problems = [];
  const headerBlocks = parseHeaderBlocks(headersText);
  if (String(headersText).trim() === '') {
    problems.push('FAIL _headers is missing or empty — the shipped CSP and cache policy were never written (run node tools/headers.mjs)');
  } else {
    const global = headerBlocks.find((block) => block.pattern === '/*');
    if (!headerBlocks.some((block) => block.headers['content-security-policy'])) {
      problems.push('FAIL _headers has no Content-Security-Policy block — the shipped policy is missing');
    }
    for (const [name, value] of SECURITY_HEADERS) {
      if (!global || global.headers[name.toLowerCase()] !== value) problems.push(`FAIL _headers does not ship ${name} on /*`);
    }
  }
  const missing = [...htmlPaths(pageFiles), ...assetPaths]
    .sort()
    .filter((path) => cacheControlFor(path, headerBlocks) === null);
  for (const path of missing.slice(0, 25)) {
    problems.push(`FAIL ${path} has no Cache-Control rule in _headers — add its route family to tools/headers.mjs`);
  }
  if (missing.length > 25) {
    problems.push(`FAIL ${missing.length - 25} further built file(s) have no Cache-Control rule in _headers (first 25 named above)`);
  }
  return problems;
}

/**
 * Structural gates plus the byte budgets. Takes a root so the tests can run the
 * exact gate against a fixture tree; `report` receives each line so the CLI can
 * print `ok`/`FAIL` as it goes.
 * @returns {{failures: string[]}}
 */
export function audit(root = '.', report = () => {}) {
  const failures = [];
  const ok = (text) => report({ ok: true, text });
  const fail = (text) => {
    failures.push(text);
    report({ ok: false, text });
  };
  const has = (path) => existsSync(join(root, path));
  const check = (label, value, limit) => {
    const pass = value <= limit;
    (pass ? ok : fail)(`${pass ? 'ok  ' : 'FAIL'} ${label}: ${value} <= ${limit}`);
  };

  for (const [path, why] of ARTIFACTS) if (!has(path)) fail(`FAIL missing artifact: ${path} — expected from ${why}`);
  if (!has(DIST)) return { failures };

  // ---- catalog coverage ----------------------------------------------------
  const entries = catalog(root);
  if (entries.length === 0) fail(`FAIL no tracks in ${TRACKS} — an empty catalog must not look like a pass`);
  for (const entry of entries) {
    const page = `${DIST}/track/${entry.slug}/index.html`;
    if (!has(page)) fail(`FAIL missing page: ${page} for track "${entry.slug}"`);
    if (entry.kind !== 'walzer' && entry.kind !== 'embed') fail(`FAIL track "${entry.slug}" has no valid kind`);
  }
  for (const mood of new Set(entries.map((entry) => entry.mood).filter(Boolean))) {
    const page = `${DIST}/mood/${mood}/index.html`;
    if (!has(page)) fail(`FAIL missing page: ${page} for mood "${mood}"`);
  }

  // ---- no inline CSS/JS ----------------------------------------------------
  const base = join(root, DIST);
  const relPath = (file) => file.slice(base.length + 1).split('\\').join('/');
  const pages = walk(base, ['.html']);
  for (const page of pages) {
    const html = readFileSync(page, 'utf8');
    for (const problem of inlineViolations(html)) fail(`FAIL inline sink in ${relPath(page)}: ${problem}`);
  }

  // ---- every referenced asset resolves ------------------------------------
  // B2: deleting the stylesheet used to print `ok CSS total (gz), 0 file(s)`.
  // A built page that names a file the build did not emit is a broken page at the
  // edge, whether it is CSS, a cover or a script on a track page, so every
  // emitted reference is resolved here instead of only links between pages.
  for (const page of pages) {
    const html = readFileSync(page, 'utf8');
    const assets = referencedAssets(html);
    const groups = [
      ['stylesheet', assets.stylesheets],
      ['link', assets.links],
      ['image', assets.images],
      ['script', assets.scripts],
    ];
    for (const [kind, urls] of groups) {
      for (const url of urls) {
        const clean = url.split('#')[0].split('?')[0];
        if (clean.startsWith('data:')) continue; // inline SVG sleeves are data, not files
        if (!clean.startsWith('/') || clean.startsWith('//')) {
          fail(`FAIL ${kind} ${url} in ${relPath(page)} is not a self-hosted path — a built page must not request another origin`);
          continue;
        }
        if (!fileResolves(root, clean)) fail(`FAIL ${kind} ${url} in ${relPath(page)} has no built file`);
      }
    }
  }

  // ---- no dead links -------------------------------------------------------
  // Every internal <a href> must resolve to a file this build actually produced.
  // The mood pages exist for all eight moods, so a link into an empty mood is
  // still a real page; a link into a page that was never generated is the bug
  // this catches (it is how /mood/sad/ was a 404 while the home page linked it).
  for (const page of pages) {
    const html = readFileSync(page, 'utf8');
    for (const href of internalLinks(html)) {
      if (!resolves(root, href)) fail(`FAIL dead link in ${relPath(page)}: ${href} has no built file`);
    }
  }

  // ---- head metadata and the shipped transport policy ----------------------
  // The SEO contract is one canonical and one og:title per document, and a
  // sitemap that lists every page the build produced exactly once. Like the dead
  // link walk above, these are cheap greps with expensive failure modes.
  const headersText = existsSync(join(base, '_headers')) ? readFileSync(join(base, '_headers'), 'utf8') : '';
  const pageFiles = pages.map(relPath);
  // Every path the tree can serve needs a Cache-Control rule, not just the HTML
  // pages: B4 found `/covers/*` (35 WebPs) and `/scripts/*` (the render-blocking
  // theme boot) shipping with no rule at all because the gate only walked HTML.
  const assetPaths = walk(base)
    .filter((file) => !file.endsWith('.html'))
    .map((file) => `/${relPath(file)}`);
  for (const problem of headersProblems({ headersText, pageFiles, assetPaths })) fail(problem);

  for (const page of pages) {
    const html = readFileSync(page, 'utf8');
    const name = relPath(page);
    // The 404 is the one deliberate exception: it must not be indexed, so it
    // carries `noindex` and no canonical (a canonical would advertise a URL that
    // returns 404). Every other page still needs exactly one.
    if (name === '404.html') {
      if (canonicalHrefs(html).length !== 0) fail(`FAIL ${name} is the 404 and must not carry a canonical link`);
      if (!/<meta\b[^>]*\bname=["']robots["'][^>]*\bcontent=["'][^"']*\bnoindex\b/i.test(html)) fail(`FAIL ${name} is the 404 and must carry a robots noindex meta`);
    } else if (canonicalHrefs(html).length !== 1) {
      fail(`FAIL ${name} has ${canonicalHrefs(html).length} canonical link(s), expected exactly 1`);
    }
    if (ogTitles(html).length !== 1) fail(`FAIL ${name} has ${ogTitles(html).length} og:title tag(s), expected exactly 1`);
  }
  const sitemapFile = join(root, DIST, 'sitemap.xml');
  if (existsSync(sitemapFile)) {
    const listed = sitemapPaths(readFileSync(sitemapFile, 'utf8'));
    const seen = new Set();
    for (const path of listed) {
      if (seen.has(path)) fail(`FAIL sitemap lists ${path} more than once`);
      seen.add(path);
    }
    // 404.html is served but must not be indexed, so it is the one page the
    // sitemap is allowed to omit.
    for (const path of htmlPaths(pageFiles)) {
      if (path === '/404.html') continue;
      if (!seen.has(path)) fail(`FAIL sitemap is missing ${path}`);
    }
  }

  // ---- design rules that are easier to grep than to review -----------------
  const cssFiles = [...new Set(walk(join(root, DIST), ['.css']))];
  for (const file of cssFiles) {
    const css = readFileSync(file, 'utf8');
    for (const [label, pattern] of [
      ['box-shadow', /box-shadow/i],
      ['gradient', /(linear|radial|conic)-gradient/i],
      ['filter', /(^|[;{\s])filter\s*:/i],
    ]) {
      if (pattern.test(css)) fail(`FAIL ${label} in ${file} — the design system is flat (DESIGN §10)`);
    }
  }

  // ---- bytes ---------------------------------------------------------------
  const home = join(base, 'index.html');
  if (existsSync(home)) check('home HTML (gz)', gz(home), LIMITS.homeHtml);

  // B1: the initial payload is the static import closure of the entry scripts,
  // not the entry scripts alone. Astro's entry chunk imports router.*.js and
  // store.*.js, which the browser fetches before the page is interactive.
  if (existsSync(home)) {
    const html = readFileSync(home, 'utf8');
    const { files, missing } = scriptClosure(root, referencedScripts(html));
    for (const path of missing) fail(`FAIL home page's static import graph references ${path}, which the build did not emit`);
    check('initial JS (gz)', files.reduce((sum, entry) => sum + gz(entry.file), 0), LIMITS.initialJs);
  }

  if (cssFiles.length === 0) {
    fail(`FAIL no CSS files in ${DIST} — every page needs its stylesheet, and 0 files must never satisfy a byte budget`);
  }
  const cssTotal = cssFiles.reduce((sum, file) => sum + gz(file), 0);
  check(`CSS total (gz), ${cssFiles.length} file(s)`, cssTotal, LIMITS.css);

  // ---- search index --------------------------------------------------------
  const searchIndex = join(root, DIST, 'search.json');
  if (existsSync(searchIndex)) check('search index /search.json (gz)', gz(searchIndex), LIMITS.searchIndex);
  const queueManifest = join(root, DIST, 'queue.json');
  if (existsSync(queueManifest)) check('queue manifest /queue.json (gz)', gz(queueManifest), LIMITS.queueManifest);

  const fontFiles = walk(join(root, DIST, 'fonts'), ['.woff2', '.woff']);
  if (fontFiles.length === 0) fail(`FAIL no fonts in ${DIST}/fonts — expected the self-hosted subsets`);
  check(`fonts total (raw), ${fontFiles.length} file(s)`, fontFiles.reduce((sum, file) => sum + raw(file), 0), LIMITS.fonts);

  for (const page of pages) {
    check(`page ${relPath(page)} HTML+CSS (gz)`, gz(page) + cssTotal, LIMITS.pageHtmlCss);
  }

  return { failures };
}

// ---- deploy guard -----------------------------------------------------------
// B3: the deploy step only tested `-z`, so `http://localhost:4321` or a
// scheme-less origin passed and every canonical/audio URL shipped loopback. The
// rules live here, as an exported function the CI step calls and the unit suite
// can exercise without a network.

/** Loopback and wildcard hosts a deploy must never name. */
export function isLoopbackHost(host) {
  const value = String(host ?? '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!value) return false;
  if (value === 'localhost' || value.endsWith('.localhost')) return true;
  if (value === '::1' || value === '0.0.0.0' || value === '::') return true;
  return /^127\./.test(value);
}

/**
 * Problems with one `PUBLIC_*_ORIGIN` value. `allowPath` is for the audio origin,
 * whose value legitimately carries a `/audio` prefix; the canonical origin must be
 * a bare origin.
 * @returns {string[]}
 */
export function originProblems(name, raw, { allowPath = false } = {}) {
  const problems = [];
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) {
    problems.push(`${name} is unset — the deployed tree would carry the loopback default`);
    return problems;
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    problems.push(`${name} "${value}" is not a URL`);
    return problems;
  }
  if (url.protocol !== 'https:') {
    problems.push(`${name} "${value}" must use https:// — the shipped canonical and audio URLs are https`);
  }
  if (isLoopbackHost(url.hostname)) {
    problems.push(`${name} "${value}" points at loopback (${url.hostname}) — a deploy must name the public origin`);
  }
  if (url.username || url.password) problems.push(`${name} "${value}" must not carry credentials`);
  if (url.search || url.hash) {
    problems.push(`${name} "${value}" must be an origin${allowPath ? ' (optionally with a path prefix)' : ''}, not a query or fragment`);
  }
  if (!allowPath && url.pathname !== '/') {
    problems.push(`${name} "${value}" must be a bare origin such as https://piezosphere.com`);
  }
  return problems;
}

/** Problems with the two deploy origins, in a stable order. */
export function deployOriginProblems(env = process.env) {
  return [
    ...originProblems('PUBLIC_SITE_ORIGIN', env.PUBLIC_SITE_ORIGIN),
    ...originProblems('PUBLIC_AUDIO_ORIGIN', env.PUBLIC_AUDIO_ORIGIN, { allowPath: true }),
  ];
}

/** Extensions whose bytes are not text; a loopback string inside a WebP or an mp3
 *  is not a shipped URL, and decoding them would be noise. */
const BINARY_EXT = new Set(['.webp', '.png', '.jpg', '.jpeg', '.gif', '.avif', '.ico', '.mp3', '.m4a', '.wav', '.ogg', '.woff2', '.woff']);
const LOOPBACK_TEXT = /localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]/i;

/** Files in the built tree that still mention a loopback origin, with the match. */
export function loopbackHits(root = '.') {
  const distDir = join(root, DIST);
  if (!existsSync(distDir)) return [];
  const hits = [];
  for (const file of walk(distDir)) {
    if (BINARY_EXT.has(extname(file).toLowerCase())) continue;
    let text;
    try {
      text = readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    const match = LOOPBACK_TEXT.exec(text);
    if (match) hits.push({ file: file.slice(distDir.length + 1).split('\\').join('/'), match: match[0] });
  }
  return hits;
}

/**
 * Problems with the contact email a deploy would print on the trust pages.
 * The normal build only warns while the RFC 2606 `.example` placeholder is in
 * place; a deploy must refuse to ship a takedown inbox that cannot receive mail.
 * @returns {string[]}
 */
export function deployContactProblems(env = process.env) {
  const contact = contactEmailFromEnv(env.PUBLIC_CONTACT_EMAIL);
  if (!contact.placeholder) return [];
  const raw = typeof env.PUBLIC_CONTACT_EMAIL === 'string' ? env.PUBLIC_CONTACT_EMAIL.trim() : '';
  return [
    `PUBLIC_CONTACT_EMAIL ${raw ? `is still the placeholder (${contact.email})` : 'is unset'} — ` +
      `the trust pages would show ${DEFAULT_CONTACT_EMAIL}, which cannot receive takedown mail (Docs/TODO.md, Docs/DEPLOY.md §3b)`,
  ];
}

/**
 * The deploy gate: real https, non-loopback origins, a real contact address,
 * and a built tree that names no loopback host anywhere in the bytes about to
 * be uploaded.
 * @returns {{failures: string[]}}
 */
export function deployAudit({ root = '.', env = process.env, report = () => {} } = {}) {
  const failures = [];
  const fail = (text) => {
    failures.push(text);
    report({ ok: false, text });
  };
  if (!existsSync(join(root, DIST, 'index.html'))) {
    fail(`FAIL ${DIST}/index.html is missing — a deploy check needs the tree that would ship`);
  }
  for (const problem of deployOriginProblems(env)) fail(`FAIL ${problem}`);
  for (const problem of deployContactProblems(env)) fail(`FAIL ${problem}`);
  const hits = loopbackHits(root);
  for (const hit of hits.slice(0, 25)) {
    fail(`FAIL built file ${hit.file} still contains "${hit.match}" — a deploy must not ship a loopback origin`);
  }
  if (hits.length > 25) {
    fail(`FAIL ${hits.length - 25} further built file(s) still contain a loopback origin (first 25 named above)`);
  }
  return { failures };
}

// ---- CLI -------------------------------------------------------------------
function main() {
  if (process.argv.includes('--deploy')) {
    const { failures } = deployAudit({
      report: ({ text }) => console.log(text),
    });
    if (failures.length) {
      console.log('deploy check FAILED: the tree and the PUBLIC_* origins are not deployable');
      process.exit(1);
    }
    console.log('deploy check ok: https, non-loopback origins, a real contact email and a loopback-free built tree');
    process.exit(0);
  }

  let failed = false;
  const { failures } = audit('.', ({ ok, text }) => {
    console.log(text);
    if (!ok) failed = true;
  });
  if (failures.length) {
    console.log('budgets FAILED (run `npm run build` first; a missing artifact or page is not a passing budget)');
    process.exit(1);
  }
  console.log(failed ? 'budgets FAILED' : 'budgets ok');
  process.exit(failed ? 1 : 0);
}

// Imported by tests/budgets.test.ts; only a direct invocation runs the gate.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
