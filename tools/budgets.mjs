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
// inline JS, and every internal <a href> must resolve to a file the build
// produced. The shipped CSP is script-src 'self' and style-src 'self' with no
// 'unsafe-inline', so an inline <style>, an inline <script> or a style="..."
// attribute would be blocked in production rather than merely discouraged.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { cacheControlFor, htmlPaths, parseHeaderBlocks } from './headers.mjs';

const KB = 1024;

/** SPEC §9 / §10 budgets, in bytes. */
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
  [`${DIST}/notices/walzer-THIRD_PARTY_NOTICES.txt`, 'Walzer notices (node tools/notices.mjs)'],
  [`${DIST}/notices/walzer-LICENSE.txt`, 'Walzer MIT licence (node tools/notices.mjs)'],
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
  const found = [];
  for (const match of html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)) found.push(match[1]);
  for (const match of html.matchAll(/<link\b[^>]*\brel=["']modulepreload["'][^>]*\bhref=["']([^"']+)["']/gi)) found.push(match[1]);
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
  if (/\sstyle\s*=\s*["']/i.test(html)) problems.push('style="" attribute');
  return problems;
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
  const pages = walk(join(root, DIST), ['.html']);
  for (const page of pages) {
    const html = readFileSync(page, 'utf8');
    for (const problem of inlineViolations(html)) fail(`FAIL inline sink in ${page}: ${problem}`);
  }

  // ---- no dead links -------------------------------------------------------
  // Every internal <a href> must resolve to a file this build actually produced.
  // The mood pages exist for all eight moods, so a link into an empty mood is
  // still a real page; a link into a page that was never generated is the bug
  // this catches (it is how /mood/sad/ was a 404 while the home page linked it).
  for (const page of pages) {
    const html = readFileSync(page, 'utf8');
    for (const href of internalLinks(html)) {
      if (!resolves(root, href)) fail(`FAIL dead link in ${page.slice(join(root, DIST).length + 1)}: ${href} has no built file`);
    }
  }

  // ---- head metadata and the shipped transport policy ----------------------
  // The SEO contract is one canonical and one og:title per document, and a
  // sitemap that lists every page the build produced exactly once. Like the dead
  // link walk above, these are cheap greps with expensive failure modes.
  const headersText = existsSync(join(root, DIST, '_headers')) ? readFileSync(join(root, DIST, '_headers'), 'utf8') : '';
  const headerBlocks = parseHeaderBlocks(headersText);
  if (headersText && !headerBlocks.some((block) => block.headers['content-security-policy'])) {
    fail('FAIL _headers has no Content-Security-Policy block — the shipped policy is missing');
  }
  const pageFiles = pages.map((page) => page.slice(join(root, DIST).length + 1).split('\\').join('/'));
  for (const page of pages) {
    const html = readFileSync(page, 'utf8');
    const name = page.slice(join(root, DIST).length + 1);
    if (canonicalHrefs(html).length !== 1) fail(`FAIL ${name} has ${canonicalHrefs(html).length} canonical link(s), expected exactly 1`);
    if (ogTitles(html).length !== 1) fail(`FAIL ${name} has ${ogTitles(html).length} og:title tag(s), expected exactly 1`);
  }
  for (const path of htmlPaths(pageFiles)) {
    if (!headersText) break;
    if (cacheControlFor(path, headerBlocks) === null) {
      fail(`FAIL ${path} has no Cache-Control rule in _headers — add its route family to tools/headers.mjs`);
    }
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
  const home = join(root, DIST, 'index.html');
  if (existsSync(home)) check('home HTML (gz)', gz(home), LIMITS.homeHtml);

  if (existsSync(home)) {
    const html = readFileSync(home, 'utf8');
    let initial = 0;
    for (const src of referencedScripts(html)) {
      const file = join(root, DIST, src.replace(/^\//, ''));
      if (!existsSync(file)) {
        fail(`FAIL home page references a script that was not built: ${src}`);
        continue;
      }
      initial += gz(file);
    }
    check('initial JS (gz)', initial, LIMITS.initialJs);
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
    check(`page ${page.slice(join(root, DIST).length + 1)} HTML+CSS (gz)`, gz(page) + cssTotal, LIMITS.pageHtmlCss);
  }

  return { failures };
}

// ---- CLI -------------------------------------------------------------------
function main() {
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
