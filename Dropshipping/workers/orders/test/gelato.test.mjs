// Gelato client: payload, error classes, retries, status mapping, tracking.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOrderPayload,
  classifyStatus,
  confirmDraft,
  createDraftOrder,
  extractTracking,
  findOrderByReference,
  gelatoRequestWithRetry,
  mapGelatoStatus,
  shippingAddress,
  splitName,
} from '../src/gelato.js';
import { recipientOf } from '../src/stripe.js';
import { PERSON, gelatoMock, session } from './helpers.mjs';

const ctx = (mock) => ({ apiKey: 'gelato-test-key-xxxxxxxx', fetch: mock.fetch, sleep: async () => {} });
const err = async (p) => {
  try {
    await p;
    return null;
  } catch (e) {
    return e;
  }
};

test('the draft payload has the documented fields and nothing else', () => {
  const body = buildOrderPayload({
    orderRef: 'niton-1a2b3c4d',
    currency: 'CHF',
    items: [{ productUid: 'UID-A', fileUrl: 'https://w.example/f/niton-1a2b3c4d/a.png?e=1&s=x', qty: 2 }],
    address: shippingAddress(recipientOf(session())),
  });
  assert.deepEqual(body, {
    orderType: 'draft',
    orderReferenceId: 'niton-1a2b3c4d',
    customerReferenceId: 'niton-1a2b3c4d',
    currency: 'CHF',
    items: [{ itemReferenceId: 'niton-1a2b3c4d-1', productUid: 'UID-A', files: [{ type: 'default', url: 'https://w.example/f/niton-1a2b3c4d/a.png?e=1&s=x' }], quantity: 2 }],
    shippingAddress: {
      firstName: 'Erika',
      lastName: 'Beispielfrau',
      addressLine1: PERSON.line1,
      addressLine2: PERSON.line2,
      city: PERSON.city,
      postCode: PERSON.postal_code,
      country: 'CH',
      email: PERSON.email,
      phone: PERSON.phone,
    },
  });
  const withMethod = buildOrderPayload({ orderRef: 'niton-x1x', currency: null, items: [], address: {}, shipmentMethodUid: 'TEST-METHOD' });
  assert.equal(withMethod.shipmentMethodUid, 'TEST-METHOD');
  assert.equal('currency' in withMethod, false);
});

test('names are split into first and last name; an incomplete address is a permanent error', async () => {
  assert.deepEqual(splitName('Anna Maria Muster'), { firstName: 'Anna Maria', lastName: 'Muster' });
  assert.deepEqual(splitName('  Cher '), { firstName: 'Cher', lastName: 'Cher' });
  assert.deepEqual(splitName(null), { firstName: null, lastName: null });
  for (const over of [{ line1: null }, { city: null }, { postal_code: null }, { country: null }, { name: null }]) {
    const e = await err((async () => shippingAddress({ ...recipientOf(session()), ...over }))());
    assert.equal(e?.code, 'address_incomplete', JSON.stringify(over));
    assert.equal(e.retryable, false);
  }
});

test('HTTP errors are classified; Gelato\'s error text is never kept', async () => {
  assert.deepEqual([400, 404, 422].map((s) => classifyStatus(s).retryable), [false, false, false]);
  assert.equal(classifyStatus(401).retryable, true);
  assert.equal(classifyStatus(401).maybeCreated, false);
  assert.equal(classifyStatus(429).maybeCreated, false);
  assert.equal(classifyStatus(409).maybeCreated, true);
  assert.equal(classifyStatus(502).maybeCreated, true);
  const mock = gelatoMock({ 'POST /v4/orders': () => Response.json({ message: `invalid address ${PERSON.line1}` }, { status: 400 }) });
  const e = await err(createDraftOrder(ctx(mock), {}));
  assert.equal(e.code, 'gelato_rejected_400');
  assert.ok(!JSON.stringify(e).includes(PERSON.line1) && !String(e.message).includes(PERSON.line1));
});

test('order creation is attempted exactly once per call (no blind retry that could double-order)', async () => {
  for (const respond of [() => new Response('x', { status: 503 }), () => Promise.reject(new TypeError('network')), () => Response.json({})]) {
    const mock = gelatoMock({ 'POST /v4/orders': respond });
    const e = await err(createDraftOrder(ctx(mock), { orderType: 'draft' }));
    assert.equal(mock.calls.length, 1);
    assert.equal(e.retryable, true);
    assert.equal(e.maybeCreated, true, e.code);
  }
  const ok = gelatoMock({ 'POST /v4/orders': () => Response.json({ id: 'g-1', fulfillmentStatus: 'draft' }) });
  assert.deepEqual(await createDraftOrder(ctx(ok), { orderType: 'draft' }), { id: 'g-1', status: 'draft' });
  assert.equal(ok.calls[0].headers['X-API-KEY'], 'gelato-test-key-xxxxxxxx');
  assert.equal(ok.calls[0].url, 'https://order.gelatoapis.com/v4/orders');
  assert.equal(ok.calls[0].body.orderType, 'draft');
});

