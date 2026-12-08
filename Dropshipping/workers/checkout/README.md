# Checkout Worker (`stripe-checkout` provider)

Status: **implemented, untested**. No Stripe or Cloudflare account exists yet, and no end-to-end payment has been made. Design: `research/legal/payments.md` section 5a.

## What it does

1. The store's cart page POSTs `{store, lang, lines: [{id, variant, qty}]}` to `/checkout`. It sends no prices.
2. The Worker checks the `Origin` against the stores in `STORES`. It then loads `<store base>checkout-catalog.json`, which the store build publishes from `data/catalog` (listed items only). It rejects unknown items, missing variants, more than `max_qty_per_line` pieces, more than `MAX_LINES` lines and bodies over 8 KB.
3. It creates a Stripe Checkout Session with these settings:
   - `mode=payment`, with prices from the catalog (or Stripe Price IDs from `checkout.stripe_prices`);
   - shipping from the store policies, and shipping countries from `ships_to`;
   - phone collection, plus the terms consent with the store's terms URL and **terms version**;
   - `metadata.store`, `metadata.terms_version`, and a `payment_intent_data.description` that carries the terms version. That description appears on Stripe's receipt.
4. It returns `{url}`. The browser goes to Stripe's hosted page. **Card data never touches the Worker or our pages.**

## Setup (tasks for the owner, after the accounts exist)

1. In the Stripe Dashboard:
   - create a **restricted key** with "Checkout Sessions: write" (add "Prices: read" if `stripe_prices` is used);
   - enter the terms URL under Settings > Public details (needed for `consent_collection`; otherwise set `TERMS_CONSENT = "off"`);
   - enable TWINT if wanted.
2. In `workers/checkout/`:
   - `npx wrangler deploy`
   - `npx wrangler secret put STRIPE_SECRET_KEY` (paste the restricted key; never commit it).
3. Set `STORES` in `wrangler.toml` to the live store URLs, e.g. `'{"desk-calm":"https://desk-calm.pages.dev/"}'`, and deploy again.
4. In `data/stores.json`, set `"checkout": {"provider": "stripe-checkout", "status": "configured", "endpoint": "https://portfolio-checkout.<account>.workers.dev/checkout"}`.
5. Test in Stripe test mode:
   - use a `sk_test_` restricted key and `"test_mode": true` on the store;
   - buy once, then check the receipt (terms version) and the shipping;
   - only then set `"status": "tested"`.

## Not implemented

- The webhook (`checkout.session.completed`) for automatic order records. Orders are read in the Stripe Dashboard.
- Rate limiting beyond Cloudflare's defaults.

Tests: `npm test` from the project root runs `test/worker.test.mjs` with a mocked `fetch` (no network).
