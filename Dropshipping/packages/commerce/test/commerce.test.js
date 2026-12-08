// Unit tests: cart math, price formatting, preview gate, checkout adapters,
// operator parsing, base paths, search, markdown, SEO. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  addLine,
  clampQty,
  countLines,
  MAX_QTY,
  reconcileLines,
  removeLine,
  sanitizeLines,
  setLineQty,
  shippingMinor,
  subtotal,
  subtotalMinor,
} from '../src/cart-math.js';
import { createCart, CART_EVENT } from '../src/cart.js';
import { formatPrice, fromMinor, localeFor, toMinor } from '../src/format.js';
import { assertLiveAllowed, checkoutReady, isPreview, previewGate, shipsToMismatch } from '../src/preview.js';
import { parseOperator } from '../src/operator.js';
import { computeStoreBase, normalizePrefix, withBase } from '../src/paths.js';
import { canCheckout, resolveCheckout } from '../src/checkout/index.js';
import { buildPaypalCartForm } from '../src/checkout/paypal-standard-cart.js';
import stripeLinks from '../src/checkout/stripe-payment-links.js';
import { analyticsScripts, validateAnalytics } from '../src/analytics.js';
import { buildSearchIndex, normalize, searchIndex } from '../src/search.js';
import { renderMarkdown } from '../src/markdown.js';
import { buildSeo, productJsonLd } from '../src/seo.js';
import { safeJson } from '../src/html.js';
import { importNoticeApplies } from '../src/import-charges.js';

const nbsp = (s) => s.replace(/[  ]/g, ' ');
const mug = { id: 'mug', variant: null, title: 'Mug', price: 24.9, currency: 'CHF' };
const lamp = { id: 'lamp', variant: 'brass', variant_label: 'Brass', title: 'Lamp', price: 69, currency: 'CHF' };

// ------------------------------------------------------------------ cart math
test('addLine merges the same item and keeps variants separate', () => {
  let lines = addLine([], mug, 1);
  lines = addLine(lines, mug, 2);
  lines = addLine(lines, lamp, 1);
  lines = addLine(lines, { ...lamp, variant: 'white', variant_label: 'White' }, 1);
  assert.equal(lines.length, 3);
  assert.equal(lines[0].qty, 3);
  assert.equal(lines[1].key, 'lamp::brass');
  assert.equal(countLines(lines), 5);
});

test('quantities are clamped to integers 0..MAX_QTY', () => {
  assert.equal(clampQty(2.7), 2);
  assert.equal(clampQty(-1), 0);
  assert.equal(clampQty('abc'), 0);
  assert.equal(clampQty(1000), MAX_QTY);
  assert.equal(addLine([], mug, 0).length, 0);
  assert.equal(addLine(addLine([], mug, 98), mug, 5)[0].qty, MAX_QTY);
});

test('setLineQty to 0 removes the line; removeLine removes by key', () => {
  const lines = addLine(addLine([], mug, 2), lamp, 1);
  assert.equal(setLineQty(lines, 'mug', 0).length, 1);
  assert.equal(setLineQty(lines, 'mug', 5)[0].qty, 5);
  assert.deepEqual(removeLine(lines, 'lamp::brass').map((l) => l.key), ['mug']);
});

test('subtotal is computed in minor units without floating-point drift', () => {
  const lines = [
    { ...mug, key: 'a', id: 'a', price: 0.1, qty: 1 },
    { ...mug, key: 'b', id: 'b', price: 0.2, qty: 1 },
  ];
  assert.equal(subtotalMinor(lines), 30);
  assert.equal(subtotal(lines), 0.3);
  const many = addLine([], { ...mug, price: 19.99 }, 3);
  assert.equal(subtotalMinor(many), 5997);
  assert.equal(subtotal(many), 59.97);
});

test('shipping: flat fee, free above threshold, unknown policy -> null', () => {
  const policies = { shipping_fee: { amount: 4.9, currency: 'CHF' }, free_shipping_from: { amount: 60, currency: 'CHF' } };
  assert.equal(shippingMinor(2490, policies), 490);
  assert.equal(shippingMinor(6000, policies), 0);
  assert.equal(shippingMinor(0, policies), 0);
  assert.equal(shippingMinor(2490, {}), null);
  assert.equal(shippingMinor(2490, { shipping_fee: { amount: 0, currency: 'CHF' } }), 0);
});

