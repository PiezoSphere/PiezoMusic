import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { BOOT_OUTPUT, BOOT_SOURCE, checkThemeBoot, emitThemeBoot } from '../tools/boot.mjs';

interface BootInput {
  /** The `pm` localStorage record, or null when the reader never chose. */
  stored?: string | null;
  osDark?: boolean;
}

/**
 * Executes the *emitted* boot script (the shipped copy, not the source) with a
 * stubbed localStorage/matchMedia/document, and returns the theme it painted.
 *
 * This is the point of B27: substring checks pass whether the branches are right
 * or not, and a flipped ternary is invisible to them. Running the script means a
 * wrong branch fails a case below.
 */
function bootTheme({ stored = null, osDark = false }: BootInput = {}): string | undefined {
  emitThemeBoot();
  const source = readFileSync(BOOT_OUTPUT, 'utf8');
  const documentElement: { dataset: Record<string, string> } = { dataset: {} };
  const context = createContext({
    localStorage: { getItem: (key: string) => (key === 'pm' ? stored : null) },
    matchMedia: (query: string) => ({ matches: query === '(prefers-color-scheme: dark)' ? osDark : false }),
    document: { documentElement },
  });
  runInContext(source, context);
  return documentElement.dataset.theme;
}

describe('theme boot script', () => {
  it('is copied verbatim into the public tree', () => {
    const { source } = emitThemeBoot();
    expect(readFileSync(BOOT_OUTPUT, 'utf8')).toBe(source);
  });

  it('is valid plain JavaScript, because the copy is not transpiled', () => {
    emitThemeBoot();
    // `node --check` parses without executing: a type annotation fails here,
    // which is what keeps the verbatim copy safe.
    expect(() => checkThemeBoot()).not.toThrow();
  });

  it('proves the checker itself catches TypeScript-only syntax', () => {
    const probe = '/tmp/pm-theme-boot-probe.js';
    // Written by this test, not shipped: the point is that the gate is real.
    emitThemeBoot();
    const typed = 'const theme: string = "dark";';
    writeFileSync(probe, typed);
    expect(() => checkThemeBoot(probe)).toThrow();
  });

  it('reads the pm record, validates v, and sets data-theme', () => {
    emitThemeBoot();
    const source = readFileSync(BOOT_SOURCE, 'utf8');
    expect(source).toContain("localStorage.getItem('pm')");
    expect(source).toContain('parsed.v === 1');
    expect(source).toContain("prefers-color-scheme: dark");
    expect(source).toContain('document.documentElement.dataset.theme');
  });

  it('stays small: it is render-blocking', () => {
    emitThemeBoot();
    const bytes = Buffer.byteLength(readFileSync(BOOT_OUTPUT, 'utf8'));
    expect(bytes).toBeLessThan(2048);
  });

  it('is loaded as an external, render-blocking script (no inline JS)', () => {
    const layout = readFileSync('portal/src/layouts/Base.astro', 'utf8');
    expect(layout).toContain('is:inline src="/scripts/theme-boot.js"');
    expect(layout).not.toMatch(/<script[^>]*>[\s\S]*?\bdocument\./);
  });

  it('runs under node without throwing before the DOM exists (parse only)', () => {
    emitThemeBoot();
    // Syntax check only: executing it needs a document, and that belongs to the
    // browser gates rather than a unit test.
    expect(() => execFileSync(process.execPath, ['--check', BOOT_OUTPUT], { stdio: 'pipe' })).not.toThrow();
  });
});

describe('the boot script resolves the theme it is given', () => {
  it('prefers a stored dark record over a light OS', () => {
    expect(bootTheme({ stored: JSON.stringify({ v: 1, theme: 'dark' }), osDark: false })).toBe('dark');
  });

  it('prefers a stored light record over a dark OS', () => {
    expect(bootTheme({ stored: JSON.stringify({ v: 1, theme: 'light' }), osDark: true })).toBe('light');
  });

  it('falls back to a dark OS preference when nothing is stored', () => {
    // A flipped ternary in the source fails here and in the next case.
    expect(bootTheme({ osDark: true })).toBe('dark');
  });

  it('falls back to a light OS preference when nothing is stored', () => {
    expect(bootTheme({ osDark: false })).toBe('light');
  });

  it('ignores a record from another storage version (v: 2)', () => {
    expect(bootTheme({ stored: JSON.stringify({ v: 2, theme: 'dark' }), osDark: false })).toBe('light');
    expect(bootTheme({ stored: JSON.stringify({ v: 2, theme: 'light' }), osDark: true })).toBe('dark');
  });

  it('survives corrupt JSON and still paints the OS preference', () => {
    expect(bootTheme({ stored: '{"v":1,"theme":', osDark: true })).toBe('dark');
    expect(bootTheme({ stored: '{"v":1,"theme":', osDark: false })).toBe('light');
  });

  it('ignores a record whose theme is not light or dark', () => {
    expect(bootTheme({ stored: JSON.stringify({ v: 1, theme: 'pink' }), osDark: true })).toBe('dark');
    expect(bootTheme({ stored: JSON.stringify({ v: 1, theme: 'pink' }), osDark: false })).toBe('light');
  });

  it('ignores a non-object record', () => {
    expect(bootTheme({ stored: '"dark"', osDark: false })).toBe('light');
  });
});
