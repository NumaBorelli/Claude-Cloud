// End to end through handleRequest: Stripe event -> D1 (node:sqlite, real
// migration) -> Gelato API mock. No network, no accounts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FULFILMENT } from '../src/fulfilment-map.js';
import { handleRequest } from '../src/index.js';
import { syncOrders } from '../src/orders.js';
import { createStore } from '../src/store.js';
import {
  NO_SQLITE,
  NOW,
  PERSON,
  PII,
  SECRETS,
  baseEnv,
  captureLogs,
  createD1,
  createKv,
  dumpD1,
  event,
  gelatoMock,
  session,
  stripeRequest,
  silenceLogs,
} from './helpers.mjs';

silenceLogs();

const skip = NO_SQLITE;
const REAL = structuredClone(FULFILMENT);
/** Test-only stand-ins for the product UIDs that are still null in the catalog (never real identifiers). */
const fakeUid = (item, variant) => `TEST-NOT-A-REAL-UID-${item}-${variant}`;
function useFakeUids() {
  for (const [id, item] of Object.entries(FULFILMENT.niton.items)) for (const [vid, v] of Object.entries(item.variants)) v.product_uid = fakeUid(id, vid);
}
function useRealUids() {
  for (const [id, item] of Object.entries(FULFILMENT.niton.items)) for (const [vid, v] of Object.entries(item.variants)) v.product_uid = REAL.niton.items[id].variants[vid].product_uid;
}

const draftRoutes = (over = {}) => ({
  'POST /v4/orders': () => Response.json({ id: 'g-1', fulfillmentStatus: 'draft' }),
  'POST /v4/orders:search': () => Response.json({ orders: [] }),
  'PATCH /v4/orders/g-1': () => Response.json({ id: 'g-1', fulfillmentStatus: 'created' }),
  ...over,
});

function world({ env = {}, routes = draftRoutes() } = {}) {
  const d1 = createD1();
  const kv = createKv();
  const gelato = gelatoMock(routes);
  const e = baseEnv({ DB: d1, PRINT_FILES: kv, ...env });
  const send = async (req, now = NOW) => {
    const res = await handleRequest(req, e, { fetch: gelato.fetch, now, sleep: async () => {} });
    return { status: res.status, body: await res.json() };
  };
  const order = (ref = 'niton-1a2b3c4d') => {
    const row = d1.sqlite.prepare('SELECT * FROM orders WHERE order_ref = ?').get(ref);
    return row ? { ...row } : null;
  };
  const history = (ref = 'niton-1a2b3c4d') => d1.sqlite.prepare('SELECT from_status, to_status FROM order_events WHERE order_ref = ? ORDER BY id').all(ref).map((r) => `${r.from_status ?? '-'}>${r.to_status}`);
  const posts = () => gelato.calls.filter((c) => c.key === 'POST /v4/orders');
  return { d1, kv, gelato, env: e, send, order, history, posts };
}
const liveSession = (over = {}) => session({ id: 'cs_live_a1', livemode: true, payment_intent: 'pi_live_1', ...over });

test('a paid Checkout Session becomes exactly one Gelato draft that waits for the owner', { skip }, async () => {
  useFakeUids();
  const w = world();
  const res = await w.send(stripeRequest(event('checkout.session.completed', session())));
  assert.deepEqual(res, { status: 200, body: { received: true, result: 'draft_awaiting_owner' } });
  assert.equal(w.posts().length, 1);
  const call = w.posts()[0];
  assert.equal(call.url, 'https://order.gelatoapis.com/v4/orders');
  assert.equal(call.headers['X-API-KEY'], SECRETS.GELATO_TEST_API_KEY, 'test mode uses the sandbox key');
  assert.equal(call.body.orderType, 'draft');
  assert.equal(call.body.orderReferenceId, 'niton-1a2b3c4d');
  assert.equal(call.body.currency, 'CHF');
  assert.equal(call.body.items[0].productUid, fakeUid('hoehenlinien-eiger-moench-jungfrau', '50x70-papier'));
  const url = new URL(call.body.items[0].files[0].url);
  assert.equal(url.origin + url.pathname, 'https://orders.example.workers.dev/f/niton-1a2b3c4d/eiger-moench-jungfrau-contour_50x70.png');
  assert.equal(Number(url.searchParams.get('e')), NOW + 30 * 86400);
  assert.equal(call.body.shippingAddress.addressLine1, PERSON.line1, 'the address goes to Gelato (from the signed event)');
  const row = w.order();
  assert.equal(row.status, 'awaiting_owner');
  assert.equal(row.gelato_order_id, 'g-1');
  assert.equal(row.gelato_status, 'draft');
  assert.equal(row.amount_check, 'ok');
  assert.equal(row.livemode, 0);
  assert.equal(row.lock_until, null);
  assert.deepEqual(w.history(), ['->paid', 'paid>awaiting_owner']);
  assert.equal(w.d1.sqlite.prepare('SELECT COUNT(*) AS n FROM stripe_events').get().n, 1);
});