test('sanitizeLines drops malformed or tampered entries', () => {
  const out = sanitizeLines([mug && { ...mug, qty: 1 }, { id: '', price: 1, qty: 1 }, { id: 'x', price: -5, qty: 1 }, { id: 'y', price: 1, qty: 0 }, 'junk', null]);
  assert.equal(out.length, 1);
  assert.equal(out[0].key, 'mug');
  assert.deepEqual(sanitizeLines('not an array'), []);
});

test('reconcileLines re-prices from the catalog and drops unlisted items', () => {
  const lines = addLine(addLine(addLine([], { ...mug, price: 1 }, 1), lamp, 1), { id: 'gone', title: 'Gone', price: 5, currency: 'CHF' }, 1);
  const catalog = {
    mug: { title: 'Mug', price: 24.9, currency: 'CHF' },
    lamp: { title: 'Lamp', price: 59, currency: 'CHF', variants: { brass: { label: 'Brass', price: 69 } } },
  };
  const { lines: out, changed } = reconcileLines(lines, catalog);
  assert.equal(changed, true);
  assert.deepEqual(out.map((l) => [l.key, l.price]), [['mug', 24.9], ['lamp::brass', 69]]);
});

test('createCart persists per store, emits cart:change and survives bad storage', () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  const target = new EventTarget();
  const events = [];
  target.addEventListener(CART_EVENT, (e) => events.push(e.detail));
  const a = createCart('store-a', { storage, target });
  const b = createCart('store-b', { storage, target });
  a.add(mug, 2);
  assert.equal(a.count(), 2);
  assert.equal(b.count(), 0, 'carts are isolated per store');
  assert.equal(events.at(-1).store, 'store-a');
  assert.equal(events.at(-1).subtotalMinor, 4980);
  a.setQty('mug', 1);
  assert.equal(a.subtotal(), 24.9);
  a.clear();
  assert.equal(store.has('portfolio-cart:store-a'), false);
  store.set('portfolio-cart:store-a', '{not json');
  assert.deepEqual(a.items(), []);
  const memory = createCart('mem', { storage: null, target: null });
  memory.add(mug, 1);
  assert.equal(memory.count(), 1, 'falls back to memory without storage');
});

// ------------------------------------------------------------------ formatting
test('formatPrice formats CHF with Intl for Swiss locales', () => {
  assert.equal(nbsp(formatPrice(24.9, 'CHF', 'de-CH')), 'CHF 24.90');
  assert.equal(nbsp(formatPrice(24.9, 'CHF', 'en-CH')), 'CHF 24.90');
  assert.match(nbsp(formatPrice(1234.5, 'CHF', 'de-CH')), /^CHF 1.234\.50$/); // de-CH groups with ’
  assert.equal(nbsp(formatPrice(0, 'CHF', 'de-CH')), 'CHF 0.00');
  assert.equal(formatPrice(null), '');
  assert.equal(formatPrice('abc'), '');
  assert.equal(nbsp(formatPrice(1.005, 'CHF', 'de-CH')), 'CHF 1.01', 'decimal rounding, not binary');
});

test('formatPrice falls back gracefully on an invalid currency', () => {
  assert.equal(formatPrice(5, 'XX', 'de-CH'), 'XX 5.00');
});

test('minor-unit conversion and locale helper', () => {
  assert.equal(toMinor(19.99), 1999);
  assert.equal(toMinor(1.005), 101);
  assert.equal(toMinor('2.5'), 250);
  assert.equal(fromMinor(1999), 19.99);
  assert.equal(localeFor('en', 'ch'), 'en-CH');
});

// ------------------------------------------------------------------ preview gate
const operator = { legal_name: 'Example Seller', street: 'Musterstrasse 1', postal_code: '8000', city: 'Zurich', country: 'CH', email: 'seller@example.com', phone: null, vat_id: null };
const policies = {
  ships_to: ['CH'],
  ships_from: 'China',
  processing_days: '1-3',
  delivery_days: '10-18',
  shipping_fee: { amount: 4.9, currency: 'CHF' },
  duties: 'customer',
  returns_window_days: 14,
  return_shipping_paid_by: 'customer',
  refund_days: 10,
  return_to: 'CH',
};
const liveStore = (over = {}) => ({
  slug: 'shop',
  status: 'live',
  markets: ['CH'],
  checkout: { provider: 'stripe-payment-links', status: 'tested' },
  policies,
  ...over,
});

