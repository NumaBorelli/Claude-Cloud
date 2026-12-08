// State machine, order store, Gelato webhook and the cron status sync.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest } from '../src/index.js';
import { SYNC_BATCH, syncOrders } from '../src/orders.js';
import { STATUSES, canTransition } from '../src/states.js';
import { createStore } from '../src/store.js';
import { NO_SQLITE, NOW, SECRETS, baseEnv, createD1, gelatoMock, gelatoRequest, silenceLogs } from './helpers.mjs';

silenceLogs();
const skip = NO_SQLITE;

test('state machine: forward along the main line, never backwards, closed states stay closed', () => {
  const yes = [
    ['pending_payment', 'paid'],
    ['paid', 'awaiting_owner'],
    ['paid', 'draft_created'],
    ['draft_created', 'in_production'],
    ['draft_created', 'awaiting_owner'],
    ['awaiting_owner', 'in_production'],
    ['awaiting_owner', 'shipped'],
    ['in_production', 'shipped'],
    ['shipped', 'delivered'],
    ['paid', 'in_production'],
    ['shipped', 'failed'],
    ['in_production', 'cancelled'],
    ['delivered', 'refunded'],
    ['failed', 'refunded'],
    ['cancelled', 'refunded'],
    ['pending_payment', 'failed'],
  ];
  const no = [
    ['paid', 'pending_payment'],
    ['shipped', 'in_production'],
    ['delivered', 'shipped'],
    ['awaiting_owner', 'draft_created'],
    ['in_production', 'awaiting_owner'],
    ['delivered', 'failed'],
    ['delivered', 'cancelled'],
    ['refunded', 'paid'],
    ['refunded', 'failed'],
    ['cancelled', 'in_production'],
    ['failed', 'shipped'],
    ['paid', 'paid'],
    ['paid', 'unknown'],
  ];
  for (const [a, b] of yes) assert.equal(canTransition(a, b), true, `${a} -> ${b}`);
  for (const [a, b] of no) assert.equal(canTransition(a, b), false, `${a} -> ${b}`);
  for (const s of STATUSES) if (s !== 'refunded') assert.equal(canTransition(s, 'refunded'), true, `${s} -> refunded`);
});

async function seeded({ status = 'awaiting_owner', ref = 'niton-1a2b3c4d', livemode = false, gelato = 'g-1' } = {}) {
  const d1 = createD1();
  const store = createStore(d1);
  await store.insertOrder({ order_ref: ref, store: 'niton', livemode, stripe_session_id: `cs_${ref}`, status: 'paid', lines: '[]', supplier: 'gelato', amount_check: 'ok' }, NOW);
  if (gelato) await store.update(ref, { gelato_order_id: gelato, gelato_status: 'draft' }, NOW);
  if (status !== 'paid') await store.transition(ref, status, { source: 'worker', now: NOW });
  return { d1, store };
}

test('store: compare-and-set transitions with an audit trail and status timestamps', { skip }, async () => {
  const { store, d1 } = await seeded({ status: 'in_production' });
  assert.deepEqual(await store.transition('niton-1a2b3c4d', 'shipped', { source: 'gelato-webhook', note: 'shipped', now: NOW + 10 }), { changed: true, from: 'in_production' });
  assert.deepEqual(await store.transition('niton-1a2b3c4d', 'in_production', { source: 'gelato-poll', now: NOW + 20 }), { changed: false, from: 'shipped' });
  const row = await store.getOrder('niton-1a2b3c4d');
  assert.equal(row.shipped_at, NOW + 10);
  assert.equal(row.paid_at, NOW);
  const events = d1.sqlite.prepare('SELECT from_status, to_status, source FROM order_events ORDER BY id').all().map((e) => `${e.from_status ?? '-'}>${e.to_status}@${e.source}`);
  assert.deepEqual(events, ['->paid@stripe', 'paid>in_production@worker', 'in_production>shipped@gelato-webhook']);
  assert.deepEqual(await store.transition('nope-0000', 'shipped', { source: 'x' }), { changed: false, from: null });
  // the database refuses statuses outside the list
  assert.throws(() => d1.sqlite.prepare("UPDATE orders SET status = 'lost'").run(), /CHECK/);
  // update() ignores columns outside the allowlist
  assert.equal(await store.update('niton-1a2b3c4d', { status: 'paid', 'x = 1; --': 1 }), 0);
});

test('store: the supplier-order lock is exclusive and expires', { skip }, async () => {
  const { store } = await seeded({ status: 'paid', gelato: null });
  assert.equal(await store.acquireLock('niton-1a2b3c4d', NOW, 90), true);
  assert.equal(await store.acquireLock('niton-1a2b3c4d', NOW + 30, 90), false);
  assert.equal(await store.acquireLock('niton-1a2b3c4d', NOW + 90, 90), true, 'expired lock can be taken over');
  await store.releaseLock('niton-1a2b3c4d');
  await store.update('niton-1a2b3c4d', { gelato_order_id: 'g-1' });
  assert.equal(await store.acquireLock('niton-1a2b3c4d', NOW + 200, 90), false, 'never once a Gelato order exists');
  assert.equal((await store.getOrder('niton-1a2b3c4d')).gelato_attempts, 2);
});

