// Tests for the local static server handler (scripts/lib/static-site.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSiteHandler, decodePath } from '../lib/static-site.mjs';

/** Serve a temp site on 127.0.0.1 and send raw request paths (no client-side normalization). */
async function withServer(prefix, fn) {
  const root = mkdtempSync(join(tmpdir(), 'static-site-'));
  const site = join(root, '_site');
  mkdirSync(join(site, 'shop'), { recursive: true });
  writeFileSync(join(site, 'index.html'), 'home');
  writeFileSync(join(site, 'shop', 'index.html'), 'shop');
  writeFileSync(join(site, '404.html'), 'not found page');
  writeFileSync(join(root, 'secret.txt'), 'secret');
  const server = createServer(createSiteHandler({ site, prefix }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = /** @type {import('node:net').AddressInfo} */ (server.address());
  const get = (path) =>
    new Promise((resolve, reject) => {
      const req = request({ host: '127.0.0.1', port, path, method: 'GET' }, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (c) => (body += c));
        res.on('end', () => resolve({ status: res.statusCode, location: res.headers.location, body }));
      });
      req.on('error', reject);
      req.end();
    });
  try {
    await fn(get);
  } finally {
    await new Promise((r) => server.close(r));
    rmSync(root, { recursive: true, force: true });
  }
}

test('decodePath rejects malformed percent-encoding and NUL bytes', () => {
  assert.equal(decodePath('/%E0%A4%A'), null);
  assert.equal(decodePath('/%'), null);
  assert.equal(decodePath('/a%00b'), null);
  assert.equal(decodePath('/caf%C3%A9/'), '/café/');
});

test('a malformed URL gets 400 and the server keeps serving', async () => {
  await withServer('', async (get) => {
    const bad = await get('/%E0%A4%A');
    assert.equal(bad.status, 400);
    assert.match(bad.body, /malformed URL encoding/);
    assert.equal((await get('/%')).status, 400);
    assert.equal((await get('/x%00.html')).status, 400);
    const ok = await get('/');
    assert.equal(ok.status, 200);
    assert.equal(ok.body, 'home');
  });
});

test('dir/ serves index.html, dir redirects to dir/, unknown paths get the 404 page', async () => {
  await withServer('', async (get) => {
    assert.deepEqual(await get('/shop/'), { status: 200, location: undefined, body: 'shop' });
    const redirect = await get('/shop?q=1');
    assert.equal(redirect.status, 301);
    assert.equal(redirect.location, '/shop/?q=1');
    const missing = await get('/nope/');
    assert.equal(missing.status, 404);
    assert.equal(missing.body, 'not found page');
  });
});

test('path traversal cannot leave the site directory', async () => {
  await withServer('', async (get) => {
    for (const path of ['/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/%2e%2e%2fsecret.txt', '/shop/..%2f..%2fsecret.txt', '/..%5csecret.txt']) {
      const res = await get(path);
      assert.notEqual(res.body, 'secret', path);
      assert.ok([400, 404].includes(res.status), `${path}: ${res.status}`);
    }
  });
});

test('with a base prefix, only paths under it are served', async () => {
  await withServer('/Claude-Cloud', async (get) => {
    const root = await get('/Claude-Cloud');
    assert.equal(root.status, 301);
    assert.equal(root.location, '/Claude-Cloud/');
    assert.equal((await get('/Claude-Cloud/')).body, 'home');
    assert.equal((await get('/Claude-Cloud/shop/')).body, 'shop');
    assert.equal((await get('/shop/')).status, 404);
    assert.equal((await get('/Claude-Cloud/%E0%A4%A')).status, 400);
    assert.notEqual((await get('/Claude-Cloud/..%2fsecret.txt')).body, 'secret');
  });
});
