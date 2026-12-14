import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { BOOT_OUTPUT, BOOT_SOURCE, checkThemeBoot, emitThemeBoot } from '../tools/boot.mjs';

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
