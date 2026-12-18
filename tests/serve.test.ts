import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  TOKEN_ENV,
  TOKEN_PATH,
  addressInUseMessage,
  audioOriginWarning,
  parseRange,
  resolveRequest,
} from '../tools/serve.mjs';

describe('audioOriginWarning', () => {
  it('warns when the tree points at another loopback port than the one being served', () => {
    // Exactly what `npm run test:e2e` leaves behind: a dist built for 4381.
    const html = '<button data-audio="http://127.0.0.1:4381/audio/copper-kettle-hour.mp3" data-play>';
    const warning = audioOriginWarning(html, 4321);
    expect(warning).toMatch(/built for audio on http:\/\/127\.0\.0\.1:4381/);
    expect(warning).toMatch(/Play button will do nothing/);
    expect(warning).toMatch(/npm run build/);
  });

  it('says nothing when the port matches, whatever the loopback spelling', () => {
    expect(audioOriginWarning('<a data-audio="http://localhost:4321/audio/x.mp3">', 4321)).toBeNull();
    expect(audioOriginWarning('<a data-audio="http://127.0.0.1:4321/audio/x.mp3">', 4321)).toBeNull();
  });

  it('says nothing for a real CDN origin, which is a deliberate build', () => {
    expect(audioOriginWarning('<a data-audio="https://audio.piezosphere.com/audio/x.mp3">', 4321)).toBeNull();
  });

  it('stays quiet on a page with no audio at all', () => {
    expect(audioOriginWarning('<html></html>', 4321)).toBeNull();
    expect(audioOriginWarning(undefined, 4321)).toBeNull();
  });
});

describe('byte ranges', () => {
  it('parses the three range forms a media element uses', () => {
    expect(parseRange('bytes=0-9', 100)).toEqual({ start: 0, end: 9 });
    expect(parseRange('bytes=90-', 100)).toEqual({ start: 90, end: 99 });
    expect(parseRange('bytes=-10', 100)).toEqual({ start: 90, end: 99 });
    // A suffix longer than the file is the whole file, not an error (RFC 7233).
    expect(parseRange('bytes=-500', 100)).toEqual({ start: 0, end: 99 });
  });

  it('clamps an end past the file, because that is satisfiable', () => {
    expect(parseRange('bytes=90-5000', 100)).toEqual({ start: 90, end: 99 });
  });

  it('names an unsatisfiable range instead of answering a broken partial (416)', () => {
    // The review's nit: `bytes=999-` used to fall through as a 200/whole file,
    // which a media element reads as "cannot seek here".
    expect(parseRange('bytes=100-', 100)).toBe('unsatisfiable');
    expect(parseRange('bytes=150-200', 100)).toBe('unsatisfiable');
    expect(parseRange('bytes=5-1', 100)).toBe('unsatisfiable');
    expect(parseRange('bytes=-0', 100)).toBe('unsatisfiable');
    expect(parseRange('bytes=0-0', 0)).toBe('unsatisfiable');
  });

  it('ignores a header that is not a byte range (the request is served whole)', () => {
    for (const header of [undefined, '', 'bytes=', 'bytes=-', 'items=0-1', 'bytes=abc', 'bytes=1-2-3']) {
      expect(parseRange(header, 100), String(header)).toBeNull();
    }
  });
});

describe('path containment', () => {
  const root = mkdtempSync(join(tmpdir(), 'pm-serve-'));
  mkdirSync(join(root, 'covers'), { recursive: true });
  writeFileSync(join(root, 'index.html'), '<html></html>');
  writeFileSync(join(root, 'covers/a.webp'), 'bytes');
  const outside = mkdtempSync(join(tmpdir(), 'pm-serve-outside-'));
  writeFileSync(join(outside, 'secret.txt'), 'secret');
  symlinkSync(join(outside, 'secret.txt'), join(root, 'leak.txt'));
  symlinkSync(join(root, 'covers/a.webp'), join(root, 'alias.webp'));

  it('serves a file that is inside the tree', async () => {
    await expect(resolveRequest(root, '/covers/a.webp')).resolves.toMatchObject({ file: join(root, 'covers/a.webp') });
  });

  it('serves a symlink that stays inside the tree', async () => {
    // Astro/Vite output and the covers import can leave symlinks; a link whose
    // real target is inside the root is a normal file.
    await expect(resolveRequest(root, '/alias.webp')).resolves.toMatchObject({ file: join(root, 'covers/a.webp') });
  });

  it('refuses a symlink that escapes the tree, instead of reading its target', async () => {
    await expect(resolveRequest(root, '/leak.txt')).resolves.toEqual({ problem: 'forbidden' });
  });

  it('refuses dot-paths, nested dot-directories and `..` traversal that share the prefix', async () => {
    await expect(resolveRequest(root, '/../portal/dist-copy/x')).resolves.toEqual({ problem: 'forbidden' });
    await expect(resolveRequest(root, '/.env')).resolves.toEqual({ problem: 'forbidden' });
    // A dot-directory in the middle of the path used to pass because only the
    // final basename was checked.
    await expect(resolveRequest(root, '/.git/config')).resolves.toEqual({ problem: 'forbidden' });
    await expect(resolveRequest(root, '/covers/.env')).resolves.toEqual({ problem: 'forbidden' });
  });

  it('reports a missing file as missing so the caller can answer 404.html', async () => {
    await expect(resolveRequest(root, '/nope.txt')).resolves.toMatchObject({ problem: 'missing' });
  });
});

describe('startup failures', () => {
  it('names the port and the way out for EADDRINUSE in one line', () => {
    const message = addressInUseMessage(4382, 'portal/dist');
    expect(message).not.toContain('\n');
    expect(message).toContain('http://127.0.0.1:4382 is already in use');
    expect(message).toContain('portal/dist was not served');
    expect(message).toContain('node tools/serve.mjs <dir> <port>');
  });

  it('pins the ownership-probe contract the lighthouse gate relies on', () => {
    // tools/lighthouse.mjs imports both; a rename on either side would silently
    // turn the probe into a 404 and the gate into "not my server".
    expect(TOKEN_PATH).toBe('/_pm-token');
    expect(TOKEN_ENV).toBe('PM_SERVE_TOKEN');
  });
});
