// The public price list a server-backed checkout uses (published by every
// store as <base>checkout-catalog.json). Prices come from data/catalog and are
// never taken from the browser. Isomorphic, pure; also used by
// workers/checkout tests.

import { toMinor } from './format.js';

export const MAX_QTY_PER_LINE = 10;

/**
 * @param {object} input
 * @param {any} input.store       store entry
 * @param {any[]} input.items     listed catalog items (variants with numeric price)
 * @param {string} input.updated  YYYY-MM-DD
 * @param {{url: string, version: string}|null} [input.terms]  terms page URL and content version
 */
export function buildCheckoutCatalog({ store, items, updated, terms = null }) {
  const policies = store.policies ?? {};
  const stripePrices = store.checkout?.stripe_prices ?? {};
  return {
    store: store.slug,
    currency: store.currency,
    updated,
    ships_to: policies.ships_to ?? store.markets ?? [],
    shipping: {
      fee_minor: policies.shipping_fee ? toMinor(policies.shipping_fee.amount) : null,
      free_from_minor: policies.free_shipping_from ? toMinor(policies.free_shipping_from.amount) : null,
    },
    max_qty_per_line: MAX_QTY_PER_LINE,
    terms,
    items: Object.fromEntries(
      items.map((item) => [
        item.id,
        {
          title: item.title,
          price_minor: toMinor(item.price.amount),
          addon_only: item.addon_only === true,
          stripe_price: stripePrices[item.id] ?? null,
          variants: Object.fromEntries(
            (item.variants ?? []).map((v) => [
              v.id,
              { label: v.label, price_minor: toMinor(v.price ?? item.price.amount), stripe_price: stripePrices[`${item.id}::${v.id}`] ?? null },
            ]),
          ),
        },
      ]),
    ),
  };
}