test('a complete live store is not in preview', () => {
  const gate = previewGate({ store: liveStore(), operator });
  assert.equal(gate.preview, false);
  assert.deepEqual(gate.reasons, []);
  assert.doesNotThrow(() => assertLiveAllowed(liveStore(), operator));
});

test('preview is the default: non-live statuses are always preview', () => {
  for (const status of ['planned', 'building', 'preview', 'paused']) {
    assert.equal(isPreview(liveStore({ status }), operator), true, status);
  }
  assert.equal(previewGate({ store: null, operator }).preview, true);
});

test('live without operator, tested checkout or policies is blocked', () => {
  assert.throws(() => assertLiveAllowed(liveStore(), null), /operator-missing/);
  assert.throws(() => assertLiveAllowed(liveStore({ checkout: { provider: 'none', status: 'awaiting-configuration' } }), operator), /checkout-not-ready/);
  assert.throws(
    () => assertLiveAllowed(liveStore({ checkout: { provider: 'stripe-payment-links', status: 'configured' } }), operator),
    /checkout-not-ready/,
    'configured but untested checkout may not go live (D4)',
  );
  assert.throws(() => assertLiveAllowed(liveStore({ policies: { ...policies, return_to: null } }), operator), /policies-incomplete:.*return_to/);
  assert.throws(() => assertLiveAllowed(liveStore({ policies: { ...policies, ships_to: null } }), operator), /ships_to/);
});

test('live is blocked by legal placeholders, deprecated PayPal and ships_to/markets mismatch', () => {
  assert.throws(() => assertLiveAllowed(liveStore(), operator, ['policies.return_to']), /legal-incomplete/);
  assert.throws(
    () => assertLiveAllowed(liveStore({ checkout: { provider: 'paypal-standard-cart', status: 'tested', merchant_id: 'ABCDEFGHIJKLM' } }), operator),
    /checkout-provider-not-allowed-live:paypal-standard-cart/,
  );
  assert.throws(() => assertLiveAllowed(liveStore({ markets: ['CH', 'DE'] }), operator), /ships-to-mismatch/);
  assert.equal(shipsToMismatch(liveStore()), null);
});

test('demo stores and FORCE_PREVIEW always render in preview', () => {
  assert.equal(previewGate({ store: liveStore({ demo: true }), operator }).preview, true);
  const forced = previewGate({ store: liveStore(), operator, env: { FORCE_PREVIEW: '1' } });
  assert.equal(forced.preview, true);
  assert.deepEqual(forced.liveBlockers, [], 'forcing preview does not make the build fail');
  assert.equal(previewGate({ store: liveStore(), operator, env: { FORCE_PREVIEW: '0' } }).preview, false);
});

test('checkoutReady requires a provider other than none with status tested', () => {
  assert.equal(checkoutReady({ provider: 'stripe-payment-links', status: 'tested' }), true);
  assert.equal(checkoutReady({ provider: 'stripe-payment-links', status: 'configured' }), false);
  assert.equal(checkoutReady({ provider: 'none', status: 'tested' }), false);
  assert.equal(checkoutReady(undefined), false);
});

// ------------------------------------------------------------------ operator
test('parseOperator: missing, invalid and complete OPERATOR_JSON (never echoes input)', () => {
  assert.equal(parseOperator(undefined).provided, false);
  const bad = parseOperator('{"legal_name": "secret');
  assert.equal(bad.operator, null);
  assert.ok(!bad.error.includes('secret'));
  const partial = parseOperator(JSON.stringify({ legal_name: 'A', email: 'not-an-email' }));
  assert.ok(partial.missing.includes('street') && partial.missing.includes('email'));
  const ok = parseOperator(JSON.stringify({ ...operator, extra: '<x>', legal_form: 'Einzelunternehmen' }));
  assert.equal(ok.operator.legal_name, 'Example Seller');
  assert.equal(ok.operator.legal_form, 'Einzelunternehmen');
  assert.equal('extra' in ok.operator, false, 'unknown keys are dropped');
});

