// Checkout Worker (Cloudflare Workers, free plan): creates Stripe Checkout
// Sessions for the static stores. STATUS: implemented, untested (no Stripe or
// Cloudflare account exists yet). Design: research/legal/payments.md 5a.
//
//   POST /checkout   {store, lang, lines: [{id, variant, qty}]}
//   -> 200 {url}     hosted Stripe Checkout page (the browser redirects there)
//
// Security model
//   - The browser sends ids and quantities only. Prices, titles, shipping and
//     allowed countries come from the store's published checkout-catalog.json
//     (built from data/catalog), never from the request.
//   - Add-on items (catalog addon_only) are rejected unless the order also
//     contains a main item.
//   - STRIPE_SECRET_KEY is a Worker secret (wrangler secret put). Use a
//     restricted key (Checkout Sessions: write). Never in the repo or browser.
//   - CORS and the Origin check allow only the origins of the configured stores.
//   - Card data never touches this Worker or the store pages: Stripe hosts the
//     payment page.
//
// Configuration (wrangler.toml [vars]):
//   STORES       JSON object: store slug -> public base URL of the store,
//                e.g. {"desk-calm": "https://desk-calm.pages.dev/"}
//   MAX_LINES    optional, default 20
//   TERMS_CONSENT  "required" (default) or "off": Stripe's terms checkbox
//                (needs the terms URL in the Stripe Dashboard public details)

const STRIPE_API = 'https://api.stripe.com/v1/checkout/sessions';
const MAX_BODY_BYTES = 8 * 1024;
const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;
const VARIANT = /^[a-z0-9][a-z0-9-]{0,39}$/;
const STRIPE_PRICE = /^price_[A-Za-z0-9]+$/;
const SHIPPING_LABEL = { de: 'Versand', en: 'Shipping' };

