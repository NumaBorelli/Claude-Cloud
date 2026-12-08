// Unit tests for the checkout Worker with a mocked fetch (no network, no Stripe).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formEncode, handleRequest, priceLines } from '../src/index.js';

const BASE = 'https://shop.pages.dev/';
const catalog = {
  store: 'shop',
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
const env = { STORES: JSON.stringify({ shop: BASE }), STRIPE_SECRET_KEY: 'sk_test_dummy' };

function mockFetch(calls) {
  return async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url) === `${BASE}checkout-catalog.json`) return Response.json(catalog);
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
  assert.equal(stripe.init.headers.Authorization, 'Bearer sk_test_dummy');
  const form = new URLSearchParams(stripe.init.body);
  assert.equal(form.get('line_items[0][price_data][unit_amount]'), '2490', 'price from the catalog, not the browser');
  assert.equal(form.get('line_items[0][quantity]'), '2');
  assert.equal(form.get('line_items[1][price_data][product_data][name]'), 'Lamp (Brass)');
  assert.equal(form.get('line_items[1][price_data][unit_amount]'), '6900');
  assert.equal(form.get('shipping_options[0][shipping_rate_data][fixed_amount][amount]'), '0', 'free above 60');
  assert.equal(form.get('shipping_address_collection[allowed_countries][0]'), 'CH');
  assert.equal(form.get('consent_collection[terms_of_service]'), 'required');
  assert.equal(form.get('metadata[terms_version]'), 'abcd1234');
  assert.match(form.get('payment_intent_data[description]'), /terms version abcd1234/);
  assert.match(form.get('custom_text[terms_of_service_acceptance][message]'), /https:\/\/shop\.pages\.dev\/terms\//);
  assert.equal(form.get('client_reference_id'), 'shop-r1');
  assert.equal(form.get('locale'), 'de');
  assert.match(form.get('success_url'), /^https:\/\/shop\.pages\.dev\/cart\/\?checkout=success/);
  assert.equal(form.get('currency'), null);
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