// ------------------------------------------------------------------ paths
test('store base = BASE_PREFIX + /slug/, overridable by STORE_BASE', () => {
  assert.equal(computeStoreBase('shop', { BASE_PREFIX: '/Claude-Cloud' }), '/Claude-Cloud/shop/');
  assert.equal(computeStoreBase('shop', { BASE_PREFIX: 'Claude-Cloud/' }), '/Claude-Cloud/shop/');
  assert.equal(computeStoreBase('shop', {}), '/shop/');
  assert.equal(computeStoreBase('shop', { BASE_PREFIX: '/Claude-Cloud', STORE_BASE: '/' }), '/');
  assert.equal(normalizePrefix('///a/b//'), '/a/b');
  assert.equal(withBase('/p/s/', '/shop/'), '/p/s/shop/');
  assert.equal(withBase('/p/s/', 'https://x.example/'), 'https://x.example/');
  assert.equal(withBase('/p/s/', '#top'), '#top');
});

// ------------------------------------------------------------------ checkout
test('resolveCheckout: none and preview builds never enable checkout', () => {
  const none = resolveCheckout({ checkout: { provider: 'none', status: 'awaiting-configuration' } }, { preview: false });
  assert.equal(none.enabled, false);
  const stripeCfg = { provider: 'stripe-payment-links', status: 'tested', payment_links: { mug: 'https://buy.stripe.com/test_abc' } };
  assert.equal(resolveCheckout({ checkout: stripeCfg }, { preview: true }).enabled, false);
  assert.equal(resolveCheckout({ checkout: stripeCfg }, { preview: false }).enabled, true);
  const test = resolveCheckout({ checkout: { ...stripeCfg, status: 'configured', test_mode: true } }, { preview: true });
  assert.equal(test.enabled, true);
  assert.equal(test.testMode, true);
  const broken = resolveCheckout({ checkout: { ...stripeCfg, payment_links: { mug: 'https://evil.example/' } } }, { preview: false });
  assert.equal(broken.enabled, false);
  assert.ok(broken.problems.length > 0);
  assert.equal(canCheckout(none, [{ ...mug, key: 'mug', qty: 1 }]).code, 'not-accepting-orders');
});

test('stripe-payment-links: single-item limitation', () => {
  const config = { payment_links: { mug: 'https://buy.stripe.com/abc', 'lamp::brass': 'https://buy.stripe.com/def' } };
  const one = [{ ...mug, key: 'mug', qty: 1 }];
  assert.equal(stripeLinks.canCheckout(one, config).ok, true);
  assert.equal(stripeLinks.canCheckout([...one, { ...lamp, key: 'lamp::brass', qty: 1 }], config).ok, false);
  assert.equal(stripeLinks.canCheckout([{ ...mug, key: 'mug', qty: 2 }], config).ok, false);
  assert.equal(stripeLinks.canCheckout([{ ...mug, key: 'mug', qty: 2 }], { ...config, adjustable_quantity: true }).ok, true);
  const assigned = [];
  stripeLinks.begin(one, config, { store: 'shop', location: { assign: (u) => assigned.push(u) } });
  assert.match(assigned[0], /^https:\/\/buy\.stripe\.com\/abc\?client_reference_id=shop-/);
});

test('paypal-standard-cart form fields (deprecated adapter, still unit-tested)', () => {
  const lines = [{ ...mug, key: 'mug', qty: 2 }, { ...lamp, key: 'lamp::brass', qty: 1 }];
  const { action, fields } = buildPaypalCartForm(lines, { merchant_id: 'ABCDEFGHIJKLM', sandbox: true }, { siteUrl: 'https://x.example/s/', currency: 'CHF', store: 'shop', shippingMinor: 490 });
  const f = Object.fromEntries(fields);
  assert.match(action, /sandbox/);
  assert.equal(f.cmd, '_cart');
  assert.equal(f.amount_1, '24.90');
  assert.equal(f.quantity_1, '2');
  assert.equal(f.item_name_2, 'Lamp (Brass)');
  assert.equal(f.handling_cart, '4.90');
  assert.equal(f.return, 'https://x.example/s/cart/?checkout=success');
});

// ------------------------------------------------------------------ analytics
test('analytics loads nothing unless a valid provider is configured', () => {
  assert.deepEqual(analyticsScripts({ provider: 'none' }), []);
  assert.deepEqual(analyticsScripts(undefined), []);
  assert.deepEqual(analyticsScripts({ provider: 'goatcounter', code: 'Bad Code!' }), []);
  assert.equal(analyticsScripts({ provider: 'goatcounter', code: 'demo-shop' })[0].attrs['data-goatcounter'], 'https://demo-shop.goatcounter.com/count');
  assert.equal(analyticsScripts({ provider: 'cloudflare-web-analytics', token: 'a'.repeat(32) }).length, 1);
  assert.ok(validateAnalytics({ provider: 'google' }).length > 0);
});

