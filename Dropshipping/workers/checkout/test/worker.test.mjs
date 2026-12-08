// Unit tests for the checkout Worker with a mocked fetch (no network, no Stripe).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeOrderLines, formEncode, handleRequest, priceLines, readBody, SESSION_TTL_SECONDS, sessionParams, stripeKeyFor } from '../src/index.js';

const BASE = 'https://shop.pages.dev/';
const catalog = {
  store: 'shop',
  mode: 'test',
  currency: 'CHF',
  ships_to: ['CH'],
  shipping: { fee_minor: 490, free_from_minor: 6000 },
  max_qty_per_line: 10,
  terms: { url: '/terms/', version: 'abcd1234' },
  items: {
    mug: { title: 'Mug', price_minor: 2490, variants: {} },
    lamp: { title: 'Lamp', price_minor: 5900, variants: { brass: { label: 'Brass', price_minor: 6900 } } },
    holder: { title: 'Holder', price_minor: 990, variants: {}, addon_only: true },
  },
};
const env = { STORES: JSON.stringify({ shop: BASE }), STRIPE_TEST_SECRET_KEY: 'rk_test_dummy', STRIPE_SECRET_KEY: 'rk_live_dummy' };

function mockFetch(calls, cat = catalog) {
  return async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url) === `${BASE}checkout-catalog.json`) return Response.json(cat);
    if (String(url).startsWith('https://api.stripe.com/')) return Response.json({ id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1' });
    return new Response('not found', { status: 404 });
  };
}
const post = (body, origin = 'https://shop.pages.dev') =>
  new Request('https://checkout.example.workers.dev/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify(body),
  });

test('creates a session with server-side prices, shipping, terms version and CORS', async () => {
  const calls = [];
  const res = await handleRequest(
    post({ store: 'shop', lang: 'de', lines: [{ id: 'mug', variant: null, qty: 2, price: 0.01 }, { id: 'lamp', variant: 'brass', qty: 1 }] }),
    env,
    { fetch: mockFetch(calls), random: () => 'r1' },
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'https://shop.pages.dev');
  const data = await res.json();
  assert.equal(data.url, 'https://checkout.stripe.com/c/pay/cs_test_1');
  const stripe = calls.find((c) => c.url.startsWith('https://api.stripe.com/'));
  assert.equal(stripe.init.headers.Authorization, 'Bearer rk_test_dummy', 'mode "test" uses the test key, never the live key');
  const form = new URLSearchParams(stripe.init.body);
  assert.equal(form.get('line_items[0][price_data][unit_amount]'), '2490', 'price from the catalog, not the browser');
  assert.equal(form.get('line_items[0][quantity]'), '2');
  assert.equal(form.get('line_items[1][price_data][product_data][name]'), 'Lamp (Brass)');
  assert.equal(form.get('line_items[1][price_data][unit_amount]'), '6900');
  assert.equal(form.get('shipping_options[0][shipping_rate_data][fixed_amount][amount]'), '0', 'free above 60');
  assert.equal(form.get('shipping_address_collection[allowed_countries][0]'), 'CH');
  assert.equal(form.get('consent_collection[terms_of_service]'), 'required');
  assert.equal(form.get('metadata[terms_version]'), 'abcd1234');
  assert.equal(form.get('metadata[lines_parts]'), '1', 'order lines for the orders Worker (workers/orders)');
  assert.equal(form.get('metadata[lines_0]'), 'mug*2,lamp/brass*1');
  assert.match(form.get('payment_intent_data[description]'), /terms version abcd1234/);
  assert.match(form.get('custom_text[terms_of_service_acceptance][message]'), /https:\/\/shop\.pages\.dev\/terms\//);
  assert.equal(form.get('client_reference_id'), 'shop-r1');
  assert.equal(form.get('locale'), 'de');
  assert.equal(form.get('success_url'), 'https://shop.pages.dev/cart/?checkout=success', 'no session id in the URL');
  assert.equal(form.get('cancel_url'), 'https://shop.pages.dev/cart/?checkout=cancelled');
  assert.equal(form.get('currency'), null);
  const expires = Number(form.get('expires_at'));
  const now = Math.floor(Date.now() / 1000);
  assert.ok(expires >= now + 30 * 60 + 60 && expires <= now + 24 * 3600, 'expires_at inside Stripe\'s 30 min..24 h window, with margin');
});

test('rejects foreign origins, unknown stores, bad lines and wrong methods', async () => {
  const f = mockFetch([]);
  assert.equal((await handleRequest(post({ store: 'shop', lines: [{ id: 'mug', qty: 1 }] }, 'https://evil.example'), env, { fetch: f })).status, 403);
  assert.equal((await handleRequest(post({ store: 'other', lines: [{ id: 'mug', qty: 1 }] }), env, { fetch: f })).status, 404);
  assert.equal((await handleRequest(post({ store: 'shop', lines: [] }), env, { fetch: f })).status, 400);
  assert.equal((await handleRequest(post({ store: 'shop', lines: [{ id: 'nope', qty: 1 }] }), env, { fetch: f })).status, 409);
  assert.equal((await handleRequest(post({ store: 'shop', lines: [{ id: 'lamp', qty: 1 }] }), env, { fetch: f })).status, 409, 'variant required');
  assert.equal((await handleRequest(post({ store: 'shop', lines: [{ id: 'mug', qty: 11 }] }), env, { fetch: f })).status, 400);
  assert.equal((await handleRequest(post({ store: 'shop', lines: [{ id: 'mug', qty: 1.5 }] }), env, { fetch: f })).status, 400);
  const get = await handleRequest(new Request('https://w.example/checkout', { headers: { Origin: 'https://shop.pages.dev' } }), env, { fetch: f });
  assert.equal(get.status, 405);
  const pre = await handleRequest(new Request('https://w.example/checkout', { method: 'OPTIONS', headers: { Origin: 'https://shop.pages.dev' } }), env, { fetch: f });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('Access-Control-Allow-Methods'), 'POST, OPTIONS');
  const noKey = await handleRequest(post({ store: 'shop', lines: [{ id: 'mug', qty: 1 }] }), { STORES: env.STORES }, { fetch: f });
  assert.equal(noKey.status, 500);
  assert.ok(!JSON.stringify(await noKey.json()).includes('sk_'));
});

