#!/usr/bin/env node
// Tiny static server for _site/, mounted under BASE_PREFIX like GitHub Pages.
//
//   node scripts/serve-site.mjs [--port 4322] [--dir _site] [--host 127.0.0.1]
//   then open http://127.0.0.1:4322/<BASE_PREFIX>/
//
// Listens on the loopback interface only (security review S18): _site may have
// been built with a local OPERATOR_JSON. Pass --host 0.0.0.0 only to test from
// another device on a network you trust.
//
// Behaves like GitHub Pages for what matters locally: dir/ -> dir/index.html,
// dir -> 301 dir/, unknown paths -> 404 with _site/404.html. Local use only.

import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { normalizePrefix } from '../packages/commerce/src/paths.js';
import { ROOT, log } from './lib/common.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const SITE = join(ROOT, opt('--dir', '_site'));
const port = Number(opt('--port', process.env.PORT || 4322));
const host = opt('--host', '127.0.0.1');
const info = existsSync(join(SITE, 'build.json')) ? JSON.parse(readFileSync(join(SITE, 'build.json'), 'utf8')) : {};
const prefix = normalizePrefix(info.base_prefix ?? process.env.BASE_PREFIX);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function send(res, status, file) {
  res.writeHead(status, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(file).pipe(res);
}

function notFound(res) {
  const page = join(SITE, '404.html');
  if (existsSync(page)) return send(res, 404, page);
  res.writeHead(404, { 'content-type': 'text/plain' });
  res.end('404');
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let path = decodeURIComponent(url.pathname);
  if (prefix) {
    if (path === prefix) {
      res.writeHead(301, { location: `${prefix}/` });
      return res.end();
    }
    if (!path.startsWith(`${prefix}/`)) return notFound(res);
    path = path.slice(prefix.length);
  }
  const file = normalize(join(SITE, path));
  if (!file.startsWith(SITE + sep) && file !== SITE) return notFound(res);
  if (existsSync(file) && statSync(file).isDirectory()) {
    if (!path.endsWith('/')) {
      res.writeHead(301, { location: `${prefix}${path}/${url.search}` });
      return res.end();
    }
    const index = join(file, 'index.html');
    return existsSync(index) ? send(res, 200, index) : notFound(res);
  }
  if (existsSync(file)) return send(res, 200, file);
  return notFound(res);
}).listen(port, host, () => {
  log.info(`Serving ${SITE} at http://${host.includes(':') ? `[${host}]` : host}:${port}${prefix}/`);
});