// ------------------------------------------------------------------ search, markdown, seo, html
test('search: diacritics-insensitive, all terms must match, title ranks first', () => {
  const index = buildSearchIndex(
    [
      { id: 'a', title: 'Küchentuch Leinen', tags: ['Küche'], price: { amount: 10, currency: 'CHF' } },
      { id: 'b', title: 'Tasse', summary: 'Passt in jede Kuche', tags: [], price: { amount: 5, currency: 'CHF' } },
    ],
    { itemUrl: (i) => `/s/products/${i.id}/`, imageUrl: (s) => s },
  );
  assert.equal(normalize('Küche'), 'kuche');
  assert.deepEqual(searchIndex(index, 'kuche').map((e) => e.id), ['a', 'b']);
  assert.deepEqual(searchIndex(index, 'leinen küchentuch').map((e) => e.id), ['a']);
  assert.deepEqual(searchIndex(index, 'nothing'), []);
  assert.deepEqual(searchIndex(index, '   '), []);
});

test('markdown renderer escapes HTML and drops javascript: links', () => {
  const out = renderMarkdown('# Title\n\n**bold** <script>x</script> [ok](https://example.com) [bad](javascript:alert(1))\n\n- one\n- two');
  assert.match(out, /<h2>Title<\/h2>/);
  assert.match(out, /&lt;script&gt;/);
  assert.match(out, /<a href="https:\/\/example.com" rel="noopener noreferrer">ok<\/a>/);
  assert.ok(!out.includes('javascript:'));
  assert.match(out, /<ul><li>one<\/li><li>two<\/li><\/ul>/);
});

test('SEO: preview is noindex; JSON-LD has no ratings and no offers in preview', () => {
  assert.equal(buildSeo({ siteName: 'S', path: '/s/', origin: '', preview: true }).robots, 'noindex, nofollow');
  assert.equal(buildSeo({ siteName: 'S', path: '/s/', origin: 'https://x.example', preview: false }).canonical, 'https://x.example/s/');
  const item = { id: 'mug', title: 'Mug', price: { amount: 24.9, currency: 'CHF' }, images: [{ src: 'images/a.webp', kind: 'illustration' }] };
  const ctx = { storeName: 'S', url: 'https://x.example/s/products/mug/', currency: 'CHF', origin: 'https://x.example', imageUrl: (s) => `/s/${s}`, preview: true };
  const preview = productJsonLd(item, ctx);
  assert.equal(preview.offers, undefined);
  assert.equal(preview.aggregateRating, undefined);
  assert.equal(preview.image, undefined, 'illustrations are not product images');
  const live = productJsonLd({ ...item, images: [{ src: 'images/p.webp', kind: 'product' }] }, { ...ctx, preview: false });
  assert.equal(live.offers.price, '24.90');
  assert.deepEqual(live.image, ['https://x.example/s/images/p.webp']);
  assert.ok(!JSON.stringify(live).includes('review'));
});

test('safeJson cannot break out of a script element', () => {
  const out = safeJson({ a: '</script><!--' });
  assert.ok(!out.includes('<'));
  assert.equal(JSON.parse(out).a, '</script><!--');
});

test('import-charges notice above CHF 62 for parcels from abroad unless duties are included', () => {
  const p = { ships_from: 'China', duties: 'customer' };
  assert.equal(importNoticeApplies(6200, p), false);
  assert.equal(importNoticeApplies(6201, p), true);
  assert.equal(importNoticeApplies(9000, { ...p, duties: 'included' }), false);
  assert.equal(importNoticeApplies(9000, { ...p, ships_from: 'Switzerland' }), false);
  assert.equal(importNoticeApplies(9000, { duties: null }), true, 'unknown origin counts as abroad');
});

