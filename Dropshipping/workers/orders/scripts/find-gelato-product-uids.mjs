#!/usr/bin/env node
// Look up candidate Gelato product UIDs for the catalog's print sizes, so that
// the `fulfilment.variants.<id>.product_uid` values in data/catalog/*.json can
// be filled with real identifiers instead of guesses.
//
//   GELATO_API_KEY=... node workers/orders/scripts/find-gelato-product-uids.mjs [--catalog posters] [--size 500x700]
//   (PowerShell: $env:GELATO_API_KEY = '...'; node workers/orders/scripts/find-gelato-product-uids.mjs)
//
// The key comes from the environment only and is never written anywhere. A
// sandbox account's key is enough (catalog reads create nothing).
// Endpoint: POST https://product.gelatoapis.com/v3/catalogs/{catalogUid}/products:search
// with {limit, offset, attributeFilters?} (Gelato product API, catalog "posters"
// in Gelato's own example). The response is scanned for any `productUid` string,
// so a different response layout still works. The script only lists
// candidates: a person picks the UID that matches the store's promise (size,
// portrait, paper named in specs.Papier, unframed) and then runs
// node workers/orders/scripts/build-fulfilment-map.mjs.

import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const API = 'https://product.gelatoapis.com';

/**
 * Every {productUid, attributes} found anywhere in a JSON value.
 * @param {unknown} value
 * @param {{productUid: string, attributes: unknown}[]} [out]
 */
export function collectProductUids(value, out = []) {
  if (Array.isArray(value)) {
    for (const v of value) collectProductUids(v, out);
  } else if (value && typeof value === 'object') {
    const o = /** @type {Record<string, unknown>} */ (value);
    if (typeof o.productUid === 'string') out.push({ productUid: o.productUid, attributes: o.attributes ?? null });
    for (const [k, v] of Object.entries(o)) if (k !== 'attributes') collectProductUids(v, out);
  }
  return out;
}

/**
 * Candidate UIDs for a size like "500x700" (mm). Gelato UIDs carry the size as
 * e.g. "..._500x700-mm_..."; the portrait/landscape order is checked both ways.
 * @param {{productUid: string}[]} products @param {string} size
 */
export function candidatesForSize(products, size) {
  const [w, h] = size.split('x');
  const tokens = [`${w}x${h}`, `${h}x${w}`];
  const seen = new Set();
  return products.filter((p) => tokens.some((t) => p.productUid.includes(t)) && !seen.has(p.productUid) && seen.add(p.productUid));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (name, fallback) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : fallback);
  const catalog = arg('--catalog', 'posters');
  const sizes = process.argv.includes('--size') ? [arg('--size', '')] : ['500x700', '300x400'];
  const key = process.env.GELATO_API_KEY;
  if (!key) {
    console.error('Set GELATO_API_KEY in this shell first (a Gelato sandbox account key is enough). Nothing was requested.');
    process.exit(1);
  }
  if (!/^[a-z0-9-]{1,60}$/.test(catalog)) {
    console.error('bad --catalog');
    process.exit(1);
  }
  const products = [];
  for (let offset = 0; offset < 5000; offset += 100) {
    const res = await fetch(`${API}/v3/catalogs/${catalog}/products:search`, {
      method: 'POST',
      headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ limit: 100, offset }),
    });
    if (!res.ok) {
      console.error(`Gelato answered HTTP ${res.status} for catalog "${catalog}" (offset ${offset}).`);
      process.exit(1);
    }
    const found = collectProductUids(await res.json());
    products.push(...found);
    if (found.length < 100) break;
  }
  console.log(`${products.length} products in catalog "${catalog}"`);
  for (const size of sizes) {
    const c = candidatesForSize(products, size);
    console.log(`\n${size} mm: ${c.length} candidate(s)`);
    for (const p of c) console.log(`  ${p.productUid}${p.attributes ? `  ${JSON.stringify(p.attributes)}` : ''}`);
  }
  console.log('\nPick one UID per variant (size, paper, unframed, portrait) and put it into data/catalog/<store>.json fulfilment.variants.<id>.product_uid.');
}
