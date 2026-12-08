// Tests for the wave-3 QA fixes in the commerce core (research/qa/README.md):
// QA-03 drawer price list, QA-10 "ab" prices in search, QA-17 reconcile
// `changed`, QA-20 depicts_product in Product JSON-LD. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { addLine, reconcileLines, sanitizeLines, subtotal } from '../src/cart-math.js';
import { buildCheckoutCatalog, cartPriceList } from '../src/checkout-catalog.js';
import { buildSearchIndex, formatSearchPrice, priceFrom } from '../src/search.js';
import { depictsProduct, productJsonLd } from '../src/seo.js';
import { formatPrice } from '../src/format.js';

const nbsp = (s) => s.replace(/[  ’]/g, (c) => (c === '’' ? "'" : ' '));
const money = (amount, currency) => nbsp(formatPrice(amount, currency, 'de-CH'));
const readCatalog = (slug) => JSON.parse(readFileSync(new URL(`../../../data/catalog/${slug}.json`, import.meta.url), 'utf8'));

const poster = {
  id: 'poster',
  title: 'Poster',
  price: { amount: 54.9, currency: 'CHF' },
  addon_only: false,
  variants: [
    { id: '50x70', label: '50 × 70 cm', price: 54.9 },
    { id: '30x40', label: '30 × 40 cm', price: 34.9 },
  ],
};
const store = { slug: 'niton', currency: 'CHF', markets: ['CH'], policies: { shipping_fee: { amount: 0 } }, checkout: {} };

// ------------------------------------------------------------------ QA-17
test('QA-17: reconcileLines reports a stale variant label and refreshes it', () => {
  const catalog = { poster: { title: 'Poster', price: 54.9, currency: 'CHF', image: 'images/p.webp', variants: { '30x40': { label: '30 × 40 cm', price: 34.9 } } } };
  const fresh = { key: 'poster::30x40', id: 'poster', variant: '30x40', title: 'Poster', variant_label: '30 × 40 cm', price: 34.9, currency: 'CHF', qty: 1, image: 'images/p.webp', url: null, addon_only: false };
  assert.equal(reconcileLines([fresh], catalog).changed, false, 'an up-to-date line is not changed');

  for (const stale of [{ variant_label: null }, { variant_label: '30x40' }]) {
    const { lines, changed } = reconcileLines([{ ...fresh, ...stale }], catalog);
    assert.equal(changed, true, `label ${JSON.stringify(stale.variant_label)} must count as a change`);
    assert.equal(lines[0].variant_label, '30 × 40 cm');
  }
});

test('QA-17: reconcileLines reports a stale image or URL and refreshes it', () => {
  const catalog = { mug: { title: 'Mug', price: 24.9, currency: 'CHF', image: 'images/mug-new.webp', url: '/s/products/mug/' } };
  const line = { key: 'mug', id: 'mug', variant: null, title: 'Mug', variant_label: null, price: 24.9, currency: 'CHF', qty: 1, image: 'images/mug-old.webp', url: '/s/products/mug/', addon_only: false };
  const r1 = reconcileLines([line], catalog);
  assert.equal(r1.changed, true);
  assert.equal(r1.lines[0].image, 'images/mug-new.webp');
  const r2 = reconcileLines([{ ...line, image: null }], catalog);
  assert.equal(r2.changed, true, 'a line stored without an image gets the catalog image');
  const r3 = reconcileLines([{ ...line, image: 'images/mug-new.webp', url: '/old/products/mug/' }], catalog);
  assert.equal(r3.changed, true);
  assert.equal(r3.lines[0].url, '/s/products/mug/');
});

