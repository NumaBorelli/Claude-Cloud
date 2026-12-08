// Stripe Checkout through a server endpoint (Cloudflare Worker, workers/checkout/).
// STATUS: implemented, untested (no Stripe account exists yet).
//
// The browser sends ONLY item ids, variant ids and quantities. The Worker looks
// up the prices in the store's published checkout-catalog.json, creates a
// Stripe Checkout Session with the secret key it keeps as a Worker secret, and
// returns the hosted session URL. The buyer pays on Stripe's page (cards, and
// TWINT once enabled in the Stripe Dashboard); no card data on our pages.
// Design: research/legal/payments.md section 5a.
//
// stores.json:
//   "checkout": { "provider": "stripe-checkout", "status": "configured",
//                 "endpoint": "https://<worker>.<account>.workers.dev/checkout" }

const ENDPOINT = /^https:\/\/[^\s/]+\/\S*$/;
const STRIPE_HOSTED = /^https:\/\/checkout\.stripe\.com\//;

/** @type {import('./types.js').CheckoutProvider} */
const stripeCheckout = {
  id: 'stripe-checkout',
  label: 'Stripe',
  implementation: 'implemented-untested',
  capabilities: { multiItem: true, quantities: true, server: true },
  validateConfig(config) {
    if (!config?.endpoint) return ['checkout.endpoint is missing (URL of the checkout Worker)'];
    if (!ENDPOINT.test(String(config.endpoint))) return ['checkout.endpoint must be an https:// URL'];
    return [];
  },
  publicConfig(config) {
    return { endpoint: String(config?.endpoint ?? '') };
  },
  canCheckout(lines, config) {
    if (!lines.length) return { ok: false, code: 'unsupported-cart', message: 'Your cart is empty.' };
    if (!config?.endpoint) return { ok: false, code: 'misconfigured', message: 'Checkout is not configured.' };
    return { ok: true };
  },
  async begin(lines, config, ctx) {
    const check = this.canCheckout(lines, config);
    if (!check.ok) return /** @type {any} */ (check);
    const doFetch = /** @type {any} */ (ctx).fetch ?? globalThis.fetch;
    let data = null;
    let status = 0;
    try {
      const res = await doFetch(config.endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          store: ctx.store,
          lang: ctx.lang,
          // ids and quantities only: prices are looked up on the server
          lines: lines.map((l) => ({ id: l.id, variant: l.variant ?? null, qty: l.qty })),
        }),
      });
      status = res.status;
      data = await res.json().catch(() => null);
    } catch {
      return { ok: false, code: 'error', message: 'Checkout is temporarily unavailable. Please try again later.' };
    }
    if (status !== 200 || !data?.url) {
      return { ok: false, code: 'error', message: data?.error || 'Checkout is temporarily unavailable. Please try again later.' };
    }
    if (!STRIPE_HOSTED.test(String(data.url))) return { ok: false, code: 'error', message: 'Unexpected checkout address.' };
    const loc = ctx.location ?? (typeof window !== 'undefined' ? window.location : null);
    if (!loc) return { ok: false, code: 'error', message: 'No window available.' };
    loc.assign(data.url);
    return { ok: true, code: 'redirected' };
  },
};

export default stripeCheckout;