test('stripe-checkout adapter sends ids and quantities only and redirects to Stripe', async () => {
  const { default: stripeCheckout } = await import('../src/checkout/stripe-checkout.js');
  const { buildCheckoutCatalog } = await import('../src/checkout-catalog.js');
  assert.ok(stripeCheckout.validateConfig({}).length > 0);
  assert.ok(stripeCheckout.validateConfig({ endpoint: 'http://insecure.example/' }).length > 0);
  assert.deepEqual(stripeCheckout.validateConfig({ endpoint: 'https://w.example/checkout' }), []);
  const sent = [];
  const assigned = [];
  const ctx = {
    store: 'shop',
    lang: 'de',
    location: { assign: (u) => assigned.push(u) },
    fetch: async (url, init) => {
      sent.push(JSON.parse(init.body));
      return Response.json({ url: 'https://checkout.stripe.com/c/pay/cs_test_1' });
    },
  };
  const lines = [{ ...lamp, key: 'lamp::brass', qty: 2 }];
  const result = await stripeCheckout.begin(lines, { endpoint: 'https://w.example/checkout' }, ctx);
  assert.equal(result.ok, true);
  assert.deepEqual(sent[0], { store: 'shop', lang: 'de', lines: [{ id: 'lamp', variant: 'brass', qty: 2 }] });
  assert.equal(assigned[0], 'https://checkout.stripe.com/c/pay/cs_test_1');
  const evil = await stripeCheckout.begin(lines, { endpoint: 'https://w.example/checkout' }, { ...ctx, fetch: async () => Response.json({ url: 'https://evil.example/' }) });
  assert.equal(evil.ok, false, 'only redirects to checkout.stripe.com');
  const catalog = buildCheckoutCatalog({
    store: { slug: 'shop', currency: 'CHF', markets: ['CH'], policies: { ships_to: ['CH'], shipping_fee: { amount: 4.9, currency: 'CHF' } }, checkout: { stripe_prices: { 'lamp::brass': 'price_1' } } },
    items: [{ id: 'lamp', title: 'Lamp', price: { amount: 59, currency: 'CHF' }, variants: [{ id: 'brass', label: 'Brass', price: 69 }] }],
    updated: '2026-12-08',
  });
  assert.deepEqual(catalog.items.lamp.variants.brass, { label: 'Brass', price_minor: 6900, stripe_price: 'price_1' });
  assert.equal(catalog.shipping.fee_minor, 490);
});

// ------------------------------------------------------------------ add-ons (R3)
test('addonRule: add-ons need at least one main item', async () => {
  const { addonRule } = await import('../src/cart-math.js');
  const addon = { ...mug, id: 'holder', key: 'holder', title: 'Holder', qty: 1, addon_only: true };
  const main = { ...mug, key: 'mug', qty: 1 };
  assert.deepEqual(addonRule([]), { ok: true, addons: [] });
  assert.equal(addonRule([main]).ok, true);
  assert.equal(addonRule([main, addon]).ok, true);
  const alone = addonRule([addon, { ...addon, id: 'b', key: 'b', title: 'B' }]);
  assert.equal(alone.ok, false);
  assert.deepEqual(alone.addons.map((l) => l.title), ['Holder', 'B']);
});

test('the addon_only flag comes from the catalog, survives storage and cannot be stripped', () => {
  const stored = sanitizeLines([{ ...mug, id: 'holder', qty: 1, addon_only: true }]);
  assert.equal(stored[0].addon_only, true);
  assert.equal(addLine([], { ...mug, addon_only: true }, 1)[0].addon_only, true);
  // a tampered line without the flag gets it back from the catalog
  const { lines, changed } = reconcileLines([{ ...mug, key: 'mug', qty: 1, addon_only: false }], { mug: { title: 'Mug', price: 24.9, currency: 'CHF', addon_only: true } });
  assert.equal(lines[0].addon_only, true);
  assert.equal(changed, true);
});

test('checkout refuses a cart of add-ons only, for every provider', async () => {
  const addon = { ...mug, id: 'holder', key: 'holder', qty: 1, addon_only: true };
  const main = { ...mug, key: 'mug', qty: 1 };
  const stripe = resolveCheckout({ checkout: { provider: 'stripe-checkout', status: 'tested', endpoint: 'https://w.example/checkout' } }, { preview: false });
  assert.equal(canCheckout(stripe, [addon]).code, 'addon-only');
  assert.equal(canCheckout(stripe, [main, addon]).ok, true);
  const { beginCheckout } = await import('../src/checkout/index.js');
  const res = await beginCheckout(stripe, [addon], { store: 's', location: { assign: () => assert.fail('must not redirect') } });
  assert.equal(res.code, 'addon-only');
  const links = resolveCheckout(
    { checkout: { provider: 'stripe-payment-links', status: 'tested', payment_links: { holder: 'https://buy.stripe.com/x', mug: 'https://buy.stripe.com/y' } } },
    { preview: false },
  );
  assert.equal(canCheckout(links, [addon]).code, 'addon-only');
  assert.equal(stripeLinks.canCheckout([addon], { payment_links: { holder: 'https://buy.stripe.com/x' } }).code, 'addon-only', 'no standalone link for an add-on');
  assert.equal(canCheckout(links, [main]).ok, true);
});

