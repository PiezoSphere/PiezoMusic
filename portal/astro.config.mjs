import { defineConfig } from 'astro/config';

// Static-first (ADR-001). The project root is portal/ (src, public, dist all
// live there); the repo root only holds content/, shared/, tools/ and tests/.
//
// Deploy origins come from the environment so the same tree builds locally and
// in CI: PUBLIC_SITE_ORIGIN is the canonical origin. A missing or malformed
// value falls back to loopback, so a check build never bakes "undefined" into a
// canonical URL.
const SITE_ORIGIN = (process.env.PUBLIC_SITE_ORIGIN ?? '').trim() || 'http://localhost:4321';

/** Only http(s) origins are usable as a canonical base; anything else (a typo,
 *  a stray path) falls back to loopback instead of shipping a broken <link>. */
function safeOrigin(raw) {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'http://localhost:4321';
    return url.origin;
  } catch {
    return 'http://localhost:4321';
  }
}

export default defineConfig({
  site: safeOrigin(SITE_ORIGIN),
  output: 'static',
  // External CSS/JS only: the shipped CSP is script-src 'self' and
  // style-src 'self' with no 'unsafe-inline', so an inlined stylesheet or a
  // small asset turned into a data: URL would be blocked (and a data: URL is
  // bytes the HTML gzip budget should not carry).
  build: { inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0 } },
  // Dev-only chrome that duplicates what the gates check; keeps dev output
  // identical to the documents that ship.
  devToolbar: { enabled: false },
});