test('a Stripe error is reported generically', async () => {
  const f = async (url) =>
    String(url).endsWith('checkout-catalog.json') ? Response.json(catalog) : Response.json({ error: { type: 'invalid_request_error', message: 'secret detail' } }, { status: 400 });
  const res = await handleRequest(post({ store: 'shop', lines: [{ id: 'mug', qty: 1 }] }), env, { fetch: f });
  assert.equal(res.status, 502);
  assert.ok(!(await res.text()).includes('secret detail'));
});

test('priceLines merges duplicate lines and enforces the per-line cap', () => {
  const lines = priceLines({ lines: [{ id: 'mug', qty: 4 }, { id: 'mug', qty: 5 }] }, catalog, { maxLines: 20 });
  assert.equal(lines.length, 1);
  assert.equal(lines[0].qty, 9);
  assert.throws(() => priceLines({ lines: [{ id: 'mug', qty: 6 }, { id: 'mug', qty: 5 }] }, catalog, { maxLines: 20 }), /At most 10/);
  const withPrice = { ...catalog, items: { mug: { ...catalog.items.mug, stripe_price: 'price_123' } } };
  assert.equal(priceLines({ lines: [{ id: 'mug', qty: 1 }] }, withPrice, { maxLines: 20 })[0].stripe_price, 'price_123');
});

test('formEncode flattens nested objects and arrays the way Stripe expects', () => {
  const body = formEncode({ a: 1, b: { c: [{ d: 'x' }, { d: 'y' }] }, skip: undefined });
  assert.equal(body.toString(), 'a=1&b%5Bc%5D%5B0%5D%5Bd%5D=x&b%5Bc%5D%5B1%5D%5Bd%5D=y');
});

test('add-on items are rejected server-side unless a main item is in the order (R3)', async () => {
  const calls = [];
  const alone = await handleRequest(post({ store: 'shop', lines: [{ id: 'holder', qty: 2 }] }), env, { fetch: mockFetch(calls) });
  assert.equal(alone.status, 409);
  assert.match((await alone.json()).error, /together with another product/);
  assert.equal(calls.some((c) => c.url.startsWith('https://api.stripe.com/')), false, 'no Stripe session for add-ons alone');
  const withMain = await handleRequest(post({ store: 'shop', lines: [{ id: 'holder', qty: 1 }, { id: 'mug', qty: 1 }] }), env, { fetch: mockFetch(calls) });
  assert.equal(withMain.status, 200);
  // a client cannot hide the flag: it comes from the catalog, not the request
  const tampered = await handleRequest(post({ store: 'shop', lines: [{ id: 'holder', qty: 1, addon_only: false }] }), env, { fetch: mockFetch([]) });
  assert.equal(tampered.status, 409);
});