test('a timeout counts as an unknown outcome', async () => {
  const slow = { apiKey: 'gelato-test-key-xxxxxxxx', timeoutMs: 20, fetch: (_u, init) => new Promise((_r, rej) => init.signal.addEventListener('abort', () => rej(init.signal.reason))) };
  const e = await err(createDraftOrder(slow, {}));
  assert.equal(e.code, 'gelato_network');
  assert.equal(e.maybeCreated, true);
});

test('reads and the draft confirmation retry on 5xx/429, not on 401', async () => {
  let n = 0;
  const flaky = gelatoMock({ 'GET /v4/orders/g-1': () => (++n < 3 ? new Response('', { status: n === 1 ? 503 : 429 }) : Response.json({ id: 'g-1' })) });
  assert.deepEqual(await gelatoRequestWithRetry(ctx(flaky), 'GET', '/v4/orders/g-1'), { id: 'g-1' });
  assert.equal(flaky.calls.length, 3);
  const down = gelatoMock({ 'PATCH /v4/orders/g-1': () => new Response('', { status: 500 }) });
  assert.equal((await err(confirmDraft(ctx(down), 'g-1'))).code, 'gelato_500');
  assert.equal(down.calls.length, 3);
  const auth = gelatoMock({ 'GET /v4/orders/g-1': () => new Response('', { status: 401 }) });
  assert.equal((await err(gelatoRequestWithRetry(ctx(auth), 'GET', '/v4/orders/g-1'))).code, 'gelato_auth_401');
  assert.equal(auth.calls.length, 1);
  const noKey = await err(gelatoRequestWithRetry({ apiKey: '', fetch: auth.fetch }, 'GET', '/v4/orders/g-1'));
  assert.equal(noKey.code, 'gelato_key_missing');
  assert.equal(auth.calls.length, 1, 'no request without a key');
  const patched = gelatoMock({ 'PATCH /v4/orders/g-1': () => Response.json({ id: 'g-1', fulfillmentStatus: 'created' }) });
  assert.deepEqual(await confirmDraft(ctx(patched), 'g-1'), { status: 'created' });
  assert.deepEqual(patched.calls[0].body, { orderType: 'order' });
});

test('search finds only an exact orderReferenceId match', async () => {
  const mock = gelatoMock({
    'POST /v4/orders:search': () =>
      Response.json({ orders: [{ id: 'g-9', orderReferenceId: 'niton-1a2b3c4d-old' }, { id: 'g-1', orderReferenceId: 'niton-1a2b3c4d', fulfillmentStatus: 'draft' }] }),
  });
  assert.deepEqual(await findOrderByReference(ctx(mock), 'niton-1a2b3c4d'), { id: 'g-1', status: 'draft' });
  assert.deepEqual(mock.calls[0].body, { search: 'niton-1a2b3c4d', limit: 20, offset: 0 });
  const none = gelatoMock({ 'POST /v4/orders:search': () => Response.json({ orders: [{ id: 'g-9', orderReferenceId: 'niton-1a2b3c4d-old' }] }) });
  assert.equal(await findOrderByReference(ctx(none), 'niton-1a2b3c4d'), null);
});

test('Gelato statuses map onto the order states', () => {
  const table = {
    draft: 'awaiting_owner',
    pending_approval: 'awaiting_owner',
    created: 'in_production',
    passed: 'in_production',
    printed: 'in_production',
    on_hold: 'in_production',
    shipped: 'shipped',
    in_transit: 'shipped',
    delivered: 'delivered',
    canceled: 'cancelled',
    failed: 'failed',
    returned: 'failed',
    something_new: null,
  };
  for (const [g, ours] of Object.entries(table)) assert.equal(mapGelatoStatus(g), ours, g);
  assert.equal(mapGelatoStatus(undefined), null);
});

test('tracking: codes deduplicated, only https links, odd values dropped', () => {
  const t = extractTracking({
    items: [
      { fulfillments: [{ trackingCode: '99.00.123456.12345678', trackingUrl: 'https://service.post.ch/track?x=1', shipmentMethodName: 'Post CH' }] },
      { fulfillments: [{ trackingCode: '99.00.123456.12345678', trackingUrl: 'https://dup' }, { trackingCode: 'AB12', trackingUrl: 'javascript:alert(1)' }] },
      { fulfillments: [{ trackingCode: '<script>', trackingUrl: 'https://x' }, null] },
      null,
    ],
  });
  assert.deepEqual(t, [
    { code: '99.00.123456.12345678', url: 'https://service.post.ch/track?x=1', carrier: 'Post CH' },
    { code: 'AB12', url: null, carrier: null },
  ]);
  assert.deepEqual(extractTracking(null), []);
});
