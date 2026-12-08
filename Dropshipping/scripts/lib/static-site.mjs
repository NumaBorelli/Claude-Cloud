// Request handler of the local static server (scripts/serve-site.mjs), kept
// separate so it can be tested without binding a port.
//
// Behaves like GitHub Pages for what matters locally: dir/ -> dir/index.html,
// dir -> 301 dir/, unknown paths -> 404 with <site>/404.html. A path that is not
// valid percent-encoding (e.g. /%E0%A4%A) gets 400 instead of crashing the
// server, and no request can read a file outside <site>.

import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';

export const TYPES = Object.freeze({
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
});

/**
 * @param {string} pathname  URL pathname, still percent-encoded
 * @returns {string|null} decoded path, or null when it is not valid percent-encoding or holds a NUL byte
 */
export function decodePath(pathname) {
  let path;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  return path.includes('\0') ? null : path;
}

/**
 * @param {{site: string, prefix?: string}} opts  site: directory to serve; prefix: normalized base prefix ('' or '/x')
 * @returns {(req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => void}
 */
export function createSiteHandler({ site, prefix = '' }) {
  const SITE = resolve(site);

  function send(res, status, file) {
    res.writeHead(status, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    createReadStream(file).pipe(res);
  }

  function plain(res, status, text) {
    res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
    res.end(text);
  }

  function notFound(res) {
    const page = join(SITE, '404.html');
    if (existsSync(page)) return send(res, 404, page);
    return plain(res, 404, '404');
  }

  return (req, res) => {
    let url;
    try {
      url = new URL(req.url ?? '/', 'http://localhost');
    } catch {
      return plain(res, 400, '400 Bad Request');
    }
    let path = decodePath(url.pathname);
    if (path === null) return plain(res, 400, '400 Bad Request: malformed URL encoding');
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
        // the still-encoded pathname: decoded characters may not be valid in a header
        res.writeHead(301, { location: `${url.pathname}/${url.search}` });
        return res.end();
      }
      const index = join(file, 'index.html');
      return existsSync(index) ? send(res, 200, index) : notFound(res);
    }
    if (existsSync(file)) return send(res, 200, file);
    return notFound(res);
  };
}
