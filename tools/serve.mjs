#!/usr/bin/env node
// Zero-dependency static server for a built tree: `node tools/serve.mjs [dir] [port]`
// (defaults: portal/dist on 127.0.0.1:4321). Use it for a preview, an e2e run or a
// Lighthouse pass; it is not a production server and sets no cache headers.
//
// Path containment is done by path arithmetic, not string prefix: a request for
// /../portal/dist-copy/x must not resolve inside a sibling directory whose name
// happens to share the prefix.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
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

const server = createServer(async (req, res) => {
  let path;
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

  res.writeHead(status, {
    'content-type': MIME[extname(file)] ?? 'application/octet-stream',
    'cache-control': status === 200 ? 'public, max-age=0, must-revalidate' : 'no-store',
    'x-content-type-options': 'nosniff',
  });
  res.end(body);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`serving ${DIR} on http://127.0.0.1:${PORT}`);
});
