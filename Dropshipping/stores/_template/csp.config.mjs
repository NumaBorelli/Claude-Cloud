// Content-Security-Policy of this store (security review S7), used by astro.config.mjs.
//
// Astro (`security.csp`) writes a <meta http-equiv="content-security-policy"> into
// every page and adds the hashes of every script and style it bundles or inlines,
// so script-src and style-src need no 'unsafe-inline'. GitHub Pages cannot send
// headers, so the meta tag is the whole policy there. On Cloudflare Pages,
// public/_headers adds what a meta tag cannot carry (frame-ancestors) plus the
// other security headers.
//
// Every allowance below is derived from this store's entry in data/stores.json,
// so nothing has to be edited here when a provider is configured:
//   script-src   'self' (+ hashes) + the analytics script origin, only when analytics is on
//   connect-src  'self' + the checkout Worker origin (checkout.endpoint of stripe-checkout)
//                + the analytics collector, only when analytics is on
//   img-src      'self' + the analytics collector (GoatCounter can count with an image)
//   form-action  'self' + contact.form_endpoint + PayPal (deprecated provider) when configured
// Stripe Checkout and Payment Links leave the site by navigation (location.href),
// which CSP does not restrict, so they need no allowance.
//
// Rules for the store code (or the browser blocks it): no inline style=""
// attributes (use classes, data attributes or CSS custom properties set in CSS),
// no inline event handlers (onclick=...), no executable is:inline scripts (JSON
// data blocks are fine), no third-party origins besides the ones above.
// The policy is not active in `astro dev`; test with a build.
import { loadStore } from '@portfolio/commerce/data';
import { analyticsOrigins } from '@portfolio/commerce/analytics';
import { hasEuMarket } from '@portfolio/commerce/legal';
import { PAYPAL_ENDPOINT, PAYPAL_SANDBOX_ENDPOINT } from '@portfolio/commerce/checkout/paypal-standard-cart';

/** @param {unknown} value @returns {string|null} origin of an https:// URL */
function httpsOrigin(value) {
  try {
    const u = new URL(String(value ?? ''));
    return u.protocol === 'https:' ? u.origin : null;
  } catch {
    return null;
  }
}

/**
 * Where the configured analytics script sends its data. Mirrors
 * @portfolio/commerce/analytics (analyticsScripts), which only lists script origins.
 * @param {any} cfg  stores.json analytics
 */
function analyticsCollectors(cfg) {
  switch (cfg?.provider) {
    case 'goatcounter':
      return [`https://${cfg.code}.goatcounter.com`];
    case 'cloudflare-web-analytics':
      return ['https://cloudflareinsights.com'];
    default:
      return [];
  }
}

/**
 * The parts of the policy that depend on the store config (exported for tests).
 * @param {any} store  loadStore(slug)
 */
export function cspSources(store) {
  // Same rule as src/lib/site.js: stores with an EU market load no analytics.
  const scripts = hasEuMarket(store.markets) ? [] : analyticsOrigins(store.analytics);
  const collectors = scripts.length ? analyticsCollectors(store.analytics) : [];
  const checkout = store.checkout ?? {};
  // The checkout Worker origin is not known until the Worker is deployed. Once
  // checkout.endpoint is set in data/stores.json it is allowed here automatically.
  const worker = checkout.provider === 'stripe-checkout' ? httpsOrigin(checkout.endpoint) : null;
  const paypal = checkout.provider === 'paypal-standard-cart' ? [httpsOrigin(checkout.sandbox ? PAYPAL_SANDBOX_ENDPOINT : PAYPAL_ENDPOINT)] : [];
  const form = httpsOrigin(store.contact?.form_endpoint);
  const list = (/** @type {(string|null)[]} */ xs) => [...new Set(xs.filter(Boolean))].join(' ');
  return {
    script: ["'self'", ...scripts],
    connect: list(["'self'", worker, ...collectors]),
    img: list(["'self'", ...collectors]),
    form: list(["'self'", form, ...paypal]),
  };
}

/**
 * Value for `security.csp` in astro.config.mjs.
 * @param {string} slug
 */
export function cspConfig(slug) {
  const src = cspSources(loadStore(slug));
  return {
    directives: [
      "default-src 'self'",
      `img-src ${src.img}`,
      "font-src 'self'",
      `connect-src ${src.connect}`,
      `form-action ${src.form}`,
      "frame-src 'none'",
      "object-src 'none'",
      "base-uri 'self'",
    ],
    // 'self' must be listed: these resources replace Astro's default.
    scriptDirective: { resources: src.script },
  };
}
