// Checkout: provider adapters selected by stores.json -> checkout.provider.
// Providers: none (default), stripe-checkout (primary, server-backed via
// workers/checkout), stripe-payment-links (fallback, one item per order),
// paypal-standard-cart (DEPRECATED, blocked for live stores).
// See ./types.js for the provider interface, the hard rules (card data is
// never entered on our pages; only redirects/POSTs to hosted provider pages)
// and how to add a server-backed provider.
//
// Build time: resolveCheckout(store, {preview}) decides whether checkout is
// enabled and which PUBLIC config is embedded in the page.
// Browser: beginCheckout(resolved, lines, ctx) hands over to the provider.

import none from './none.js';
import paypalStandardCart from './paypal-standard-cart.js';
import stripePaymentLinks from './stripe-payment-links.js';
import stripeCheckout from './stripe-checkout.js';
import { addonRule } from '../cart-math.js';

/** Result when the cart holds only add-on items (catalog addon_only). */
const ADDON_ONLY = Object.freeze({
  ok: false,
  code: 'addon-only',
  message: 'Add-on items can only be ordered together with another product.',
});

/** @type {Record<string, import('./types.js').CheckoutProvider>} */
export const PROVIDERS = Object.freeze({
  none,
  'paypal-standard-cart': paypalStandardCart,
  'stripe-payment-links': stripePaymentLinks,
  'stripe-checkout': stripeCheckout,
});

export const PROVIDER_IDS = Object.freeze(Object.keys(PROVIDERS));

/** stores.json checkout.status values. */
export const CHECKOUT_STATUSES = Object.freeze([
  'awaiting-configuration', // nothing set up (default)
  'configured', //             public IDs set; NOT verified with a real/test purchase
  'tested', //                 the owner verified an end-to-end purchase; required for live
]);

/**
 * @param {string|undefined|null} id
 * @returns {import('./types.js').CheckoutProvider}
 */
export function getProvider(id) {
  return (id && PROVIDERS[id]) || none;
}

/**
 * @typedef {object} ResolvedCheckout
 * @property {string} provider        provider id actually used ('none' when disabled)
 * @property {string} configuredProvider  provider id from stores.json
 * @property {string} label
 * @property {string} implementation  'builtin' | 'implemented-untested' | 'tested'
 * @property {boolean} enabled        whether the checkout button may hand over to the provider
 * @property {boolean} testMode       enabled in preview for end-to-end testing (sandbox/test links)
 * @property {import('./types.js').CheckoutCapabilities} capabilities
 * @property {Record<string, unknown>} config  PUBLIC config only
 * @property {string[]} problems      configuration problems (build time)
 */

/**
 * Stripe test-mode Payment Links. ASSUMPTION (security review S1): test-mode
 * links have the form https://buy.stripe.com/test_<id>. Stripe's API reference
 * shows exactly this form for a test-mode link ("livemode": false,
 * "url": "https://buy.stripe.com/test_cN25nr0iZ7bUa7meUY",
 * https://docs.stripe.com/api/payment-link/object, accessed 2026-12-08), but it
 * does not state the prefix as a rule. If a real test link from the Dashboard
 * does not match, checkout stays disabled in preview (fails closed) and this
 * pattern must be revisited.
 */
export const STRIPE_TEST_PAYMENT_LINK = /^https:\/\/buy\.stripe\.com\/test_[A-Za-z0-9_]+$/;

/**
 * A preview store with checkout.test_mode must really use test credentials, so
 * that no real money can be taken on a preview store (security review S1).
 * @param {any} cfg  stores.json checkout
 * @returns {string[]} problems
 */
export function testCredentialProblems(cfg) {
  if (cfg?.provider === 'paypal-standard-cart' && cfg.sandbox !== true) {
    return ['checkout.test_mode on a preview store needs checkout.sandbox: true (PayPal sandbox)'];
  }
  if (cfg?.provider === 'stripe-payment-links') {
    const live = Object.entries(cfg.payment_links ?? {}).filter(([, u]) => !STRIPE_TEST_PAYMENT_LINK.test(String(u)));
    if (live.length) {
      return [`checkout.test_mode on a preview store needs test-mode Payment Links (https://buy.stripe.com/test_...): ${live.map(([k]) => k).join(', ')}`];
    }
  }
  // stripe-checkout: enforced by the Worker (catalog mode "test" + a sk_test_/rk_test_ key).
  return [];
}

/**
 * Decide at build time how checkout behaves on this build.
 *
 * Enabled when the provider is not `none`, its config has no problems, and either
 *   - the store is not in preview mode (live), or
 *   - checkout.test_mode is true and checkout.status is 'configured' or 'tested'
 *     (lets the owner run an end-to-end test with sandbox/test credentials
 *     while the store still shows the preview banner). The credentials must
 *     then really be test credentials (testCredentialProblems), otherwise
 *     checkout stays disabled and the reason is listed in `problems`.
 *
 * @param {{checkout?: any}} store
 * @param {{preview: boolean}} opts
 * @returns {ResolvedCheckout}
 */
export function resolveCheckout(store, { preview }) {
  const cfg = store?.checkout ?? { provider: 'none' };
  const provider = getProvider(cfg.provider);
  const problems = cfg.provider && !PROVIDERS[cfg.provider] ? [`unknown checkout provider "${cfg.provider}"`] : [...provider.validateConfig(cfg)];
  const testMode = Boolean(cfg.test_mode) && ['configured', 'tested'].includes(cfg.status);
  if (preview && testMode) problems.push(...testCredentialProblems(cfg));
  const enabled = provider.id !== 'none' && problems.length === 0 && (!preview || testMode);
  const used = enabled ? provider : none;
  return {
    provider: used.id,
    configuredProvider: provider.id,
    label: used.label,
    implementation: used.implementation,
    enabled,
    testMode: enabled && preview && testMode,
    capabilities: used.capabilities,
    config: enabled ? used.publicConfig(cfg) : {},
    problems,
  };
}

/**
 * Browser: can this cart be checked out with the resolved provider?
 * @param {ResolvedCheckout} resolved
 * @param {import('../cart-math.js').CartLine[]} lines
 */
export function canCheckout(resolved, lines) {
  if (!resolved?.enabled) return none.canCheckout(lines, {});
  if (!addonRule(lines).ok) return { ...ADDON_ONLY };
  return getProvider(resolved.provider).canCheckout(lines, resolved.config);
}

/**
 * Browser: start the checkout (redirects to the provider's hosted page).
 * @param {ResolvedCheckout} resolved
 * @param {import('../cart-math.js').CartLine[]} lines
 * @param {import('./types.js').CheckoutContext} ctx
 * @returns {Promise<import('./types.js').CheckoutResult>}
 */
export async function beginCheckout(resolved, lines, ctx) {
  if (!resolved?.enabled) return none.begin(lines, {}, ctx);
  if (!addonRule(lines).ok) return { ...ADDON_ONLY };
  try {
    return await getProvider(resolved.provider).begin(lines, resolved.config, ctx);
  } catch (err) {
    return { ok: false, code: 'error', message: /** @type {Error} */ (err).message };
  }
}
