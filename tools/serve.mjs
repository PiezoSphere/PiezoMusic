#!/usr/bin/env node
// Zero-dependency static server for a built tree: `node tools/serve.mjs [dir] [port]`
// (defaults: portal/dist on 127.0.0.1:4321). Use it for a preview, an e2e run or a
// Lighthouse pass; it is not a production server and sets no cache headers.
//
// Path containment is done by path arithmetic *and* a realpath check: a request
// for /../portal/dist-copy/x must not resolve inside a sibling directory whose
// name happens to share the prefix, and a symlink inside the built tree must not
// escape it either. Both are 403, never a read.
//
// Two conveniences make the file pleasant to drive from a gate:
//   PM_SERVE_TOKEN  when set, `GET /_pm-token` answers with it (and only it), so
//                   tools/lighthouse.mjs can prove the server answering the port
//                   is the one it spawned, not a leftover preview on the same port;
//   a bind failure (EADDRINUSE) is one clean line naming the port and the way out,
//                   instead of an unhandled 'error' event stack trace.
import { createServer } from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { basename, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHeaderBlocks } from './headers.mjs';

const DIR = process.argv[2] ?? 'portal/dist';
const PORT = Number(process.argv[3] ?? process.env.PORT ?? 4321);
const ROOT = resolve(DIR);

/** The env var lighthouse.mjs sets, and the one route this server adds for it. */
export const TOKEN_ENV = 'PM_SERVE_TOKEN';
export const TOKEN_PATH = '/_pm-token';
const TOKEN = (process.env[TOKEN_ENV] ?? '').trim();

/** Global `/*` response headers from the generated `_headers` file, so a local
 *  preview/e2e/Lighthouse run exercises the same CSP and security headers the
 *  edge will apply. Cache-Control stays the preview server's own revalidate
 *  policy; only the global security block is copied. */
function readGlobalHeaders(root) {
  try {
    const block = parseHeaderBlocks(readFileSync(join(root, '_headers'), 'utf8')).find(
      (entry) => entry.pattern === '/*',
    );
    return block?.headers ?? {};
  } catch {
    return {};
  }
}
const GLOBAL_HEADERS = readGlobalHeaders(ROOT);

/** The line printed when the port already belongs to another process. */
export function addressInUseMessage(port, dir) {
  return (
    `serve FAILED: http://127.0.0.1:${port} is already in use by another process, so ${dir} was not served. ` +
    'Stop that process, or pick another port: node tools/serve.mjs <dir> <port>'
  );
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

/**
 * The file a request path may read, or `{ problem }`.
 *
 * Two containment checks run: the arithmetic one (the resolved path stays under
 * root, and no dot-file), then the realpath one (whatever symlink chain the path
 * takes still lands under the real root). A symlink out of the tree is
 * `forbidden`, not a read and not a 404 that leaks whether the target exists.
 *
 * @returns {Promise<{file: string} | {problem: 'forbidden'} | {problem: 'missing', file: string}>}
 */
export async function resolveRequest(root, pathname) {
  const base = resolve(root);
  // Reject any dot-prefixed segment anywhere in the request path, not just the
  // final basename: `/.git/config` and `/.env` must never be served.
  const segments = String(pathname).split(/[\\/]+/);
  if (segments.some((segment) => segment.startsWith('.'))) {
    return { problem: 'forbidden' };
  }
  const file = resolve(base, `.${pathname}`);
  const rel = relative(base, file);
  if (rel.startsWith('..') || isAbsolute(rel) || basename(file).startsWith('.')) {
    return { problem: 'forbidden' };
  }
  let real;
  try {
    real = await realpath(file);
  } catch {
    // Not there (or a dangling symlink): the caller answers 404 with 404.html.
    return { problem: 'missing', file };
  }
  let realBase;
  try {
    realBase = await realpath(base);
  } catch {
    realBase = base;
  }
  const realRel = relative(realBase, real);
  if (
    realRel.startsWith('..') ||
    isAbsolute(realRel) ||
    realRel.split(/[\\/]+/).some((segment) => segment.startsWith('.')) ||
    basename(real).startsWith('.')
  ) {
    return { problem: 'forbidden' };
  }
  return { file: real };
}

/**
 * `bytes=start-end`, `bytes=start-` and `bytes=-suffix` for a file of `size`
 * bytes.
 *
 * Returns `null` for a header that is not a byte range this server understands
 * (RFC 7233 says to ignore it and answer 200), `'unsatisfiable'` for a
 * syntactically valid range that cannot be met (`bytes=999-1000` on a 10-byte
 * file), and `{start, end}` otherwise. The caller answers `unsatisfiable` with
 * 416 and `Content-Range: bytes *&#47;size`, which is what tells a media element
 * to seek instead of truncating.
 *
 * @returns {null | 'unsatisfiable' | {start: number, end: number}}
 */
export function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(String(header ?? '').trim());
  if (!match) return null;
  const [, rawStart, rawEnd] = match;
  if (rawStart === '' && rawEnd === '') return null;
  if (size === 0) return 'unsatisfiable';
  if (rawStart === '') {
    const suffix = Number(rawEnd);
    if (!Number.isFinite(suffix)) return null;
    if (suffix <= 0) return 'unsatisfiable';
    return { start: Math.max(0, size - suffix), end: size - 1 };
  }
  const start = Number(rawStart);
  const end = rawEnd === '' ? size - 1 : Number(rawEnd);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  if (start >= size || start > end) return 'unsatisfiable';
  return { start, end: Math.min(end, size - 1) };
}

const server = createServer(async (req, res) => {
  let path;
  try {
    path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  } catch {
    res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('bad request');
    return;
  }

  // The gate's ownership probe: only this process can answer with its token.
  if (TOKEN && path === TOKEN_PATH) {
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
    res.end(`${TOKEN}\n`);
    return;
  }

  if (path.endsWith('/')) path += 'index.html';

  const resolved = await resolveRequest(ROOT, path);
  if (resolved.problem === 'forbidden') {
    res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('forbidden');
    return;
  }

  let body;
  let status = 200;
  let extra = {};
  let file = resolved.file;
  try {
    body = await readFile(file);
  } catch {
    status = 404;
    file = join(ROOT, '404.html');
    try {
      body = await readFile(file);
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
    if (range === 'unsatisfiable') {
      res.writeHead(416, {
        'content-type': 'text/plain; charset=utf-8',
        'content-range': `bytes */${body.length}`,
        'accept-ranges': 'bytes',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
      });
      res.end();
      return;
    }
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
    ...GLOBAL_HEADERS,
    'content-type': MIME[extname(file)] ?? 'application/octet-stream',
    'cache-control': status < 400 ? 'public, max-age=0, must-revalidate' : 'no-store',
    'x-content-type-options': 'nosniff',
    'accept-ranges': 'bytes',
    ...extra,
  });
  res.end(body);
});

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
  // A bind failure is the gate's second failure mode (after "no Chrome"): one
  // line naming the port and the way out, then exit 1. Without this the http
  // server's 'error' event is unhandled and the gate dies on a stack trace.
  server.on('error', (error) => {
    if (error?.code === 'EADDRINUSE') console.error(addressInUseMessage(PORT, DIR));
    else console.error(`serve FAILED: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  });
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