/** Error with an HTTP status and a public message (never internal details). */
class HttpError extends Error {
  /** @param {number} status @param {string} message */
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** @param {any} env @returns {Record<string, string>} slug -> base URL ending in / */
export function parseStores(env) {
  let raw;
  try {
    raw = typeof env.STORES === 'string' ? JSON.parse(env.STORES) : env.STORES;
  } catch {
    throw new HttpError(500, 'Checkout is not configured.');
  }
  const out = {};
  for (const [slug, base] of Object.entries(raw ?? {})) {
    if (!ID.test(slug) || typeof base !== 'string' || !/^https:\/\/[^\s/]+\/\S*$/.test(base)) continue;
    out[slug] = base.endsWith('/') ? base : `${base}/`;
  }
  return out;
}

/**
 * Flatten nested params to Stripe's form encoding: a[b][0][c]=v.
 * @param {Record<string, any>} params
 */
export function formEncode(params) {
  const body = new URLSearchParams();
  const walk = (value, key) => {
    if (value === undefined || value === null) return;
    if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${key}[${i}]`));
    else if (typeof value === 'object') for (const [k, v] of Object.entries(value)) walk(v, key ? `${key}[${k}]` : k);
    else body.append(key, String(value));
  };
  walk(params, '');
  return body;
}

/**
 * Validate the request lines against the published catalog.
 * @param {any} body
 * @param {any} catalog  checkout-catalog.json
 * @param {{maxLines: number}} opts
 */
export function priceLines(body, catalog, { maxLines }) {
  const lines = body?.lines;
  if (!Array.isArray(lines) || lines.length === 0) throw new HttpError(400, 'The cart is empty.');
  if (lines.length > maxLines) throw new HttpError(400, 'Too many different products in one order.');
  const maxQty = Number(catalog.max_qty_per_line) || 10;
  const merged = new Map();
  for (const line of lines) {
    const id = String(line?.id ?? '');
    const variant = line?.variant == null || line.variant === '' ? null : String(line.variant);
    const qty = line?.qty;
    if (!ID.test(id) || (variant !== null && !VARIANT.test(variant))) throw new HttpError(400, 'Invalid product.');
    if (!Number.isInteger(qty) || qty < 1) throw new HttpError(400, 'Invalid quantity.');
    const item = catalog.items?.[id];
    if (!item) throw new HttpError(409, 'A product in your cart is no longer available. Please reload the cart.');
    const hasVariants = item.variants && Object.keys(item.variants).length > 0;
    if (hasVariants && variant === null) throw new HttpError(409, 'Please choose a variant.');
    const v = variant === null ? null : item.variants?.[variant];
    if (variant !== null && !v) throw new HttpError(409, 'A product variant in your cart is no longer available. Please reload the cart.');
    const key = `${id}::${variant ?? ''}`;
    const prev = merged.get(key);
    const total = (prev?.qty ?? 0) + qty;
    if (total > maxQty) throw new HttpError(400, `At most ${maxQty} pieces per product.`);
    const unit = v ? v.price_minor : item.price_minor;
    if (!Number.isInteger(unit) || unit <= 0) throw new HttpError(409, 'A product in your cart has no price.');
    merged.set(key, {
      id,
      variant,
      qty: total,
      unit_minor: unit,
      name: v ? `${item.title} (${v.label})` : item.title,
      stripe_price: (v ? v.stripe_price : item.stripe_price) ?? null,
      addon_only: item.addon_only === true,
    });
  }
  const result = [...merged.values()];
  // Add-on items (catalog addon_only) need at least one main item in the same order.
  if (result.every((l) => l.addon_only)) throw new HttpError(409, 'Add-on items can only be ordered together with another product.');
  return result;
}

/**
 * Build the Checkout Session parameters.
 * @param {object} input
 */
export function sessionParams({ slug, base, lang, catalog, lines, termsConsent, reference }) {
  const currency = String(catalog.currency || 'CHF').toLowerCase();
  const subtotal = lines.reduce((sum, l) => sum + l.unit_minor * l.qty, 0);
  const fee = catalog.shipping?.fee_minor;
  const freeFrom = catalog.shipping?.free_from_minor;
  const shipping = fee == null ? null : freeFrom != null && subtotal >= freeFrom ? 0 : fee;
  const termsVersion = catalog.terms?.version ?? null;
  const termsUrl = catalog.terms?.url ? new URL(catalog.terms.url, base).toString() : null;
  const locale = lang === 'en' ? 'en' : 'de';
  const shipsTo = (catalog.ships_to ?? []).filter((c) => /^[A-Z]{2}$/.test(c));
  if (!shipsTo.length) throw new HttpError(500, 'Checkout is not configured.');
  const description = `${slug} order${termsVersion ? ` · terms version ${termsVersion}` : ''}`;
  return {
    mode: 'payment',
    locale,
    client_reference_id: reference,
    success_url: `${base}cart/?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}cart/?checkout=cancelled`,
    line_items: lines.map((l) =>
      l.stripe_price && STRIPE_PRICE.test(l.stripe_price)
        ? { price: l.stripe_price, quantity: l.qty }
        : { price_data: { currency, unit_amount: l.unit_minor, product_data: { name: l.name } }, quantity: l.qty },
    ),
    shipping_address_collection: { allowed_countries: shipsTo },
    shipping_options:
      shipping == null
        ? undefined
        : [{ shipping_rate_data: { type: 'fixed_amount', display_name: SHIPPING_LABEL[locale], fixed_amount: { amount: shipping, currency } } }],
    phone_number_collection: { enabled: true },
    consent_collection: termsConsent ? { terms_of_service: 'required' } : undefined,
    custom_text:
      termsConsent && termsUrl
        ? {
            terms_of_service_acceptance: {
              message:
                locale === 'de'
                  ? `Ich akzeptiere die [AGB](${termsUrl}) (Version ${termsVersion ?? '-'}).`
                  : `I accept the [terms and conditions](${termsUrl}) (version ${termsVersion ?? '-'}).`,
            },
          }
        : undefined,
    metadata: { store: slug, terms_version: termsVersion ?? '' },
    // The description appears on Stripe's receipt email (the order confirmation): G5.
    payment_intent_data: { description, metadata: { store: slug, terms_version: termsVersion ?? '' } },
  };
}

/** @param {string|null} origin @param {string[]} allowed */
function corsHeaders(origin, allowed) {
  const headers = { Vary: 'Origin', 'Cache-Control': 'no-store' };
  if (origin && allowed.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
    headers['Access-Control-Max-Age'] = '600';
  }
  return headers;
}

/**
 * @param {Request} request
 * @param {any} env
 * @param {{fetch?: typeof fetch, random?: () => string}} [deps]
 */
export async function handleRequest(request, env, deps = {}) {
  const doFetch = deps.fetch ?? fetch;
  const origin = request.headers.get('Origin');
  let stores = {};
  let allowed = [];
  const json = (status, data) =>
    new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders(origin, allowed) } });
  try {
    stores = parseStores(env);
    allowed = Object.values(stores).map((b) => new URL(b).origin);
    const url = new URL(request.url);
    if (url.pathname !== '/checkout' && url.pathname !== '/') throw new HttpError(404, 'Not found.');
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin, allowed) });
    if (request.method !== 'POST') throw new HttpError(405, 'Method not allowed.');
    if (!origin || !allowed.includes(origin)) throw new HttpError(403, 'Origin not allowed.');
    if (!(request.headers.get('Content-Type') || '').startsWith('application/json')) throw new HttpError(415, 'Send JSON.');
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) throw new HttpError(413, 'Request too large.');
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      throw new HttpError(400, 'Invalid JSON.');
    }
    const slug = String(body?.store ?? '');
    const base = stores[slug];
    if (!base) throw new HttpError(404, 'Unknown store.');
    if (new URL(base).origin !== origin) throw new HttpError(403, 'Origin not allowed for this store.');
    if (!env.STRIPE_SECRET_KEY) throw new HttpError(500, 'Checkout is not configured.');

    const catalogRes = await doFetch(`${base}checkout-catalog.json`, { cf: { cacheTtl: 60 } });
    if (!catalogRes.ok) throw new HttpError(502, 'Checkout is temporarily unavailable.');
    const catalog = await catalogRes.json();
    if (catalog?.store !== slug) throw new HttpError(502, 'Checkout is temporarily unavailable.');

    const lines = priceLines(body, catalog, { maxLines: Number(env.MAX_LINES) || 20 });
    const reference = `${slug}-${(deps.random ?? (() => crypto.randomUUID().slice(0, 8)))()}`;
    const params = sessionParams({
      slug,
      base,
      lang: body?.lang,
      catalog,
      lines,
      termsConsent: env.TERMS_CONSENT !== 'off',
      reference,
    });
    const stripeRes = await doFetch(STRIPE_API, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formEncode(params).toString(),
    });
    const session = await stripeRes.json().catch(() => null);
    if (!stripeRes.ok || typeof session?.url !== 'string') {
      // Log only Stripe's error type/code, never the key or the request.
      console.log('stripe error', stripeRes.status, session?.error?.type ?? '', session?.error?.code ?? '');
      throw new HttpError(502, 'Checkout is temporarily unavailable. Please try again later.');
    }
    return json(200, { url: session.url, reference });
  } catch (err) {
    if (err instanceof HttpError) return json(err.status, { error: err.message });
    console.log('checkout worker error', /** @type {Error} */ (err)?.name ?? 'Error');
    return json(500, { error: 'Checkout is temporarily unavailable. Please try again later.' });
  }
}

export default {
  /** @param {Request} request @param {any} env */
  fetch(request, env) {
    return handleRequest(request, env);
  },
};