test('idempotency: the same event, a re-signed retry and another event for the session create nothing new', { skip }, async () => {
  useFakeUids();
  const w = world();
  const evt = event('checkout.session.completed', session());
  await w.send(stripeRequest(evt));
  assert.equal((await w.send(stripeRequest(evt))).body.result, 'duplicate_event');
  assert.equal((await w.send(stripeRequest(evt, { t: NOW + 60 }), NOW + 60)).body.result, 'duplicate_event', 'Stripe retries carry a new signature');
  const again = event('checkout.session.async_payment_succeeded', session(), { id: 'evt_other' });
  assert.equal((await w.send(stripeRequest(again))).body.result, 'supplier_order_exists');
  assert.equal(w.posts().length, 1);
});

test('concurrent deliveries of one event create one Gelato order', { skip }, async () => {
  useFakeUids();
  const w = world();
  const evt = event('checkout.session.completed', session());
  const results = await Promise.all([w.send(stripeRequest(evt)), w.send(stripeRequest(evt)), w.send(stripeRequest(evt))]);
  assert.equal(w.posts().length, 1);
  assert.ok(results.some((r) => r.status === 200));
  for (const r of results) assert.ok(r.status === 200 || (r.status === 500 && r.body.code === 'locked'), JSON.stringify(r));
});

test('delayed payment methods: nothing is ordered until the payment succeeds', { skip }, async () => {
  useFakeUids();
  const w = world();
  const pending = session({ payment_status: 'unpaid' });
  assert.equal((await w.send(stripeRequest(event('checkout.session.completed', pending)))).body.result, 'pending_payment');
  assert.equal(w.posts().length, 0);
  assert.equal(w.order().status, 'pending_payment');
  const ok = await w.send(stripeRequest(event('checkout.session.async_payment_succeeded', session())));
  assert.equal(ok.body.result, 'draft_awaiting_owner');
  assert.deepEqual(w.history(), ['->pending_payment', 'pending_payment>paid', 'paid>awaiting_owner']);

  const w2 = world();
  await w2.send(stripeRequest(event('checkout.session.completed', pending)));
  assert.equal((await w2.send(stripeRequest(event('checkout.session.async_payment_failed', pending)))).body.result, 'payment_failed');
  assert.equal(w2.order().status, 'failed');
  assert.equal(w2.posts().length, 0);

  // out of order: success first, then the (older) completed snapshot with "unpaid"
  const w3 = world();
  await w3.send(stripeRequest(event('checkout.session.async_payment_succeeded', session())));
  await w3.send(stripeRequest(event('checkout.session.completed', pending)));
  assert.equal(w3.order().status, 'awaiting_owner');
  assert.equal(w3.posts().length, 1);
});

