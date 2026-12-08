// Public price list for the server-backed checkout (stripe-checkout provider):
// <base>checkout-catalog.json. The checkout Worker (workers/checkout) reads the
// prices from here, never from the browser. Listed items only.
// `mode` tells the Worker whether this build may take payments: 'live', 'test'
// (preview build with checkout.test_mode: Stripe test key only) or 'disabled'
// (every other build, including all other preview builds: no sessions at all).
import { buildCheckoutCatalog, checkoutCatalogMode } from '@portfolio/commerce/checkout-catalog';
import { buildDate, checkout, items, store, termsVersion, url } from '../lib/site.js';

export function GET() {
  const catalog = buildCheckoutCatalog({
    store,
    items,
    updated: buildDate,
    terms: { url: url('terms/'), version: termsVersion },
    mode: checkoutCatalogMode(checkout),
  });
  return new Response(JSON.stringify(catalog), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