function gelatoEnv(d1, over = {}) {
  return baseEnv({ DB: d1, ...over });
}
const statusBody = (over = {}) => ({
  id: 'os_1',
  event: 'order_status_updated',
  orderId: 'g-1',
  orderReferenceId: 'niton-1a2b3c4d',
  fulfillmentStatus: 'shipped',
  items: [{ itemReferenceId: 'niton-1a2b3c4d-1', fulfillmentStatus: 'shipped', fulfillments: [{ trackingCode: 'TRACK123', trackingUrl: 'https://track.example/TRACK123', shipmentMethodName: 'Post' }] }],
  ...over,
});

test('Gelato webhook: authenticated by the shared header, updates status and tracking', { skip }, async () => {
  const { d1, store } = await seeded({ status: 'in_production' });
  const env = gelatoEnv(d1);
  const send = async (body, opts) => (await handleRequest(gelatoRequest(body, opts), env, { now: NOW + 100 })).status;
  assert.equal(await send(statusBody(), { token: 'wrong' }), 401);
  assert.equal(await send(statusBody(), { mode: 'live' }), 200, 'live endpoint, but a test-mode order: ignored');
  assert.equal((await store.getOrder('niton-1a2b3c4d')).status, 'in_production');
  assert.equal(await send(statusBody()), 200);
  let row = await store.getOrder('niton-1a2b3c4d');
  assert.equal(row.status, 'shipped');
  assert.equal(row.gelato_status, 'shipped');
  assert.deepEqual(JSON.parse(row.tracking), [{ code: 'TRACK123', url: 'https://track.example/TRACK123', carrier: 'Post' }]);
  // stale and repeated updates change nothing
  assert.equal(await send(statusBody({ fulfillmentStatus: 'printed', items: [] })), 200);
  row = await store.getOrder('niton-1a2b3c4d');
  assert.equal(row.status, 'shipped');
  assert.equal(row.gelato_status, 'shipped');
  // an item event adds tracking but does not move the whole order
  await send(statusBody({ event: 'order_item_status_updated', fulfillmentStatus: 'delivered', items: [{ fulfillments: [{ trackingCode: 'TRACK456' }] }] }));
  row = await store.getOrder('niton-1a2b3c4d');
  assert.equal(row.status, 'shipped');
  assert.deepEqual(JSON.parse(row.tracking).map((t) => t.code), ['TRACK123', 'TRACK456']);
  await send(statusBody({ fulfillmentStatus: 'delivered', items: [] }));
  assert.equal((await store.getOrder('niton-1a2b3c4d')).status, 'delivered');
  // another Gelato order id for our reference is ignored
  const other = await seeded({ status: 'in_production' });
  await handleRequest(gelatoRequest(statusBody({ orderId: 'g-999' })), gelatoEnv(other.d1), { now: NOW });
  assert.equal((await other.store.getOrder('niton-1a2b3c4d')).status, 'in_production');
  // unknown references and junk are acknowledged without effect
  assert.equal(await send(statusBody({ orderReferenceId: 'niton-unknown1' })), 200);
  assert.equal(await send({ hello: 'world' }), 200);
  const bad = new Request('https://w.example/gelato/webhook/test', { method: 'POST', headers: { 'x-webhook-token': SECRETS.GELATO_TEST_WEBHOOK_SECRET }, body: '{' });
  assert.equal((await handleRequest(bad, env)).status, 400);
  // a missing or short secret disables the endpoint
  assert.equal((await handleRequest(gelatoRequest(statusBody(), { token: '' }), gelatoEnv(d1, { GELATO_TEST_WEBHOOK_SECRET: '' }))).status, 500);
  // the header name is configurable
  const custom = gelatoRequest(statusBody());
  const req = new Request(custom.url, { method: 'POST', headers: { 'X-Gelato-Auth': SECRETS.GELATO_TEST_WEBHOOK_SECRET }, body: JSON.stringify(statusBody()) });
  assert.equal((await handleRequest(req, gelatoEnv(d1, { GELATO_WEBHOOK_HEADER: 'X-Gelato-Auth' }))).status, 200);
});