test('Gelato 5xx: Stripe is asked to retry, and the retry looks the order up before creating it', { skip }, async () => {
  useFakeUids();
  for (const createdAnyway of [true, false]) {
    let posts = 0;
    const w = world({
      routes: draftRoutes({
        'POST /v4/orders': () => (++posts === 1 ? new Response('', { status: 503 }) : Response.json({ id: 'g-1', fulfillmentStatus: 'draft' })),
        'POST /v4/orders:search': () => Response.json({ orders: createdAnyway ? [{ id: 'g-1', orderReferenceId: 'niton-1a2b3c4d', fulfillmentStatus: 'draft' }] : [] }),
      }),
    });
    const evt = event('checkout.session.completed', session());
    const first = await w.send(stripeRequest(evt));
    assert.deepEqual(first, { status: 500, body: { error: 'temporary', code: 'gelato_503' } });
    let row = w.order();
    assert.equal(row.status, 'paid');
    assert.equal(row.last_error, 'gelato_503');
    assert.equal(row.lock_until, null, 'lock released');
    assert.equal(w.d1.sqlite.prepare('SELECT COUNT(*) AS n FROM stripe_events').get().n, 0, 'not marked as handled');
    const second = await w.send(stripeRequest(evt, { t: NOW + 600 }), NOW + 600);
    assert.equal(second.status, 200);
    assert.equal(w.gelato.calls.filter((c) => c.key === 'POST /v4/orders:search').length, 1);
    assert.equal(w.posts().length, createdAnyway ? 1 : 2, createdAnyway ? 'found, not re-created' : 'not found, created');
    row = w.order();
    assert.equal(row.gelato_order_id, 'g-1');
    assert.equal(row.status, 'awaiting_owner');
    assert.equal(row.gelato_attempts, 2);
  }
});

test('network errors and bad keys are retried by Stripe; a rejected order is failed for the owner', { skip }, async () => {
  useFakeUids();
  const net = world({ routes: draftRoutes({ 'POST /v4/orders': () => Promise.reject(new TypeError('fetch failed')) }) });
  assert.deepEqual((await net.send(stripeRequest(event('checkout.session.completed', session())))).body, { error: 'temporary', code: 'gelato_network' });

  const auth = world({ routes: draftRoutes({ 'POST /v4/orders': () => new Response('', { status: 401 }) }) });
  const a = await auth.send(stripeRequest(event('checkout.session.completed', session())));
  assert.equal(a.status, 500);
  assert.equal(auth.order().status, 'paid');

  const bad = world({ routes: draftRoutes({ 'POST /v4/orders': () => Response.json({ message: `bad address ${PERSON.line1}` }, { status: 400 }) }) });
  const evt = event('checkout.session.completed', session());
  const r = await bad.send(stripeRequest(evt));
  assert.deepEqual(r, { status: 200, body: { received: true, result: 'supplier_rejected' } });
  const row = bad.order();
  assert.equal(row.status, 'failed');
  assert.equal(row.last_error, 'gelato_rejected_400');
  assert.equal((await bad.send(stripeRequest(evt))).body.result, 'duplicate_event');
  assert.equal((await bad.send(stripeRequest(event('checkout.session.async_payment_succeeded', session(), { id: 'evt_x' })))).body.result, 'status_failed');
  assert.equal(bad.posts().length, 1);

  const noAddress = world();
  const s = session({ collected_information: { shipping_details: { name: PERSON.name, address: { country: 'CH' } } } });
  assert.equal((await noAddress.send(stripeRequest(event('checkout.session.completed', s)))).body.result, 'supplier_rejected');
  assert.equal(noAddress.order().last_error, 'address_incomplete');
  assert.equal(noAddress.posts().length, 0);
});

