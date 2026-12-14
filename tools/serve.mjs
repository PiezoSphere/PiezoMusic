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
import { basename, extname, isAbsolute, join, relative, resolve } from 'node:path';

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

server.listen(PORT, '127.0.0.1', () => {
  console.log(`serving ${DIR} on http://127.0.0.1:${PORT}`);
});