// ------------------------------------------------------------ security review S1, S2, S12, S14
const isStripe = (c) => c.url.startsWith('https://api.stripe.com/');
const order = { store: 'shop', lines: [{ id: 'mug', qty: 1 }] };

test('S1: a build without mode "live"/"test" (preview) never creates a session', async () => {
  for (const mode of ['disabled', undefined, 'LIVE', 'preview', true]) {
    const calls = [];
    const res = await handleRequest(post(order), env, { fetch: mockFetch(calls, { ...catalog, mode }) });
    assert.equal(res.status, 403, `mode ${String(mode)}`);
    assert.match((await res.json()).error, /not accepting orders/);
    assert.equal(calls.some(isStripe), false, 'Stripe is never called');
  }
});

test('S1: the key is chosen by mode and must carry the matching prefix', async () => {
  // live mode -> live key
  let calls = [];
  let res = await handleRequest(post(order), env, { fetch: mockFetch(calls, { ...catalog, mode: 'live' }) });
  assert.equal(res.status, 200);
  assert.equal(calls.find(isStripe).init.headers.Authorization, 'Bearer rk_live_dummy');
  // live mode with a test key (or no live key) -> 500, no Stripe call, no key in the response
  for (const STRIPE_SECRET_KEY of ['sk_test_x', 'rk_test_x', 'pk_live_x', '', undefined]) {
    calls = [];
    res = await handleRequest(post(order), { ...env, STRIPE_SECRET_KEY }, { fetch: mockFetch(calls, { ...catalog, mode: 'live' }) });
    assert.equal(res.status, 500, `live with ${String(STRIPE_SECRET_KEY)}`);
    assert.equal(calls.some(isStripe), false);
    assert.ok(!(await res.text()).includes('_x'));
  }
  // test mode never falls back to the live key
  for (const STRIPE_TEST_SECRET_KEY of ['sk_live_x', 'rk_live_x', undefined]) {
    calls = [];
    res = await handleRequest(post(order), { ...env, STRIPE_TEST_SECRET_KEY }, { fetch: mockFetch(calls) });
    assert.equal(res.status, 500, `test with ${String(STRIPE_TEST_SECRET_KEY)}`);
    assert.equal(calls.some(isStripe), false);
  }
  assert.equal(stripeKeyFor({ STRIPE_TEST_SECRET_KEY: 'sk_test_1' }, 'test'), 'sk_test_1');
  assert.equal(stripeKeyFor({ STRIPE_SECRET_KEY: 'sk_live_1' }, 'live'), 'sk_live_1');
});

test('S12: Stripe Price IDs are ignored unless USE_STRIPE_PRICES is "1"', async () => {
  const priced = { ...catalog, items: { ...catalog.items, mug: { ...catalog.items.mug, stripe_price: 'price_123' } } };
  let calls = [];
  await handleRequest(post(order), env, { fetch: mockFetch(calls, priced) });
  let form = new URLSearchParams(calls.find(isStripe).init.body);
  assert.equal(form.get('line_items[0][price]'), null);
  assert.equal(form.get('line_items[0][price_data][unit_amount]'), '2490', 'catalog amount by default');
  calls = [];
  await handleRequest(post(order), { ...env, USE_STRIPE_PRICES: '1' }, { fetch: mockFetch(calls, priced) });
  form = new URLSearchParams(calls.find(isStripe).init.body);
  assert.equal(form.get('line_items[0][price]'), 'price_123');
  assert.equal(form.get('line_items[0][price_data][unit_amount]'), null);
});

test('S2: expires_at is 60 minutes after creation, inside Stripe\'s 30 min..24 h window', () => {
  const lines = priceLines(order, catalog, { maxLines: 20 });
  const now = Date.UTC(2026, 11, 8, 12, 0, 0);
  const p = sessionParams({ slug: 'shop', base: BASE, lang: 'de', catalog, lines, termsConsent: true, reference: 'r', now });
  assert.equal(p.expires_at, now / 1000 + 3600);
  assert.ok(SESSION_TTL_SECONDS > 30 * 60 && SESSION_TTL_SECONDS < 24 * 3600);
});