test('auto-confirm is off by default, and on only for clean live orders', { skip }, async () => {
  useFakeUids();
  // default: never PATCH
  const off = world({ env: {} });
  await off.send(stripeRequest(event('checkout.session.completed', liveSession())));
  assert.equal(off.gelato.calls.filter((c) => c.key.startsWith('PATCH')).length, 0);
  assert.equal(off.order().status, 'awaiting_owner');
  assert.equal(off.posts()[0].headers['X-API-KEY'], SECRETS.GELATO_API_KEY, 'live mode uses the live key');

  const on = world({ env: { GELATO_AUTO_CONFIRM: '1' } });
  assert.equal((await on.send(stripeRequest(event('checkout.session.completed', liveSession())))).body.result, 'order_confirmed');
  assert.deepEqual(on.gelato.calls.find((c) => c.key === 'PATCH /v4/orders/g-1').body, { orderType: 'order' });
  assert.equal(on.order().status, 'in_production');
  assert.deepEqual(on.history(), ['->paid', 'paid>draft_created', 'draft_created>in_production']);

  for (const [name, s] of [
    ['test mode', session()],
    ['amount mismatch', liveSession({ amount_subtotal: 100 })],
    ['country outside ships_to', liveSession({ collected_information: { shipping_details: { name: PERSON.name, address: { line1: 'Weg 1', city: 'Berlin', postal_code: '10115', country: 'DE' } } } })],
  ]) {
    const w = world({ env: { GELATO_AUTO_CONFIRM: '1' } });
    assert.equal((await w.send(stripeRequest(event('checkout.session.completed', s)))).body.result, 'draft_awaiting_owner', name);
    assert.equal(w.gelato.calls.filter((c) => c.key.startsWith('PATCH')).length, 0, name);
  }
});

test('a failed auto-confirm stays a draft and the cron job confirms it later', { skip }, async () => {
  useFakeUids();
  let up = false;
  const w = world({
    env: { GELATO_AUTO_CONFIRM: '1' },
    routes: draftRoutes({ 'PATCH /v4/orders/g-1': () => (up ? Response.json({ fulfillmentStatus: 'created' }) : new Response('', { status: 502 })) }),
  });
  assert.equal((await w.send(stripeRequest(event('checkout.session.completed', liveSession())))).body.result, 'draft_created_confirm_pending');
  assert.equal(w.order().status, 'draft_created');
  assert.equal(w.order().last_error, 'confirm_gelato_502');
  up = true;
  await syncOrders({ env: w.env, store: createStore(w.d1), now: NOW + 3600, fetch: w.gelato.fetch, sleep: async () => {} });
  assert.equal(w.order().status, 'in_production');
  // switch turned off meanwhile: a pending draft goes to the owner instead
  const w2 = world({ env: { GELATO_AUTO_CONFIRM: '1' }, routes: draftRoutes({ 'PATCH /v4/orders/g-1': () => new Response('', { status: 502 }) }) });
  await w2.send(stripeRequest(event('checkout.session.completed', liveSession())));
  await syncOrders({ env: { ...w2.env, GELATO_AUTO_CONFIRM: '0' }, store: createStore(w2.d1), now: NOW + 3600, fetch: w2.gelato.fetch, sleep: async () => {} });
  assert.equal(w2.order().status, 'awaiting_owner');
});

test('endpoint, mode and secret checks', { skip }, async () => {
  useFakeUids();
  const w = world();
  const live = event('checkout.session.completed', liveSession());
  assert.equal((await w.send(stripeRequest(live, { mode: 'test' }))).status, 400, 'live event on the test endpoint');
  assert.equal((await w.send(stripeRequest(event('checkout.session.completed', session()), { mode: 'live', secret: SECRETS.STRIPE_WEBHOOK_SECRET }))).status, 400, 'test event on the live endpoint');
  assert.equal((await w.send(stripeRequest(live, { secret: SECRETS.STRIPE_TEST_WEBHOOK_SECRET }))).status, 400, 'signed with the wrong secret');
  assert.equal((await w.send(stripeRequest(live, { t: NOW - 3600 }))).status, 400, 'replayed old event');
  assert.equal(w.posts().length, 0);
  const noSecret = world({ env: { STRIPE_TEST_WEBHOOK_SECRET: undefined } });
  assert.equal((await noSecret.send(stripeRequest(event('checkout.session.completed', session())))).status, 500);
  const same = world({ env: { STRIPE_WEBHOOK_SECRET: SECRETS.STRIPE_TEST_WEBHOOK_SECRET } });
  assert.equal((await same.send(stripeRequest(event('checkout.session.completed', session())))).status, 500, 'test and live share a secret');
  const sameKey = world({ env: { GELATO_API_KEY: SECRETS.GELATO_TEST_API_KEY } });
  assert.equal((await sameKey.send(stripeRequest(event('checkout.session.completed', session())))).status, 500, 'test and live share a Gelato key');
  const env = baseEnv({ DB: createD1() });
  assert.equal((await handleRequest(new Request('https://w.example/stripe/webhook/test'), env)).status, 405);
  assert.equal((await handleRequest(new Request('https://w.example/'), env)).status, 404);
  assert.equal((await handleRequest(new Request('https://w.example/stripe/webhook/prod', { method: 'POST' }), env)).status, 404);
  const garbage = 'not json';
  const req = stripeRequest({ livemode: false }, { header: undefined });
  const signed = new Request(req.url, { method: 'POST', headers: { 'Stripe-Signature': (await import('./helpers.mjs')).stripeSignature(garbage, SECRETS.STRIPE_TEST_WEBHOOK_SECRET, NOW) }, body: garbage });
  assert.equal((await handleRequest(signed, env, { now: NOW })).status, 400);
  const big = new Request(req.url, { method: 'POST', headers: { 'Content-Length': String(300 * 1024) }, body: 'x'.repeat(300 * 1024) });
  assert.equal((await handleRequest(big, env, { now: NOW })).status, 413);
});

