// Checkout provider interface (JSDoc only; no runtime code).
//
// HARD RULES for every provider:
//   1. Card data is NEVER entered on our pages. A provider may only hand the
//      buyer over to a page hosted by the payment provider (redirect or form
//      POST). Cloudflare's free-services terms forbid collecting card data on
//      a property that uses free services, and it is the safer design anyway.
//   2. Only PUBLIC identifiers may appear in the browser (merchant ID,
//      payment-link URLs, a public endpoint URL). Secrets never leave a server.
//   3. Prices in the browser can be tampered with. Every order must be checked
//      against the catalog before fulfilment (manual check for client-side
//      providers; server-side re-pricing for server-backed providers).
//
// ADDING A SERVER-BACKED PROVIDER (e.g. Stripe Checkout through a free
// Cloudflare Worker):
//   - Write src/checkout/<id>.js exporting a CheckoutProvider with
//     capabilities.server = true and publicConfig() returning only
//     { endpoint } (the Worker URL).
//   - begin(): POST { store, lines: [{id, variant, qty}] } as JSON to the
//     endpoint, receive { url } of the hosted Stripe Checkout session, then
//     location.assign(url). Send ids and quantities only, never prices: the
//     Worker re-prices from the deployed catalog (e.g. <store>/search-index.json)
//     and holds the secret key as a Worker secret.
//   - Register it in src/checkout/index.js (PROVIDERS) and in
//     schemas/stores.schema.json (checkout.provider enum).
//   - Mark implementation 'implemented-untested' until an end-to-end test
//     purchase was made; only then may the store's checkout.status become 'tested'.

/**
 * @typedef {import('../cart-math.js').CartLine} CartLine
 */

/**
 * @typedef {object} CheckoutCapabilities
 * @property {boolean} multiItem   can pay for several different items in one order
 * @property {boolean} quantities  quantity from the cart is passed to the provider
 * @property {boolean} server      needs a server endpoint
 */

/**
 * @typedef {object} CheckoutContext
 * @property {string} store       store slug
 * @property {string} siteUrl     absolute store root URL with trailing slash (used for return URLs)
 * @property {string} currency    store currency
 * @property {string} lang        store language ('en' | 'de')
 * @property {number|null} shippingMinor  shipping fee for this cart in minor units, null if unknown
 * @property {Document} [document]
 * @property {{ assign(url: string): void }} [location]
 */

/**
 * @typedef {object} CheckoutResult
 * @property {boolean} ok
 * @property {'redirected'|'not-accepting-orders'|'unsupported-cart'|'addon-only'|'misconfigured'|'error'} [code]
 *   addon-only: the cart holds only catalog addon_only items (checked by
 *   canCheckout/beginCheckout in ./index.js before any provider, by
 *   stripe-payment-links for every add-on line, and again by the Worker).
 * @property {string} [message]  human-readable reason when ok is false
 */

/**
 * @typedef {object} CheckoutProvider
 * @property {string} id
 * @property {string} label           shown to buyers, e.g. "PayPal"
 * @property {'builtin'|'implemented-untested'|'tested'|'deprecated'} implementation  status of the CODE
 * @property {CheckoutCapabilities} capabilities
 * @property {(config: any) => string[]} validateConfig
 *   Build time. Problems with the stores.json checkout object; [] when usable.
 * @property {(config: any) => Record<string, unknown>} publicConfig
 *   Build time. The whitelisted public fields that are embedded in the page.
 * @property {(lines: CartLine[], config: any) => {ok: boolean, code?: string, message?: string}} canCheckout
 *   Browser. Whether this cart can be paid with this provider.
 * @property {(lines: CartLine[], config: any, ctx: CheckoutContext) => CheckoutResult | Promise<CheckoutResult>} begin
 *   Browser. Hands the buyer over to the hosted payment page.
 */

export {};