test('QA-17: a variant image (colourway) wins over the item image and is not a change', () => {
  const catalog = {
    poster: {
      title: 'Poster',
      price: 54.9,
      currency: 'CHF',
      image: 'images/paper-card.webp',
      variants: { night: { label: 'Nachtblau', price: 54.9, image: 'images/night-card.webp' }, paper: { label: 'Papier', price: 54.9, image: null } },
    },
  };
  const base = { id: 'poster', title: 'Poster', price: 54.9, currency: 'CHF', qty: 1, url: null, addon_only: false };
  const night = { ...base, key: 'poster::night', variant: 'night', variant_label: 'Nachtblau', image: 'images/night-card.webp' };
  const paper = { ...base, key: 'poster::paper', variant: 'paper', variant_label: 'Papier', image: 'images/paper-card.webp' };
  const { lines, changed } = reconcileLines([night, paper], catalog);
  assert.equal(changed, false);
  assert.deepEqual(lines.map((l) => l.image), ['images/night-card.webp', 'images/paper-card.webp']);
  // a night line stored with the paper image is corrected
  assert.equal(reconcileLines([{ ...night, image: 'images/paper-card.webp' }], catalog).lines[0].image, 'images/night-card.webp');
});

test('QA-17: a catalog without image data keeps the stored image', () => {
  const catalog = { mug: { title: 'Mug', price: 24.9, currency: 'CHF' } };
  const line = { key: 'mug', id: 'mug', variant: null, title: 'Mug', variant_label: null, price: 24.9, currency: 'CHF', qty: 1, image: 'images/mug.webp', url: '/s/products/mug/', addon_only: false };
  const { lines, changed } = reconcileLines([line], catalog);
  assert.equal(changed, false);
  assert.equal(lines[0].image, 'images/mug.webp');
  assert.equal(lines[0].url, '/s/products/mug/');
});

// ------------------------------------------------------------------ QA-03
test('QA-03: cartPriceList reads checkout-catalog.json back for reconcileLines', () => {
  const published = JSON.parse(JSON.stringify(buildCheckoutCatalog({ store, items: [poster], updated: '2026-12-08' })));
  const prices = cartPriceList(published, { store: 'niton' });
  assert.deepEqual(prices, {
    poster: {
      title: 'Poster',
      price: 54.9,
      currency: 'CHF',
      addon_only: false,
      variants: { '50x70': { label: '50 × 70 cm', price: 54.9 }, '30x40': { label: '30 × 40 cm', price: 34.9 } },
    },
  });

  // The QA test case: price 0.01 in storage, 2 posters. The drawer showed CHF 0.02.
  const stored = sanitizeLines([
    { id: 'poster', variant: '30x40', title: 'Poster', variant_label: '30 × 40 cm', price: 0.01, currency: 'CHF', qty: 2, image: 'images/p-card.webp', url: '/s/products/poster/' },
    { id: 'gone', title: 'Gone', price: 5, currency: 'CHF', qty: 1 },
  ]);
  assert.equal(subtotal(stored), 5.02);
  const { lines, changed } = reconcileLines(stored, prices);
  assert.equal(changed, true);
  assert.deepEqual(lines.map((l) => [l.key, l.price, l.qty]), [['poster::30x40', 34.9, 2]]);
  assert.equal(subtotal(lines), 69.8);
  assert.equal(lines[0].image, 'images/p-card.webp', 'the price list has no images: the stored one stays');
  assert.equal(lines[0].url, '/s/products/poster/');
});

test('QA-03: lines added from the product page are already in line with the price list', () => {
  const prices = cartPriceList(JSON.parse(JSON.stringify(buildCheckoutCatalog({ store, items: [poster], updated: '2026-12-08' }))), { store: 'niton' });
  const lines = addLine([], { id: 'poster', variant: '30x40', variant_label: '30 × 40 cm', title: 'Poster', price: 34.9, currency: 'CHF', image: 'images/p-card.webp', url: '/s/products/poster/' }, 1);
  assert.equal(reconcileLines(sanitizeLines(JSON.parse(JSON.stringify(lines))), prices).changed, false);
});

