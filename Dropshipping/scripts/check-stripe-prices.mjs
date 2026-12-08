#!/usr/bin/env node
// Launch gate B7: Stripe Price IDs (stores.json checkout.stripe_prices) must
// match the catalog prices the store shows.
// STATUS: stub, untested against Stripe (no account yet).
//
//   node scripts/check-stripe-prices.mjs [--store <slug>]
//
// Without STRIPE_SECRET_KEY (a restricted key with "Prices: read" is enough)
// the script only checks offline that every Price ID maps to a listed item or
// variant, and exits 0 with a notice. With the key it fetches each Price from
// the Stripe API and fails on a currency or amount mismatch. Never run it with
// the key in CI logs; never commit the key.

import { listedItems, loadCatalog, loadStores } from '../packages/commerce/src/data.js';
import { toMinor } from '../packages/commerce/src/format.js';
import { loadDotEnv, log } from './lib/common.mjs';

loadDotEnv();
const args = process.argv.slice(2);
const only = args.includes('--store') ? args[args.indexOf('--store') + 1] : null;
const key = process.env.STRIPE_SECRET_KEY || '';

/** @returns {Map<string, {minor: number, currency: string}>} line key -> expected price */
function expectedPrices(slug) {
  const map = new Map();
  for (const item of listedItems(loadCatalog(slug))) {
    map.set(item.id, { minor: toMinor(item.price.amount), currency: item.price.currency });
    for (const v of item.variants ?? []) {
      const amount = v.price?.amount ?? v.price ?? item.price.amount;
      map.set(`${item.id}::${v.id}`, { minor: toMinor(amount), currency: item.price.currency });
    }
  }
  return map;
}

let problems = 0;
let compared = 0;
for (const store of loadStores()) {
  if (only && store.slug !== only) continue;
  const prices = store.checkout?.stripe_prices ?? {};
  if (!Object.keys(prices).length) continue;
  const expected = expectedPrices(store.slug);
  for (const [lineKey, priceId] of Object.entries(prices)) {
    const want = expected.get(lineKey);
    if (!want) {
      log.error(`${store.slug}: ${lineKey} -> ${priceId}: not a listed item or variant`);
      problems += 1;
      continue;
    }
    if (!key) continue;
    const res = await fetch(`https://api.stripe.com/v1/prices/${encodeURIComponent(priceId)}`, { headers: { Authorization: `Bearer ${key}` } });
    const price = await res.json().catch(() => null);
    compared += 1;
    if (!res.ok) {
      log.error(`${store.slug}: ${lineKey} -> ${priceId}: Stripe returned ${res.status}`);
      problems += 1;
    } else if (price.currency !== want.currency.toLowerCase() || price.unit_amount !== want.minor) {
      log.error(`${store.slug}: ${lineKey} -> ${priceId}: Stripe ${price.unit_amount} ${price.currency}, catalog ${want.minor} ${want.currency.toLowerCase()}`);
      problems += 1;
    }
  }
}
if (!key) log.warn('STRIPE_SECRET_KEY is not set: only the offline mapping was checked (stub mode).');
console.log(`\ncheck-stripe-prices: ${compared} price(s) compared with Stripe, ${problems} problem(s).`);
process.exit(problems ? 1 : 0);
