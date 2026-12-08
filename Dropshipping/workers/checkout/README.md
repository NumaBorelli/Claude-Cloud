# Checkout Worker (`stripe-checkout` provider)

Status: **implemented, untested**. No Stripe or Cloudflare account exists yet, and no end-to-end payment has been made. Design: `research/legal/payments.md` section 5a. Security review: `research/security/README.md` (S1, S2, S12, S14).

## What it does

1. The store's cart page POSTs `{store, lang, lines: [{id, variant, qty}]}` to `/checkout`. It sends no prices.
2. The Worker checks the `Origin` against the stores in `STORES` and, if the `CHECKOUT_LIMITER` binding exists, applies a per-IP rate limit. It refuses bodies over 8 KB (by `Content-Length` before reading, and while reading).
3. It loads `<store base>checkout-catalog.json`, which the store build publishes from `data/catalog` (listed items only), and reads its **`mode`**:

   | `mode` | Published by | Worker |
   |---|---|---|
   | `disabled` | every preview build, and every build whose checkout is off or not `stripe-checkout` | **403**, no session |
   | `test` | a preview build with `checkout.test_mode: true` and status `configured`/`tested` | uses `STRIPE_TEST_SECRET_KEY`, which must start with `rk_test_` or `sk_test_` |
   | `live` | a live (non-preview) build | uses `STRIPE_SECRET_KEY`, which must start with `rk_live_` or `sk_live_` |

   A key whose prefix does not match the mode gives a 500 ("Checkout is not configured."), and the reason (never the key) is logged. So a preview store can never create a live session, even while the live key is set for another store.
4. It rejects unknown items, missing variants, more than `max_qty_per_line` pieces and more than `MAX_LINES` lines. Item and variant lookups use own properties only.
5. It creates a Stripe Checkout Session with these settings:
   - `mode=payment`, with `price_data` from the catalog (the shown price is the charged price). Stripe Price IDs from `checkout.stripe_prices` are used **only** when `USE_STRIPE_PRICES = "1"`; Stripe then charges the Price's own amount, so run `npm run check:stripe-prices` before every deploy if you turn it on;
   - `expires_at` 60 minutes after creation (Stripe allows 30 minutes to 24 hours);
   - shipping from the store policies, and shipping countries from `ships_to`;
   - phone collection, plus the terms consent with the store's terms URL and **terms version**;
   - `metadata.store`, `metadata.terms_version`, and a `payment_intent_data.description` that carries the terms version. That description appears on Stripe's receipt;
   - the order lines in `metadata.lines_parts` / `metadata.lines_0` … (`<item>[/<variant>]*<qty>`, comma-separated, at most 500 characters per value). Only ids and quantities. The orders Worker (`workers/orders`) reads them from the signed `checkout.session.completed` event, so it needs no Stripe key;
   - `success_url` = `<base>cart/?checkout=success` (no session ID in the URL), `cancel_url` = `<base>cart/?checkout=cancelled`.
6. It returns `{url}`. The browser goes to Stripe's hosted page. **Card data never touches the Worker or our pages.**

## Configuration

| Name | Kind | Meaning |
|---|---|---|
| `STORES` | var | JSON: store slug -> public base URL (ends with `/`) |
| `MAX_LINES` | var | optional, default 20 |
| `TERMS_CONSENT` | var | `required` (default) or `off` |
| `USE_STRIPE_PRICES` | var | `"1"` to charge Stripe Price IDs; default `"0"` (catalog `price_data`) |
| `STRIPE_TEST_SECRET_KEY` | secret | **restricted** test key (`rk_test_...`), used for `mode: test` |
| `STRIPE_SECRET_KEY` | secret | **restricted** live key (`rk_live_...`), used for `mode: live` |
| `CHECKOUT_LIMITER` | binding, optional | Workers rate limiting, keyed by client IP; commented out in `wrangler.toml` |

Both keys are restricted keys with only "Checkout Sessions: write" (add "Prices: read" only if `USE_STRIPE_PRICES` is on). The Worker accepts `sk_` keys too, but do not use a full secret key.

## Setup (tasks for the owner, after the accounts exist)

1. In the Stripe Dashboard:
   - create a **restricted test key** with "Checkout Sessions: write" (in test mode / a sandbox);
   - enter the terms URL under Settings > Public details (needed for `consent_collection`; otherwise set `TERMS_CONSENT = "off"`);
   - review the Radar rules against card testing and keep 3D Secure on, because `Origin` is not authentication and any script can create sessions;
   - enable TWINT if wanted.
2. In `workers/checkout/`:
   - `npx wrangler deploy`
   - `npx wrangler secret put STRIPE_TEST_SECRET_KEY` (paste the restricted test key; never commit it, never put it in `wrangler.toml`).
   - For `wrangler dev`, secrets go into `.dev.vars`, which must never be committed.
3. Set `STORES` in `wrangler.toml` to the store URLs, e.g. `'{"desk-calm":"https://desk-calm.pages.dev/"}'`, and deploy again.
4. In `data/stores.json`, set `"checkout": {"provider": "stripe-checkout", "status": "configured", "test_mode": true, "endpoint": "https://portfolio-checkout.<account>.workers.dev/checkout"}`. The preview build then publishes `mode: "test"`.
5. Test end to end in test mode:
   - buy once with a Stripe test card, then check the receipt (terms version), the shipping and the session expiry;
   - only then set `"status": "tested"`.
6. At launch only: create the **restricted live key** and run `npx wrangler secret put STRIPE_SECRET_KEY`. Live builds publish `mode: "live"`; preview builds of every other store keep publishing `disabled` (or `test`) and can never reach the live key.
7. Optional rate limit: first confirm that the Workers Rate Limiting binding is available on the Free plan without cost (Cloudflare's binding page did not say so on 2026-12-08), then uncomment the `[[ratelimits]]` block in `wrangler.toml`. The privacy notice already mentions the short per-IP counter.

## Not implemented

- Anything after the payment, in this Worker. The webhook (`checkout.session.completed` and the delayed-payment events) goes to a separate Worker, `workers/orders`. It stores the order without personal data and creates the Gelato draft order. See `workers/orders/README.md`.
- A bot check (for example Turnstile). It would be a third-party script and needs a privacy-notice entry.
- The rate limit is per IP and per Cloudflare location: it slows down a single client, not distributed card testing. Stripe Radar and 3DS are the main defence.

Tests: `npm test` from the project root runs `test/worker.test.mjs` with a mocked `fetch` (no network).
