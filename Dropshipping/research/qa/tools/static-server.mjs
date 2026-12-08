// Minimal static server for an ABSOLUTE site folder mounted under a prefix,
// behaving like scripts/serve-site.mjs (dir/ -> index.html, dir -> 301, 404.html).
// Lets the QA tools test a private snapshot instead of the shared _site/,
// which other agents may rebuild at any time.

import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

/**
 * @param {string} site  absolute folder (e.g. a copy of _site)
 * @param {number} port
 * @returns {Promise<{prefix: string, close: () => void}>}
 */
export function serveSite(site, port) {
  const info = existsSync(join(site, 'build.json')) ? JSON.parse(readFileSync(join(site, 'build.json'), 'utf8')) : {};
  const prefix = String(info.base_prefix ?? '').replace(/\/+$/, '');
  const root = normalize(site);
  const send = (res, status, file) => {
    res.writeHead(status, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    createReadStream(file).pipe(res);
  };
  const notFound = (res) => (existsSync(join(root, '404.html')) ? send(res, 404, join(root, '404.html')) : (res.writeHead(404), res.end('404')));
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let path = decodeURIComponent(url.pathname);
    if (prefix) {
      if (path === prefix) return res.writeHead(301, { location: `${prefix}/` }), res.end();
      if (!path.startsWith(`${prefix}/`)) return notFound(res);
      path = path.slice(prefix.length);
    }
    const file = normalize(join(root, path));
    if (!file.startsWith(root + sep) && file !== root) return notFound(res);
    if (existsSync(file) && statSync(file).isDirectory()) {
      if (!path.endsWith('/')) return res.writeHead(301, { location: `${prefix}${path}/${url.search}` }), res.end();
      return existsSync(join(file, 'index.html')) ? send(res, 200, join(file, 'index.html')) : notFound(res);
    }
    return existsSync(file) ? send(res, 200, file) : notFound(res);
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ prefix, close: () => server.close() })));
}