test('S2: the optional CHECKOUT_LIMITER binding limits per client IP', async () => {
  const keys = [];
  const limiter = (allow) => ({ limit: async ({ key }) => (keys.push(key), { success: allow }) });
  const withIp = () => {
    const req = post(order);
    req.headers.set('CF-Connecting-IP', '203.0.113.7');
    return req;
  };
  let calls = [];
  const blocked = await handleRequest(withIp(), { ...env, CHECKOUT_LIMITER: limiter(false) }, { fetch: mockFetch(calls) });
  assert.equal(blocked.status, 429);
  assert.equal(calls.length, 0, 'no catalog fetch and no Stripe call when limited');
  assert.deepEqual(keys, ['203.0.113.7']);
  assert.equal((await handleRequest(withIp(), { ...env, CHECKOUT_LIMITER: limiter(true) }, { fetch: mockFetch([]) })).status, 200);
  // a failing binding does not take checkout down
  const broken = { limit: async () => { throw new Error('down'); } };
  assert.equal((await handleRequest(withIp(), { ...env, CHECKOUT_LIMITER: broken }, { fetch: mockFetch([]) })).status, 200);
  // without the binding nothing changes
  assert.equal((await handleRequest(withIp(), env, { fetch: mockFetch([]) })).status, 200);
});

test('S14: oversized bodies are refused by Content-Length before reading, and while reading', async () => {
  const big = JSON.stringify({ ...order, pad: 'x'.repeat(9 * 1024) });
  const declared = new Request('https://w.example/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://shop.pages.dev', 'Content-Length': String(big.length) },
    body: big,
  });
  const calls = [];
  const res = await handleRequest(declared, env, { fetch: mockFetch(calls) });
  assert.equal(res.status, 413);
  assert.equal(calls.length, 0);
  // the declared length alone is enough: the body is never touched
  const untouchable = {
    headers: new Headers({ 'Content-Length': '99999' }),
    get body() {
      throw new Error('body was read');
    },
  };
  await assert.rejects(readBody(/** @type {any} */ (untouchable), 8 * 1024), (err) => err.status === 413);
  // no Content-Length (chunked): the stream is cut off at the cap
  const stream = new ReadableStream({
    start(c) {
      for (let i = 0; i < 10; i++) c.enqueue(new TextEncoder().encode('x'.repeat(1024)));
      c.close();
    },
  });
  const chunked = new Request('https://w.example/checkout', { method: 'POST', body: stream, duplex: 'half' });
  await assert.rejects(readBody(chunked, 8 * 1024), (err) => err.status === 413);
  // a small body is read intact, multi-byte characters included
  const small = new Request('https://w.example/checkout', { method: 'POST', body: '{"a":"Grüezi"}' });
  assert.equal(await readBody(small, 8 * 1024), '{"a":"Grüezi"}');
});

test('S14: inherited property names are not catalog items or variants', async () => {
  for (const line of [{ id: 'constructor', qty: 1 }, { id: 'tostring', qty: 1 }, { id: 'lamp', variant: 'constructor', qty: 1 }]) {
    assert.throws(() => priceLines({ lines: [line] }, catalog, { maxLines: 20 }), (err) => err.status === 409, JSON.stringify(line));
  }
  assert.throws(() => priceLines({ lines: [{ id: 'mug', qty: 1 }] }, { ...catalog, items: null }, { maxLines: 20 }), (err) => err.status === 409);
  for (const store of ['constructor', '__proto__', 'toString']) {
    assert.equal((await handleRequest(post({ ...order, store }), env, { fetch: mockFetch([]) })).status, 404, store);
  }
});

test('encodeOrderLines splits long orders into metadata values of at most 500 characters', () => {
  const lines = Array.from({ length: 20 }, (_, i) => ({ id: `item-${String(i).padStart(2, '0')}-${'x'.repeat(60)}`, variant: `v${'y'.repeat(30)}`, qty: 10 }));
  const meta = encodeOrderLines(lines);
  const parts = Number(meta.lines_parts);
  assert.ok(parts > 1);
  const tokens = [];
  for (let i = 0; i < parts; i++) {
    assert.ok(meta[`lines_${i}`].length <= 500);
    tokens.push(...meta[`lines_${i}`].split(','));
  }
  assert.equal(tokens.length, 20);
  assert.equal(tokens[0], `${lines[0].id}/${lines[0].variant}*10`);
  assert.ok(Object.keys(meta).length + 2 <= 50, "within Stripe's 50 metadata keys");
  assert.deepEqual(encodeOrderLines([{ id: 'mug', variant: null, qty: 1 }]), { lines_parts: '1', lines_0: 'mug*1' });
});
