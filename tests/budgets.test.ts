import { describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { audit, catalog, internalLinks, inlineViolations, referencedScripts, resolves, walk, LIMITS } from '../tools/budgets.mjs';

describe('budget limits', () => {
  it('are the numbers SPEC §9 and §10 promise', () => {
    expect(LIMITS.homeHtml).toBe(30 * 1024);
    expect(LIMITS.initialJs).toBe(50 * 1024);
    expect(LIMITS.css).toBe(12 * 1024);
    expect(LIMITS.fonts).toBe(60 * 1024);
    expect(LIMITS.pageHtmlCss).toBe(150 * 1024);
  });

  it('hold the search index to 6 KB gzip', () => {
    expect(LIMITS.searchIndex).toBe(6 * 1024);
  });
});

describe('referencedScripts', () => {
  it('collects module scripts and modulepreloads without duplicates', () => {
    const html = `
      <script src="/scripts/theme-boot.js"></script>
      <script type="module" src="/_astro/a.js"></script>
      <link rel="modulepreload" href="/_astro/b.js">
      <script type="module" src="/_astro/a.js"></script>
    `;
    expect(referencedScripts(html)).toEqual(['/scripts/theme-boot.js', '/_astro/a.js', '/_astro/b.js']);
  });

  it('is empty for a document with no external JS', () => {
    expect(referencedScripts('<html><body><p>hi</p></body></html>')).toEqual([]);
  });
});

describe('inlineViolations', () => {
  it('accepts external CSS, external JS and no style attributes', () => {
    const html = '<link rel="stylesheet" href="/x.css"><script src="/x.js"></script><div class="a"></div>';
    expect(inlineViolations(html)).toEqual([]);
  });

  it('flags an inline style element, an inline script body and a style attribute', () => {
    expect(inlineViolations('<style>p{color:red}</style>')).toContain('inline <style> element');
    expect(inlineViolations('<script>console.log(1)</script>')).toContain('inline <script> with body');
    expect(inlineViolations('<div style="color:red"></div>')).toContain('style="" attribute');
  });

  it('does not flag an empty script tag (Astro emits those for data blocks)', () => {
    expect(inlineViolations('<script type="application/json"></script>')).toEqual([]);
  });
});

describe('walk', () => {
  it('returns nothing for a missing directory instead of throwing', () => {
    expect(walk('/tmp/pm-no-such-dir', ['.html'])).toEqual([]);
  });

  it('finds the built pages of a real build', () => {
    const pages = walk('portal/dist', ['.html']);
    if (!existsSync('portal/dist/index.html')) {
      expect(pages).toEqual([]);
      return;
    }
    expect(pages.some((page) => page.endsWith('index.html'))).toBe(true);
  });
});

describe('internalLinks and resolves', () => {
  it('collects absolute-path anchors only, without query strings or fragments', () => {
    const html = `
      <a href="/mood/chill/">x</a>
      <a href="/credits?from=footer">y</a>
      <a href="#main">skip</a>
      <a href="mailto:takedown@example.com">mail</a>
      <a href="https://example.com/">out</a>
      <a href="/mood/chill/">twice</a>
    `;
    expect(internalLinks(html)).toEqual(['/mood/chill/', '/credits']);
  });

  it('resolves directories, files and rejects what is not there', () => {
    const root = mkdtempSync(join(tmpdir(), 'pm-links-'));
    mkdirSync(join(root, 'portal/dist/mood/chill'), { recursive: true });
    writeFileSync(join(root, 'portal/dist/index.html'), '<html></html>');
    writeFileSync(join(root, 'portal/dist/mood/chill/index.html'), '<html></html>');
    expect(resolves(root, '/')).toBe(true);
    expect(resolves(root, '/mood/chill/')).toBe(true);
    expect(resolves(root, '/mood/sad/')).toBe(false);
  });
});

describe('audit', () => {
  it('fails loudly on a tree that was never built', () => {
    const { failures } = audit('/tmp/pm-not-built');
    expect(failures.length).toBeGreaterThan(0);
    expect(failures.join('\n')).toContain('portal/dist/index.html');
  });

  it('fails on a dead internal link in an otherwise missing-artifact tree', () => {
    // A minimal dist: one page linking to a mood page that was never generated —
    // exactly the /mood/sad/ 404 this gate exists for.
    const root = mkdtempSync(join(tmpdir(), 'pm-deadlink-'));
    const dist = join(root, 'portal/dist');
    mkdirSync(join(dist, 'mood/chill'), { recursive: true });
    mkdirSync(join(dist, 'fonts'), { recursive: true });
    mkdirSync(join(root, 'content/tracks'), { recursive: true });
    writeFileSync(join(root, 'content/tracks/chill-one.json'), JSON.stringify({ mood: 'chill', kind: 'walzer' }));
    writeFileSync(join(dist, 'fonts/x.woff2'), 'font');
    writeFileSync(join(dist, 'scripts'), '');
    writeFileSync(join(dist, 'mood/chill/index.html'), '<html><body><a href="/">home</a></body></html>');
    writeFileSync(
      join(dist, 'index.html'),
      '<html><body><a href="/mood/chill/">ok</a><a href="/mood/sad/">dead</a></body></html>',
    );
    const { failures } = audit(root);
    expect(failures.join('\n')).toContain('dead link in index.html: /mood/sad/');
    // The rest of the audit (artifacts, budgets) also fails on this stub tree,
    // so only the dead link itself is asserted above.
  });

  it('passes on the checked-in build when one exists', () => {
    if (!existsSync('portal/dist/index.html')) {
      // `npm test` runs before `npm run build` in CI; the gate itself is a
      // separate script, so a missing build is not a test failure here.
      expect(catalog().length).toBeGreaterThan(0);
      return;
    }
    const { failures } = audit('.');
    expect(failures).toEqual([]);
  });
});
