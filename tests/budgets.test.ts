import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { audit, catalog, inlineViolations, referencedScripts, walk, LIMITS } from '../tools/budgets.mjs';

describe('budget limits', () => {
  it('are the numbers SPEC §9 and §10 promise', () => {
    expect(LIMITS.homeHtml).toBe(30 * 1024);
    expect(LIMITS.initialJs).toBe(50 * 1024);
    expect(LIMITS.css).toBe(12 * 1024);
    expect(LIMITS.fonts).toBe(60 * 1024);
    expect(LIMITS.pageHtmlCss).toBe(150 * 1024);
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

describe('audit', () => {
  it('fails loudly on a tree that was never built', () => {
    const { failures } = audit('/tmp/pm-not-built');
    expect(failures.length).toBeGreaterThan(0);
    expect(failures.join('\n')).toContain('portal/dist/index.html');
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