test('QA-03: cartPriceList refuses data that is not this store\'s price list', () => {
  const published = JSON.parse(JSON.stringify(buildCheckoutCatalog({ store, items: [poster], updated: '2026-12-08' })));
  assert.equal(cartPriceList(published, { store: 'fadenabend' }), null, 'another store');
  for (const junk of [null, undefined, 'x', 42, [], {}, { store: 'niton' }, { store: 'niton', currency: 'CHF', items: [] }, { store: 'niton', items: {} }]) {
    assert.equal(cartPriceList(junk, { store: 'niton' }), null, JSON.stringify(junk));
  }
});

test('QA-03: cartPriceList skips entries without a valid price and ignores __proto__ tricks', () => {
  const data = JSON.parse(
    '{"store":"niton","currency":"CHF","items":{' +
      '"__proto__":{"title":"x","price_minor":1,"variants":{}},' +
      '"bad":{"title":"Bad","price_minor":"5490","variants":{}},' +
      '"neg":{"title":"Neg","price_minor":-1,"variants":{}},' +
      '"frac":{"title":"Frac","price_minor":54.9,"variants":{}},' +
      '"ok":{"title":"Ok","price_minor":990,"variants":{"a":{"label":"A","price_minor":1290},"b":{"label":"B","price_minor":null},"__proto__":{"label":"P","price_minor":1}}}' +
      '}}',
  );
  const prices = cartPriceList(data, { store: 'niton' });
  assert.equal(Object.getPrototypeOf(prices), Object.prototype);
  assert.deepEqual(Object.keys(prices).sort(), ['__proto__', 'ok']);
  assert.deepEqual(Object.keys(prices.ok.variants).sort(), ['__proto__', 'a']);
  assert.equal(prices.ok.price, 9.9);
  assert.equal(prices.ok.variants.a.price, 12.9);
  // reconcileLines still only looks at own properties: a stored "constructor" id is dropped
  const { lines } = reconcileLines(sanitizeLines([{ id: 'constructor', title: 'x', price: 1, qty: 1 }, { id: 'ok', variant: 'a', title: 'Ok', price: 1, qty: 1 }]), prices);
  assert.deepEqual(lines.map((l) => [l.key, l.price]), [['ok::a', 12.9]]);
});

test('QA-03: the published price lists of both stores parse back completely', () => {
  for (const slug of ['niton', 'fadenabend']) {
    const catalog = readCatalog(slug);
    const items = catalog.items
      .filter((i) => i.status === 'listed')
      .map((i) => ({ ...i, variants: (i.variants ?? []).map((v) => ({ ...v, price: v.price ?? i.price.amount })) }));
    const published = JSON.parse(JSON.stringify(buildCheckoutCatalog({ store: { ...store, slug }, items, updated: '2026-12-08' })));
    const prices = cartPriceList(published, { store: slug });
    assert.deepEqual(Object.keys(prices), items.map((i) => i.id), slug);
    for (const i of items) {
      assert.equal(prices[i.id].price, i.price.amount, `${slug} ${i.id}`);
      for (const v of i.variants) assert.equal(prices[i.id].variants[v.id].price, v.price, `${slug} ${i.id}::${v.id}`);
    }
  }
});

// ------------------------------------------------------------------ QA-10
test('QA-10: the search index marks items whose variants differ in price', () => {
  const same = { ...poster, id: 'same', variants: [{ id: 'a', label: 'A', price: null }, { id: 'b', label: 'B', price: 54.9 }] };
  const single = { ...poster, id: 'single', variants: [] };
  const index = buildSearchIndex([poster, same, single], { itemUrl: (i) => `/s/products/${i.id}/`, imageUrl: (s) => s });
  assert.deepEqual(
    index.map((e) => [e.id, e.price, e.price_from]),
    [
      ['poster', 54.9, 34.9],
      ['same', 54.9, null],
      ['single', 54.9, null],
    ],
  );
  assert.equal(priceFrom({ price: { amount: 10 }, variants: [{ price: { amount: 8 } }, { price: 12 }] }), 8, 'money-shaped variant prices');
  assert.equal(priceFrom({ price: { amount: 10 } }), null);
});