test('Gelato webhook: owner confirmation, cancellation and failure', { skip }, async () => {
  for (const [gelatoStatus, expected] of [
    ['created', 'in_production'],
    ['canceled', 'cancelled'],
    ['failed', 'failed'],
    ['pending_approval', 'awaiting_owner'],
    ['brand_new_status', 'awaiting_owner'],
  ]) {
    const { d1, store } = await seeded({ status: 'awaiting_owner' });
    await handleRequest(gelatoRequest(statusBody({ fulfillmentStatus: gelatoStatus, items: [] })), gelatoEnv(d1), { now: NOW });
    const row = await store.getOrder('niton-1a2b3c4d');
    assert.equal(row.status, expected, gelatoStatus);
    assert.equal(row.gelato_status, gelatoStatus, 'raw status recorded');
  }
});

test('cron: polls open Gelato orders in small batches, oldest check first', { skip }, async () => {
  const d1 = createD1();
  const store = createStore(d1);
  for (let i = 0; i < SYNC_BATCH + 2; i++) {
    const ref = `niton-0000000${i}`;
    await store.insertOrder({ order_ref: ref, store: 'niton', livemode: true, stripe_session_id: `cs_${i}`, status: 'paid', lines: '[]', supplier: 'gelato', amount_check: 'ok' }, NOW);
    await store.update(ref, { gelato_order_id: `g-${i}` }, NOW);
    await store.transition(ref, 'awaiting_owner', { source: 'worker', now: NOW });
  }
  const routes = {};
  for (let i = 0; i < SYNC_BATCH + 2; i++) {
    routes[`GET /v4/orders/g-${i}`] = () =>
      Response.json(i === 0 ? { id: 'g-0', fulfillmentStatus: 'shipped', items: [{ fulfillments: [{ trackingCode: 'T0000', trackingUrl: 'https://t.example/T0000' }] }] } : { id: `g-${i}`, fulfillmentStatus: 'draft' });
  }
  const gelato = gelatoMock(routes);
  const env = baseEnv({ DB: d1 });
  assert.equal(await syncOrders({ env, store, now: NOW + 3600, fetch: gelato.fetch, sleep: async () => {} }), SYNC_BATCH);
  assert.equal(gelato.calls.length, SYNC_BATCH);
  assert.equal(gelato.calls[0].headers['X-API-KEY'], SECRETS.GELATO_API_KEY);
  const first = await store.getOrder('niton-00000000');
  assert.equal(first.status, 'shipped');
  assert.equal(JSON.parse(first.tracking)[0].code, 'T0000');
  await syncOrders({ env, store, now: NOW + 7200, fetch: gelato.fetch, sleep: async () => {} });
  const checked = new Set(gelato.calls.map((c) => c.key));
  assert.equal(checked.size, SYNC_BATCH + 2, 'the second run reaches the orders the first run skipped');
  // without a key for that mode, nothing is requested
  const noKey = gelatoMock(routes);
  assert.equal(await syncOrders({ env: baseEnv({ DB: d1, GELATO_API_KEY: '' }), store, now: NOW, fetch: noKey.fetch }), 0);
  assert.equal(noKey.calls.length, 0);
});

test('cron: Gelato errors are logged and skipped; old idempotency records and (opt-in) closed orders are pruned', { skip }, async () => {
  const { d1, store } = await seeded({ status: 'in_production', livemode: true });
  const down = gelatoMock({ 'GET /v4/orders/g-1': () => new Response('', { status: 500 }) });
  await store.recordEvent('evt_old', 'checkout.session.completed', null, NOW - 40 * 86400);
  await store.recordEvent('evt_new', 'checkout.session.completed', null, NOW - 86400);
  await syncOrders({ env: baseEnv({ DB: d1 }), store, now: NOW, fetch: down.fetch, sleep: async () => {} });
  assert.equal((await store.getOrder('niton-1a2b3c4d')).status, 'in_production');
  assert.equal((await store.getOrder('niton-1a2b3c4d')).synced_at, NOW);
  assert.equal(await store.hasEvent('evt_old'), false);
  assert.equal(await store.hasEvent('evt_new'), true);
  // retention is off unless ORDER_RETENTION_DAYS is set (>= 30)
  await store.transition('niton-1a2b3c4d', 'delivered', { source: 'x', now: NOW - 400 * 86400 });
  await syncOrders({ env: baseEnv({ DB: d1, ORDER_RETENTION_DAYS: '' }), store, now: NOW, fetch: down.fetch });
  assert.ok(await store.getOrder('niton-1a2b3c4d'));
  await syncOrders({ env: baseEnv({ DB: d1, ORDER_RETENTION_DAYS: '7' }), store, now: NOW, fetch: down.fetch });
  assert.ok(await store.getOrder('niton-1a2b3c4d'), 'below the 30-day minimum: ignored');
  await syncOrders({ env: baseEnv({ DB: d1, ORDER_RETENTION_DAYS: '365' }), store, now: NOW, fetch: down.fetch });
  assert.equal(await store.getOrder('niton-1a2b3c4d'), null);
  assert.equal(d1.sqlite.prepare('SELECT COUNT(*) AS n FROM order_events').get().n, 0);
});