test('checkout catalog marks add-ons for the Worker', async () => {
  const { buildCheckoutCatalog } = await import('../src/checkout-catalog.js');
  const cat = buildCheckoutCatalog({
    store: { slug: 's', currency: 'CHF', markets: ['CH'], policies: {} },
    items: [
      { id: 'mug', title: 'Mug', price: { amount: 24.9, currency: 'CHF' } },
      { id: 'holder', title: 'Holder', price: { amount: 9.9, currency: 'CHF' }, addon_only: true },
    ],
    updated: '2026-12-08',
  });
  assert.equal(cat.items.mug.addon_only, false);
  assert.equal(cat.items.holder.addon_only, true);
});

// ------------------------------------------------------------------ security review S1, S9, S16
test('S1: checkout-catalog mode is "disabled" unless a stripe-checkout build may take payments', async () => {
  const { buildCheckoutCatalog, checkoutCatalogMode } = await import('../src/checkout-catalog.js');
  const base = { store: { slug: 's', currency: 'CHF', markets: ['CH'], policies: {} }, items: [], updated: '2026-12-08' };
  assert.equal(buildCheckoutCatalog(base).mode, 'disabled', 'default');
  assert.equal(buildCheckoutCatalog({ ...base, mode: 'live' }).mode, 'live');
  assert.equal(buildCheckoutCatalog({ ...base, mode: 'nonsense' }).mode, 'disabled');

  const endpoint = 'https://w.example.workers.dev/checkout';
  const sc = { provider: 'stripe-checkout', status: 'configured', endpoint };
  const mode = (checkout, preview) => checkoutCatalogMode(resolveCheckout({ checkout }, { preview }));
  assert.equal(mode({ provider: 'none', status: 'awaiting-configuration' }, true), 'disabled');
  assert.equal(mode(sc, true), 'disabled', 'preview without test_mode');
  assert.equal(mode({ ...sc, test_mode: true }, true), 'test', 'preview with test_mode');
  assert.equal(mode({ ...sc, test_mode: true, status: 'awaiting-configuration' }, true), 'disabled');
  assert.equal(mode({ ...sc, status: 'tested' }, false), 'live', 'live build');
  assert.equal(mode({ ...sc, status: 'tested', test_mode: true }, false), 'live', 'test_mode only matters in preview');
  const links = { provider: 'stripe-payment-links', status: 'tested', payment_links: { mug: 'https://buy.stripe.com/abc' } };
  assert.equal(mode(links, false), 'disabled', 'only stripe-checkout uses the Worker');
});

test('S1: resolveCheckout in preview + test_mode requires sandbox / test credentials', () => {
  const resolve = (checkout) => resolveCheckout({ checkout: { status: 'configured', test_mode: true, ...checkout } }, { preview: true });
  const paypal = { provider: 'paypal-standard-cart', merchant_id: 'ABCDEFGHIJKLM' };
  assert.equal(resolve({ ...paypal, sandbox: false }).enabled, false);
  assert.match(resolve({ ...paypal, sandbox: false }).problems.join(), /sandbox: true/);
  assert.equal(resolve(paypal).enabled, false, 'sandbox missing');
  assert.equal(resolve({ ...paypal, sandbox: true }).enabled, true);

  const links = { provider: 'stripe-payment-links' };
  const live = resolve({ ...links, payment_links: { mug: 'https://buy.stripe.com/abc', lamp: 'https://buy.stripe.com/test_def' } });
  assert.equal(live.enabled, false, 'one live link is enough to refuse');
  assert.match(live.problems.join(), /test-mode Payment Links.*mug/);
  assert.ok(!live.problems.join().includes('lamp'));
  assert.equal(resolve({ ...links, payment_links: { mug: 'https://buy.stripe.com/test_abc' } }).enabled, true);

  // live builds are unaffected (the preview gate decides whether a build is live)
  const liveBuild = resolveCheckout({ checkout: { ...links, status: 'tested', payment_links: { mug: 'https://buy.stripe.com/abc' } } }, { preview: false });
  assert.equal(liveBuild.enabled, true);
  // stripe-checkout is enforced by the Worker (catalog mode + key prefix)
  assert.equal(resolve({ provider: 'stripe-checkout', endpoint: 'https://w.example.workers.dev/checkout' }).enabled, true);
});