test('missing configuration: Stripe retries for the live store, test mode can run without Gelato', { skip }, async () => {
  useRealUids();
  const w = world();
  assert.deepEqual((await w.send(stripeRequest(event('checkout.session.completed', session())))).body, { error: 'temporary', code: 'config_missing' });
  assert.equal(w.order().last_error, 'config_missing');
  assert.equal(w.gelato.calls.length, 0, 'product_uid null: Gelato is never called');
  useFakeUids();
  const noTestKey = world({ env: { GELATO_TEST_API_KEY: undefined } });
  assert.equal((await noTestKey.send(stripeRequest(event('checkout.session.completed', session())))).body.result, 'gelato_test_key_not_set');
  assert.equal(noTestKey.gelato.calls.length, 0);
  const noLiveKey = world({ env: { GELATO_API_KEY: undefined } });
  assert.equal((await noLiveKey.send(stripeRequest(event('checkout.session.completed', liveSession())))).status, 500);
  const noFileSecret = world({ env: { FILE_URL_SECRET: 'short' } });
  assert.equal((await noFileSecret.send(stripeRequest(event('checkout.session.completed', session())))).body.code, 'file_secret_missing');
  for (const [md, code] of [
    [{ store: 'niton', lines_parts: '1', lines_0: 'not-in-catalog*1' }, 'unknown_item'],
    [{ store: 'niton', lines_parts: '1', lines_0: 'hoehenlinien-pilatus/99x99*1' }, 'unknown_item'],
    [{ store: 'niton' }, 'lines_missing'],
    [{ store: 'fadenabend', lines_parts: '1', lines_0: 'x*1' }, 'store_not_configured'],
  ]) {
    const x = world();
    const r = await x.send(stripeRequest(event('checkout.session.completed', session({ metadata: md }))));
    assert.equal(r.status, 200, code);
    assert.equal(x.order().last_error, code);
    assert.equal(x.order().status, 'paid', 'recorded for the owner');
    assert.equal(x.gelato.calls.length, 0);
  }
});

test('refunds: a full refund closes the order, a partial one is only recorded', { skip }, async () => {
  useFakeUids();
  const w = world();
  await w.send(stripeRequest(event('checkout.session.completed', session())));
  const charge = { id: 'ch_1', object: 'charge', payment_intent: 'pi_test_123', amount: 5490, amount_refunded: 1000, refunded: false, livemode: false };
  assert.equal((await w.send(stripeRequest(event('charge.refunded', charge, { id: 'evt_r1' })))).body.result, 'partial_refund');
  assert.equal(w.order().status, 'awaiting_owner');
  assert.equal(w.order().amount_refunded, 1000);
  assert.equal((await w.send(stripeRequest(event('charge.refunded', { ...charge, amount_refunded: 5490, refunded: true }, { id: 'evt_r2' })))).body.result, 'refunded');
  assert.equal(w.order().status, 'refunded');
  assert.equal((await w.send(stripeRequest(event('charge.refunded', { ...charge, payment_intent: 'pi_other', refunded: true }, { id: 'evt_r3' })))).body.result, 'unknown_order');
  assert.equal((await w.send(stripeRequest(event('customer.created', { id: 'cus_1' }, { id: 'evt_c' })))).body.result, 'ignored');
});

