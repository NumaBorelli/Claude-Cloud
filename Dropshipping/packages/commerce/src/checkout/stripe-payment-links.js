// Stripe Payment Links: one hosted Stripe link per item (or per variant).
// STATUS: implemented, untested.
//
// stores.json:
//   "checkout": { "provider": "stripe-payment-links", "status": "configured",
//                 "payment_links": { "<item-id>": "https://buy.stripe.com/...",
//                                    "<item-id>::<variant-id>": "https://buy.stripe.com/..." },
//                 "adjustable_quantity": false }
//
// SINGLE-ITEM LIMITATION: a Payment Link sells one product (price) per
// payment. The cart can therefore only check out when it holds exactly ONE
// line. With several different items the buyer is asked to check out each
// item separately. The quantity cannot be passed in the URL: it is 1 unless
// "adjustable quantity" was enabled on the link in the Stripe Dashboard (then
// set adjustable_quantity: true and the buyer picks the quantity on Stripe's
// page). Shipping rates, tax and address collection are configured on the
// link in the Stripe Dashboard, not here. The buyer pays on Stripe's hosted
// page (no card data on our pages). Payment-link URLs are public by design.

const LINK = /^https:\/\/buy\.stripe\.com\/[A-Za-z0-9_]+$/;

/**
 * The payment link for a cart line: variant-specific link first, then item link.
 * @param {import('../cart-math.js').CartLine} line
 * @param {{payment_links?: Record<string,string>}} config
 */
export function paymentLinkFor(line, config) {
  const links = config?.payment_links ?? {};
  return links[line.key] ?? links[line.id] ?? null;
}

/** @type {import('./types.js').CheckoutProvider} */
const stripePaymentLinks = {
  id: 'stripe-payment-links',
  label: 'Stripe',
  implementation: 'implemented-untested',
  capabilities: { multiItem: false, quantities: false, server: false },
  validateConfig(config) {
    const problems = [];
    const links = config?.payment_links;
    if (!links || typeof links !== 'object' || !Object.keys(links).length) {
      problems.push('checkout.payment_links is empty (map of item id -> https://buy.stripe.com/... URL)');
    } else {
      for (const [key, url] of Object.entries(links)) {
        if (!LINK.test(String(url))) problems.push(`checkout.payment_links["${key}"] is not a https://buy.stripe.com/ URL`);
      }
    }
    return problems;
  },
  publicConfig(config) {
    /** @type {Record<string,string>} */
    const links = {};
    for (const [key, url] of Object.entries(config?.payment_links ?? {})) {
      if (LINK.test(String(url))) links[key] = String(url);
    }
    return { payment_links: links, adjustable_quantity: Boolean(config?.adjustable_quantity) };
  },
  canCheckout(lines, config) {
    // One link = one line, so an add-on (catalog addon_only) would be bought alone: never allowed.
    if (lines.some((l) => l.addon_only === true)) {
      return { ok: false, code: 'addon-only', message: 'Add-on items can only be ordered together with another product, which this checkout does not support.' };
    }
    if (!lines.length) return { ok: false, code: 'unsupported-cart', message: 'Your cart is empty.' };
    if (lines.length > 1) {
      return {
        ok: false,
        code: 'unsupported-cart',
        message: 'Our checkout handles one product per order. Please check out each product separately.',
      };
    }
    const line = lines[0];
    if (line.qty > 1 && !config?.adjustable_quantity) {
      return {
        ok: false,
        code: 'unsupported-cart',
        message: 'Our checkout handles one unit per order. Please set the quantity to 1.',
      };
    }
    if (!paymentLinkFor(line, config)) {
      return { ok: false, code: 'misconfigured', message: 'This product cannot be ordered online yet.' };
    }
    return { ok: true };
  },
  begin(lines, config, ctx) {
    const check = this.canCheckout(lines, config);
    if (!check.ok) return /** @type {any} */ (check);
    const url = new URL(/** @type {string} */ (paymentLinkFor(lines[0], config)));
    // client_reference_id helps match the payment to the store (letters, digits, - and _ only).
    url.searchParams.set('client_reference_id', `${ctx.store}-${Date.now().toString(36)}`.replace(/[^A-Za-z0-9_-]/g, ''));
    const loc = ctx.location ?? (typeof window !== 'undefined' ? window.location : null);
    if (!loc) return { ok: false, code: 'error', message: 'No window available.' };
    loc.assign(url.toString());
    return { ok: true, code: 'redirected' };
  },
};

export default stripePaymentLinks;
