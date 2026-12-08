// Public price list for the server-backed checkout (stripe-checkout provider):
// <base>checkout-catalog.json. The checkout Worker (workers/checkout) reads the
// prices from here, never from the browser. Listed items only.
import { buildCheckoutCatalog } from '@portfolio/commerce/checkout-catalog';
import { buildDate, items, store, termsVersion, url } from '../lib/site.js';

export function GET() {
  const catalog = buildCheckoutCatalog({
    store,
    items,
    updated: buildDate,
    terms: { url: url('terms/'), version: termsVersion },
  });
  return new Response(JSON.stringify(catalog), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