test('QA-10: search prices read "ab <lowest price>" (de) and "from <lowest price>" (en)', () => {
  const [entry] = buildSearchIndex([poster], { itemUrl: () => '/', imageUrl: (s) => s });
  assert.equal(formatSearchPrice(entry, money, 'ab'), 'ab CHF 34.90');
  assert.equal(formatSearchPrice(entry, money, 'from'), 'from CHF 34.90');
  // without the word the lowest price is never shown bare
  assert.equal(formatSearchPrice(entry, money), 'CHF 54.90');
  assert.equal(formatSearchPrice(entry, money, ''), 'CHF 54.90');
  // one price: no "ab"
  assert.equal(formatSearchPrice({ price: 27.9, price_from: null, currency: 'CHF' }, money, 'ab'), 'CHF 27.90');
  // an index built before this change (no price_from) still renders
  assert.equal(formatSearchPrice({ price: 27.9, currency: 'CHF' }, money, 'ab'), 'CHF 27.90');
  assert.equal(formatSearchPrice({ price: null, price_from: null, currency: 'CHF' }, money, 'ab'), '');
});

test('QA-10: the lowest Niton search price matches the cheapest variant of every poster', () => {
  const catalog = readCatalog('niton');
  const index = buildSearchIndex(catalog.items.filter((i) => i.status === 'listed'), { itemUrl: () => '/', imageUrl: (s) => s });
  for (const e of index) {
    const item = catalog.items.find((i) => i.id === e.id);
    const min = Math.min(...item.variants.map((v) => v.price ?? item.price.amount));
    assert.equal(e.price_from, min, e.id);
    assert.equal(formatSearchPrice(e, money, 'ab'), `ab ${money(min, 'CHF')}`);
  }
});

// ------------------------------------------------------------------ QA-20
test('QA-20: Product JSON-LD includes depicts_product images, never mockups or illustrations', () => {
  const ctx = { storeName: 'S', url: 'https://x.example/s/products/p/', currency: 'CHF', origin: 'https://x.example', imageUrl: (s) => `/s/${s}`, preview: false };
  const item = {
    id: 'p',
    title: 'P',
    price: { amount: 54.9, currency: 'CHF' },
    images: [
      { src: 'images/poster.webp', kind: 'illustration', role: 'poster', depicts_product: true },
      { src: 'images/detail.webp', kind: 'illustration', role: 'detail' },
      { src: 'images/mockup.webp', kind: 'lifestyle', depicts_product: false },
      { src: 'images/photo.webp', kind: 'product' },
      { src: '', kind: 'illustration', depicts_product: true },
      { src: 'images/string.webp', kind: 'illustration', depicts_product: 'true' },
    ],
  };
  assert.deepEqual(productJsonLd(item, ctx).image, ['https://x.example/s/images/poster.webp', 'https://x.example/s/images/photo.webp']);
  assert.equal(depictsProduct({ src: 'a.webp', kind: 'illustration' }), false);
  assert.equal(depictsProduct({ src: 'a.webp', kind: 'lifestyle', depicts_product: true }), true);
  assert.equal(depictsProduct(null), false);
});

test('QA-20: Niton posters go into JSON-LD, their detail crops and all Fadenabend images do not', () => {
  const ctx = { storeName: 'S', url: null, currency: 'CHF', origin: 'https://x.example', imageUrl: (s) => `/s/${s}`, preview: false };
  for (const item of readCatalog('niton').items) {
    const expected = item.images.filter((i) => i.role === 'poster').map((i) => `https://x.example/s/${i.src}`);
    assert.ok(expected.length >= 1, item.id);
    assert.deepEqual(productJsonLd(item, ctx).image, expected, item.id);
  }
  for (const item of readCatalog('fadenabend').items) {
    assert.equal(productJsonLd(item, ctx).image, undefined, item.id);
  }
});