test('S9: sanitizeLines keeps site paths only for url and image', () => {
  const line = (url, image) => sanitizeLines([{ ...mug, qty: 1, url, image }])[0];
  // real values: productPath() under a base, and catalog image src relative to the base
  for (const url of ['/Claude-Cloud/niton/products/eiger-moench-jungfrau-contour/', '/niton/products/x/', '/products/x/']) {
    assert.equal(line(url, null).url, url);
  }
  for (const image of ['images/posters/eiger-moench-jungfrau-contour-card.webp', 'images/illustrations/punch-needle-starterset.svg', '/Claude-Cloud/x.png']) {
    assert.equal(line(null, image).image, image);
  }
  const badUrls = [
    'javascript:alert(document.domain)',
    'JaVaScRiPt:alert(1)',
    ' javascript:alert(1)',
    'java\tscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'https://evil.example/',
    '//evil.example/',
    '/\\evil.example/',
    '\\\\evil.example',
    '/\t/evil.example',
    'products/x/',
    '',
    42,
  ];
  for (const url of badUrls) assert.equal(line(url, null).url, null, JSON.stringify(url));
  for (const image of ['javascript:alert(1)', 'data:image/svg+xml,<svg onload=alert(1)>', 'https://evil.example/x.png', '//evil.example/x.png', '\\\\evil\\x.png', ' x.png', '']) {
    assert.equal(line(null, image).image, null, JSON.stringify(image));
  }
  // the line itself survives with the unsafe fields removed
  const kept = line('javascript:alert(1)', '//evil.example/x.png');
  assert.equal(kept.key, 'mug');
  assert.equal(kept.price, 24.9);
});

test('S9: a stored cart line with a real store path survives the cart round trip', () => {
  const memory = new Map();
  const storage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v), removeItem: (k) => memory.delete(k) };
  const cart = createCart('niton', { storage, target: null });
  cart.add({ ...mug, url: '/Claude-Cloud/niton/products/mug/', image: 'images/posters/mug-card.webp' }, 1);
  assert.equal(cart.items()[0].url, '/Claude-Cloud/niton/products/mug/');
  assert.equal(cart.items()[0].image, 'images/posters/mug-card.webp');
  memory.set('portfolio-cart:niton', JSON.stringify([{ ...mug, qty: 1, url: 'javascript:alert(1)' }]));
  assert.equal(cart.items()[0].url, null);
});

test('S9: reconcileLines ignores inherited catalog keys such as __proto__', () => {
  const catalog = { mug: { title: 'Mug', price: 24.9, currency: 'CHF', variants: { big: { label: 'Big', price: 30 } } } };
  const lines = sanitizeLines([
    { id: '__proto__', title: 'x', price: 1, currency: 'CHF', qty: 1 },
    { id: 'constructor', title: 'x', price: 1, currency: 'CHF', qty: 1 },
    { id: 'mug', variant: '__proto__', title: 'x', price: 1, currency: 'CHF', qty: 1 },
    { id: 'mug', variant: 'toString', title: 'x', price: 1, currency: 'CHF', qty: 1 },
    { id: 'mug', variant: 'big', title: 'x', price: 1, currency: 'CHF', qty: 1 },
  ]);
  const { lines: out, changed } = reconcileLines(lines, catalog);
  assert.equal(changed, true);
  assert.deepEqual(out.map((l) => [l.key, l.price]), [['mug::big', 30]]);
  assert.deepEqual(reconcileLines(lines, null).lines, []);
});

test('S16: protocol-relative and backslash Markdown links are not rendered as links', () => {
  const out = renderMarkdown('[a](//evil.example/x) [b](/\\evil.example) [c](/shop/) [d](https://example.com)');
  assert.ok(!out.includes('evil.example'), out);
  assert.match(out, /^<p>a b <a href="\/shop\/">c<\/a> <a href="https:\/\/example.com" rel="noopener noreferrer">d<\/a><\/p>$/);
});