test('every Niton item and variant maps to its product UID, print file and price', { skip }, async () => {
  useFakeUids();
  const catalog = JSON.parse(readFileSync(new URL('../../../data/catalog/niton.json', import.meta.url), 'utf8'));
  let n = 0;
  for (const item of catalog.items) {
    for (const v of item.variants) {
      const ref = `niton-${String(++n).padStart(8, '0')}`;
      const w = world();
      const s = session({
        id: `cs_test_${n}`,
        client_reference_id: ref,
        amount_subtotal: Math.round(v.price * 100) * 2,
        metadata: { store: 'niton', lines_parts: '1', lines_0: `${item.id}/${v.id}*2` },
      });
      const r = await w.send(stripeRequest(event('checkout.session.completed', s, { id: `evt_${n}` })));
      assert.equal(r.status, 200, `${item.id}/${v.id}`);
      const body = w.posts()[0].body;
      assert.equal(body.items.length, 1);
      assert.equal(body.items[0].productUid, fakeUid(item.id, v.id));
      assert.equal(body.items[0].quantity, 2);
      assert.equal(body.items[0].itemReferenceId, `${ref}-1`);
      assert.equal(new URL(body.items[0].files[0].url).pathname, `/f/${ref}/${item.fulfilment.variants[v.id].print_file}`);
      assert.equal(w.order(ref).amount_check, 'ok', `${item.id}/${v.id} price`);
    }
  }
  assert.ok(n >= 14, 'all Niton variants');
  // a multi-line order: one Gelato item per line, references numbered
  const w = world();
  const s = session({ amount_subtotal: 5490 + 3490 * 3, metadata: { store: 'niton', lines_parts: '1', lines_0: 'seetiefen-thunersee/50x70*1,relief-berner-oberland/30x40*3' } });
  await w.send(stripeRequest(event('checkout.session.completed', s)));
  const items = w.posts()[0].body.items;
  assert.deepEqual(items.map((i) => [i.itemReferenceId, i.quantity]), [['niton-1a2b3c4d-1', 1], ['niton-1a2b3c4d-2', 3]]);
  assert.equal(w.order().amount_check, 'ok');
});

test('no personal data in logs, in the order store or in responses', { skip }, async () => {
  useFakeUids();
  const bodies = [];
  const { lines } = await captureLogs(async () => {
    const ok = world();
    bodies.push(await ok.send(stripeRequest(event('checkout.session.completed', session()))));
    bodies.push(await ok.send(stripeRequest(event('charge.refunded', { id: 'ch_1', payment_intent: 'pi_test_123', refunded: true, amount_refunded: 5490, livemode: false }, { id: 'evt_r' }))));
    const rejected = world({ routes: draftRoutes({ 'POST /v4/orders': () => Response.json({ message: `Address ${PERSON.line1} ${PERSON.city} invalid for ${PERSON.email}` }, { status: 422 }) }) });
    bodies.push(await rejected.send(stripeRequest(event('checkout.session.completed', session()))));
    const flaky = world({ routes: draftRoutes({ 'POST /v4/orders': () => Promise.reject(new Error(`socket closed ${PERSON.phone}`)) }) });
    bodies.push(await flaky.send(stripeRequest(event('checkout.session.completed', session()))));
    const badSig = world();
    bodies.push(await badSig.send(stripeRequest(event('checkout.session.completed', session()), { secret: 'whsec_wrong' })));
    for (const w of [ok, rejected, flaky]) {
      const dump = dumpD1(w.d1);
      for (const p of PII) assert.ok(!dump.includes(p), `D1 contains ${p}`);
    }
  });
  assert.ok(lines.length >= 8, 'the flows did log');
  const text = lines.join('\n') + JSON.stringify(bodies);
  for (const p of PII) assert.ok(!text.includes(p), `logs or responses contain ${p}`);
  for (const l of lines) assert.doesNotThrow(() => JSON.parse(l), 'every log line is structured JSON');
});
