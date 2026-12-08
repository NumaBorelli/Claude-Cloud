// Print files: signed, expiring, order-bound links; chunked KV storage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileResponse, orderAllowsFile, signFileUrl, verifyFileUrl } from '../src/files.js';
import { handleRequest } from '../src/index.js';
import { createStore } from '../src/store.js';
import { NO_SQLITE, NOW, SECRETS, baseEnv, createD1, createKv, putChunkedFile, silenceLogs } from './helpers.mjs';

silenceLogs();
const secret = SECRETS.FILE_URL_SECRET;
const base = 'https://orders.example.workers.dev';
const file = 'eiger-moench-jungfrau-contour_50x70.png';
const ref = 'niton-1a2b3c4d';
const sign = (over = {}) => signFileUrl({ base, secret, orderRef: ref, file, exp: NOW + 86400, ...over });

test('a signed link verifies only for its order, file and lifetime', async () => {
  const url = new URL(await sign());
  assert.equal(url.pathname, `/f/${ref}/${file}`);
  assert.deepEqual(await verifyFileUrl(url, secret, NOW), { ok: true, orderRef: ref, file });
  const reason = async (u, s = secret, now = NOW) => (await verifyFileUrl(new URL(u), s, now)).reason;
  assert.equal(await reason(url.href, secret, NOW + 86401), 'expired');
  assert.equal(await reason(url.href.replace(ref, 'niton-99999999')), 'bad_signature', 'another order');
  assert.equal(await reason(url.href.replace(file, 'pilatus-contour_50x70.png')), 'bad_signature', 'another file');
  assert.equal(await reason(url.href.replace(/e=\d+/, `e=${NOW + 999999}`)), 'bad_signature', 'extended expiry');
  assert.equal(await reason(url.href, 'another-secret-another-secret-0000'), 'bad_signature');
  assert.equal(await reason(url.href.replace(/s=[^&]+/, 's=')), 'bad_params');
  assert.equal(await reason(`${base}/f/${ref}/../secret.png?e=1&s=x`), 'bad_path');
  assert.equal(await reason(`${base}/f/${ref}/${file}/x?e=1&s=x`), 'bad_path');
  assert.equal(await reason(url.href, 'short'), 'not_configured');
  await assert.rejects(signFileUrl({ base, secret: 'short', orderRef: ref, file, exp: NOW }), /file_secret_missing/);
  await assert.rejects(signFileUrl({ base, secret, orderRef: ref, file: '../x.png', exp: NOW }), /bad_file_ref/);
});

test('only open orders that contain the file may download it', () => {
  const order = (status, lines = [{ print_file: file }]) => ({ status, lines: JSON.stringify(lines) });
  for (const s of ['paid', 'draft_created', 'awaiting_owner', 'in_production']) assert.equal(orderAllowsFile(order(s), file), true, s);
  for (const s of ['pending_payment', 'shipped', 'delivered', 'failed', 'cancelled', 'refunded']) assert.equal(orderAllowsFile(order(s), file), false, s);
  assert.equal(orderAllowsFile(order('paid', [{ print_file: 'other.png' }]), file), false);
  assert.equal(orderAllowsFile({ status: 'paid', lines: 'not json' }, file), false);
  assert.equal(orderAllowsFile(null, file), false);
});

test('a chunked file streams back byte for byte with private, no-store headers', async () => {
  const bytes = Uint8Array.from({ length: 2500 }, (_, i) => i % 251);
  const kv = createKv();
  putChunkedFile(kv, file, bytes, 1000); // 3 chunks
  const res = await fileResponse(kv, file);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Content-Type'), 'image/png');
  assert.equal(res.headers.get('Content-Length'), '2500');
  assert.equal(res.headers.get('Cache-Control'), 'private, no-store');
  assert.equal(res.headers.get('X-Robots-Tag'), 'noindex, nofollow');
  assert.deepEqual(new Uint8Array(await res.arrayBuffer()), bytes);
  const head = await fileResponse(kv, file, { head: true });
  assert.equal(head.body, null);
  assert.equal(await fileResponse(kv, 'missing.png'), null);
  kv.map.delete(`file:${file}:0`);
  assert.equal(await fileResponse(kv, file), null, 'meta without chunk 0 is treated as missing');
  kv.map.set(`file:${file}:0`, bytes.subarray(0, 1000));
  kv.map.delete(`file:${file}:2`);
  await assert.rejects((await fileResponse(kv, file)).arrayBuffer(), 'a missing later chunk breaks the download instead of truncating it silently');
});

test('the /f route checks signature, order state and file, and counts downloads', { skip: NO_SQLITE }, async () => {
  const d1 = createD1();
  const store = createStore(d1);
  await store.insertOrder({ order_ref: ref, store: 'niton', livemode: false, stripe_session_id: 'cs_1', status: 'paid', lines: JSON.stringify([{ id: 'x', print_file: file }]), supplier: 'gelato' }, NOW);
  const kv = createKv();
  const bytes = new TextEncoder().encode('PNG-BYTES');
  putChunkedFile(kv, file, bytes, 4);
  const env = baseEnv({ DB: d1, PRINT_FILES: kv });
  const get = async (url, method = 'GET', now = NOW) => handleRequest(new Request(url, { method }), env, { now });
  const url = await sign();
  const ok = await get(url);
  assert.equal(ok.status, 200);
  assert.equal(await ok.text(), 'PNG-BYTES');
  assert.equal((await get(url, 'HEAD')).status, 200);
  let row = await store.getOrder(ref);
  assert.equal(row.file_fetches, 1, 'HEAD is not counted');
  assert.equal(row.first_file_fetch_at, NOW);
  await get(url, 'GET', NOW + 50);
  row = await store.getOrder(ref);
  assert.equal(row.file_fetches, 2);
  assert.equal(row.first_file_fetch_at, NOW);
  assert.equal((await get(url, 'GET', NOW + 86401)).status, 410);
  assert.equal((await get(url.replace(/s=[^&]+/, 's=AAAA'))).status, 404);
  assert.equal((await get(url, 'POST')).status, 405);
  const otherFile = await sign({ file: 'pilatus-contour_50x70.png' });
  assert.equal((await get(otherFile)).status, 404, 'validly signed, but not a file of this order');
  await store.transition(ref, 'refunded', { source: 'stripe', now: NOW });
  assert.equal((await get(url)).status, 404, 'revoked by the refund');
  assert.equal((await handleRequest(new Request(url), baseEnv({ DB: d1 }), { now: NOW })).status, 404, 'closed order: no file store needed to refuse');
});
