// PayPal Payments Standard, "cart upload" (cmd=_cart, upload=1).
// STATUS: DEPRECATED. Implemented, untested, and NOT ALLOWED FOR LIVE STORES:
// the preview gate blocks `live` with this provider (PROVIDERS_BLOCKED_FOR_LIVE).
// PayPal marks this integration as deprecated ("should not be used for new
// integrations"), and amounts built in the browser can be tampered with
// (research/legal/payments.md 5d). Kept only for sandbox experiments; use
// stripe-checkout (server-side prices) instead.
//
// How it works: the browser builds a form with the cart lines and POSTs it to
// PayPal. The buyer pays on PayPal's own hosted page (no card data on our pages).
// Only the PUBLIC merchant ID is needed (PayPal: Account settings, "PayPal
// Merchant ID", 13 characters). Never use the account email here: the
// repository is public and the email would be personal data.
//
// stores.json:
//   "checkout": { "provider": "paypal-standard-cart", "status": "configured",
//                 "merchant_id": "ABCDEFGHIJKLM", "sandbox": false }
//
// KNOWN LIMITATION: amounts are sent from the browser and can be altered by
// the buyer. Before ordering from the supplier, check every PayPal payment
// against the catalog price (fulfilment is manual anyway). A server-backed
// provider (see types.js) removes this limitation.

import { fromMinor, toMinor } from '../format.js';

export const PAYPAL_ENDPOINT = 'https://www.paypal.com/cgi-bin/webscr';
export const PAYPAL_SANDBOX_ENDPOINT = 'https://www.sandbox.paypal.com/cgi-bin/webscr';
const MERCHANT_ID = /^[A-Z0-9]{13}$/;
const PAYPAL_CURRENCIES = ['CHF', 'EUR', 'USD', 'GBP'];

/**
 * Build the form fields for a PayPal cart upload. Pure; unit-tested.
 * @param {import('../cart-math.js').CartLine[]} lines
 * @param {{merchant_id: string, sandbox?: boolean}} config
 * @param {{siteUrl: string, currency: string, store: string, lang?: string, shippingMinor?: number|null}} ctx
 * @returns {{ action: string, fields: [string, string][] }}
 */
export function buildPaypalCartForm(lines, config, ctx) {
  /** @type {[string, string][]} */
  const fields = [
    ['cmd', '_cart'],
    ['upload', '1'],
    ['business', config.merchant_id],
    ['currency_code', ctx.currency],
    ['charset', 'utf-8'],
    ['no_shipping', '2'], // buyer must provide a shipping address
    ['rm', '1'],
    ['return', `${ctx.siteUrl}cart/?checkout=success`],
    ['cancel_return', `${ctx.siteUrl}cart/?checkout=cancelled`],
    ['shopping_url', ctx.siteUrl],
    ['custom', ctx.store],
    ['lc', ctx.lang === 'de' ? 'de_CH' : 'en_US'],
  ];
  lines.forEach((line, i) => {
    const n = i + 1;
    const name = line.variant_label ? `${line.title} (${line.variant_label})` : line.title;
    fields.push([`item_name_${n}`, name.slice(0, 127)]);
    fields.push([`item_number_${n}`, line.key.slice(0, 127)]);
    fields.push([`amount_${n}`, fromMinor(toMinor(line.price)).toFixed(2)]);
    fields.push([`quantity_${n}`, String(line.qty)]);
  });
  if (ctx.shippingMinor && ctx.shippingMinor > 0) {
    fields.push(['handling_cart', fromMinor(ctx.shippingMinor).toFixed(2)]);
  }
  return { action: config.sandbox ? PAYPAL_SANDBOX_ENDPOINT : PAYPAL_ENDPOINT, fields };
}

/** @type {import('./types.js').CheckoutProvider} */
const paypalStandardCart = {
  id: 'paypal-standard-cart',
  label: 'PayPal',
  implementation: 'deprecated',
  capabilities: { multiItem: true, quantities: true, server: false },
  validateConfig(config) {
    const problems = [];
    if (!config?.merchant_id) problems.push('checkout.merchant_id is missing (PayPal Merchant ID, 13 characters)');
    else if (String(config.merchant_id).includes('@'))
      problems.push('checkout.merchant_id must be the PayPal Merchant ID, not an email address (the repo is public)');
    else if (!MERCHANT_ID.test(String(config.merchant_id)))
      problems.push('checkout.merchant_id does not look like a PayPal Merchant ID (13 uppercase letters/digits)');
    return problems;
  },
  publicConfig(config) {
    return { merchant_id: String(config?.merchant_id ?? ''), sandbox: Boolean(config?.sandbox) };
  },
  canCheckout(lines, config) {
    if (!lines.length) return { ok: false, code: 'unsupported-cart', message: 'Your cart is empty.' };
    if (!config?.merchant_id) return { ok: false, code: 'misconfigured', message: 'Checkout is not configured.' };
    const currencies = new Set(lines.map((l) => l.currency));
    if (currencies.size > 1)
      return { ok: false, code: 'unsupported-cart', message: 'All items must use the same currency.' };
    if (!PAYPAL_CURRENCIES.includes([...currencies][0]))
      return { ok: false, code: 'unsupported-cart', message: 'This currency is not supported.' };
    return { ok: true };
  },
  begin(lines, config, ctx) {
    const check = this.canCheckout(lines, config);
    if (!check.ok) return /** @type {any} */ (check);
    const doc = ctx.document ?? (typeof document !== 'undefined' ? document : null);
    if (!doc) return { ok: false, code: 'error', message: 'No document available.' };
    const { action, fields } = buildPaypalCartForm(lines, config, ctx);
    const form = doc.createElement('form');
    form.method = 'post';
    form.action = action;
    form.acceptCharset = 'utf-8';
    form.hidden = true;
    for (const [name, value] of fields) {
      const input = doc.createElement('input');
      input.type = 'hidden';
      input.name = name;
      input.value = value;
      form.appendChild(input);
    }
    doc.body.appendChild(form);
    form.submit();
    return { ok: true, code: 'redirected' };
  },
};

export default paypalStandardCart;
