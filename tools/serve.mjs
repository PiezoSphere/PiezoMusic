#!/usr/bin/env node
// Zero-dependency static server for a built tree: `node tools/serve.mjs [dir] [port]`
// (defaults: portal/dist on 127.0.0.1:4321). Use it for a preview, an e2e run or a
// Lighthouse pass; it is not a production server and sets no cache headers.
//
// Path containment is done by path arithmetic, not string prefix: a request for
// /../portal/dist-copy/x must not resolve inside a sibling directory whose name
// happens to share the prefix.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { basename, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = process.argv[2] ?? 'portal/dist';
const PORT = Number(process.argv[3] ?? process.env.PORT ?? 4321);
const ROOT = resolve(DIR);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const server = createServer(async (req, res) => {  let path;
  try {
    path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  } catch {
    res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('bad request');
    return;
  }
  if (path.endsWith('/')) path += 'index.html';

  const file = resolve(ROOT, `.${path}`);
  const rel = relative(ROOT, file);
  if (rel.startsWith('..') || isAbsolute(rel) || basename(file).startsWith('.')) {
    res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('forbidden');
    return;
  }

  let body;
  let status = 200;
  let extra = {};
  try {
    body = await readFile(file);
  } catch {
    status = 404;
    try {
      body = await readFile(join(ROOT, '404.html'));
    } catch {
      body = Buffer.from('not found');
    }
  }

  // Single byte ranges, because a media element cannot seek without them: with a
  // plain 200 the browser reports `<audio>.seekable` as empty and the scrubber on
  // a track page silently does nothing in a preview. Production storage (R2/CDN)
  // answers 206, so the preview should too.
  if (status === 200 && typeof req.headers.range === 'string') {
    const range = parseRange(req.headers.range, body.length);
    if (range) {
      extra = {
        'content-range': `bytes ${range.start}-${range.end}/${body.length}`,
        'content-length': String(range.end - range.start + 1),
      };
      body = body.subarray(range.start, range.end + 1);
      status = 206;
    }
  }

  res.writeHead(status, {
    'content-type': MIME[extname(file)] ?? 'application/octet-stream',
    'cache-control': status < 400 ? 'public, max-age=0, must-revalidate' : 'no-store',
    'x-content-type-options': 'nosniff',
    'accept-ranges': 'bytes',
    ...extra,
  });
  res.end(body);
});

/**
 * `bytes=start-end`, `bytes=start-` and `bytes=-suffix` for a file of `size`
 * bytes. Returns null for anything unreadable or unsatisfiable, which the caller
 * answers with the whole file rather than a broken partial response.
 */
function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || size === 0) return null;
  const [, rawStart, rawEnd] = match;
  if (rawStart === '' && rawEnd === '') return null;
  if (rawStart === '') {
    const suffix = Number(rawEnd);
    if (!Number.isFinite(suffix) || suffix <= 0) return null;
    return { start: Math.max(0, size - suffix), end: size - 1 };
  }
  const start = Number(rawStart);
  const end = rawEnd === '' ? size - 1 : Math.min(Number(rawEnd), size - 1);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= size) return null;
  return { start, end };
}

/**
 * Warn when the built tree plays audio from a *different* loopback port than the
 * one being served.
 *
 * `npm run test:e2e` builds portal/dist with PUBLIC_AUDIO_ORIGIN=http://127.0.0.1:4381
 * (its own preview port) so the suite never touches the real bucket, and leaves
 * that tree on disk. Serving it on 4321 afterwards looks completely normal - every
 * page renders, every cover loads - and the Play button does nothing, because the
 * audio requests go to a port nothing is listening on. That cost a debugging round
 * once; a line at startup is cheaper.
 *
 * @returns {string | null} a warning to print, or null when the tree fits this port.
 */
export function audioOriginWarning(html, port) {
  const match = /data-audio="(https?:\/\/[^/"]+)/.exec(html ?? '');
  if (!match) return null;
  let origin;
  try {
    origin = new URL(match[1]);
  } catch {
    return null;
  }
  const loopback = origin.hostname === 'localhost' || origin.hostname === '127.0.0.1';
  if (!loopback) return null; // a real CDN origin is a deliberate build
  if (Number(origin.port || 80) === Number(port)) return null;
  return (
    `WARNING: ${DIR} was built for audio on ${origin.origin} but this server is on port ${port}. ` +
    `Every track will fail to load and the Play button will do nothing. ` +
    `Rebuild with \`npm run build\` (or set PUBLIC_AUDIO_ORIGIN) and reload.`
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`serving ${DIR} on http://127.0.0.1:${PORT}`);
    try {
      const index = join(ROOT, 'index.html');
      if (existsSync(index)) {
        const warning = audioOriginWarning(readFileSync(index, 'utf8'), PORT);
        if (warning) console.log(warning);
      }
    } catch {
      // A tree without an index.html is the caller's problem, not the server's.
    }
  });
}
