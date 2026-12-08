// The public price list a server-backed checkout uses (published by every
// store as <base>checkout-catalog.json). Prices come from data/catalog and are
// never taken from the browser. Isomorphic, pure; also used by
// workers/checkout tests.

import { toMinor } from './format.js';

export const MAX_QTY_PER_LINE = 10;

/** Values of checkout-catalog.json `mode`. The checkout Worker refuses everything but 'live' and 'test'. */
export const CHECKOUT_CATALOG_MODES = Object.freeze(['live', 'test', 'disabled']);

/**
 * The `mode` a store build publishes in checkout-catalog.json (security review S1):
 *   'live'      checkout enabled on a live (non-preview) build: the Worker uses the live Stripe key
 *   'test'      checkout enabled on a preview build through checkout.test_mode: the Worker uses the test key
 *   'disabled'  everything else, including every other preview build: the Worker refuses to create sessions
 * Only the stripe-checkout provider uses the Worker; any other provider publishes 'disabled'.
 * @param {{enabled?: boolean, provider?: string, testMode?: boolean}|null|undefined} resolved  resolveCheckout() result
 * @returns {'live'|'test'|'disabled'}
 */
export function checkoutCatalogMode(resolved) {
  if (!resolved?.enabled || resolved.provider !== 'stripe-checkout') return 'disabled';
  return resolved.testMode ? 'test' : 'live';
}

/**
 * @param {object} input
 * @param {any} input.store       store entry
 * @param {any[]} input.items     listed catalog items (variants with numeric price)
 * @param {string} input.updated  YYYY-MM-DD
 * @param {{url: string, version: string}|null} [input.terms]  terms page URL and content version
 * @param {'live'|'test'|'disabled'} [input.mode]  see checkoutCatalogMode(); anything unknown becomes 'disabled'
 */
export function buildCheckoutCatalog({ store, items, updated, terms = null, mode = 'disabled' }) {
  const policies = store.policies ?? {};
  const stripePrices = store.checkout?.stripe_prices ?? {};
  return {
    store: store.slug,
    // 'live' | 'test' | 'disabled'. The checkout Worker refuses 'disabled' (preview builds).
    mode: CHECKOUT_CATALOG_MODES.includes(mode) ? mode : 'disabled',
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
