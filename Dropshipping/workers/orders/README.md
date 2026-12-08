# Orders Worker (`workers/orders`)

Status: **implemented, tested with mocks, not deployed.** No Cloudflare, Stripe or Gelato account exists yet. No real API call has been made, and the Gelato product UIDs are still `null`. Facts were checked on 2026-12-08 (see "Sources"); points that could not be verified are listed under "Unverified".

It closes the gap after Stripe Checkout:

```
customer pays (Stripe Checkout, workers/checkout)
   │  checkout.session.completed / async_payment_succeeded / async_payment_failed, charge.refunded
   ▼
POST /stripe/webhook/{live|test}   signature check (HMAC-SHA256, 5-min tolerance), idempotent
   │  order record in D1: references, products, amounts, status (NO name/address/email/phone)
   ▼
Gelato API: POST /v4/orders  orderType "draft"   ← shipping address taken from the signed event, never stored
   │  print file: signed, expiring link to this Worker (/f/...), file chunks in Workers KV
   ▼
owner confirms the draft in the Gelato dashboard (default)   or   GELATO_AUTO_CONFIRM="1"
   ▼
Gelato webhook /gelato/webhook/{live|test}  +  cron poll every 3 h  →  in_production → shipped (tracking) → delivered
```

Everything runs on free plans: Workers Free, D1 and KV (no card). R2 is **not** used, because its setup adds an R2 subscription through a checkout flow.

## Why a separate Worker

- **Fewer secrets in one place.** The checkout Worker holds the Stripe secret keys. This Worker holds only webhook signing secrets, Gelato keys and the file-link key. It needs **no Stripe API key**: the checkout Worker writes the order lines into the session metadata (`lines_parts`, `lines_0` …) when it creates the session, and Stripe returns them in the signed event.
- **Different bindings and triggers.** It needs D1, KV and a Cron Trigger. The checkout Worker needs none of them.
- **The public `/checkout` surface stays small.** A bug here cannot affect session creation, and the other way round.

## Routes

| Route | Purpose | Auth |
|---|---|---|
| `POST /stripe/webhook/live` | Stripe live-mode events | `Stripe-Signature` with `STRIPE_WEBHOOK_SECRET`; `event.livemode` must be `true` |
| `POST /stripe/webhook/test` | Stripe test-mode events | `STRIPE_TEST_WEBHOOK_SECRET`; `livemode` must be `false` |
| `POST /gelato/webhook/live` | Gelato events, main account | header `GELATO_WEBHOOK_HEADER` = `GELATO_WEBHOOK_SECRET` (constant-time compare) |
| `POST /gelato/webhook/test` | Gelato events, sandbox account | same header = `GELATO_TEST_WEBHOOK_SECRET` |
| `GET`/`HEAD /f/<order>/<file>?e=<exp>&s=<sig>` | print file for Gelato | HMAC over order, file and expiry (`FILE_URL_SECRET`); the order must be open and contain the file |
| cron `17 */3 * * *` (UTC) | status poll, auto-confirm retry, pruning | — |

Test orders only ever use the test secrets and the **Gelato sandbox key**. If the same value is set for test and live, the Worker refuses to run (500).

## Stripe events handled

| Event | Effect |
|---|---|
| `checkout.session.completed` | `payment_status` `paid` → order `paid` → Gelato draft. `unpaid` (delayed method) → `pending_payment`, nothing is ordered. |
| `checkout.session.async_payment_succeeded` | `pending_payment` → `paid` → Gelato draft. |
| `checkout.session.async_payment_failed` | → `failed` (no supplier order). |
| `charge.refunded` | full refund (`refunded: true`) → `refunded`, and the print-file links stop working. A partial refund only records `amount_refunded`. **The Gelato order is not cancelled automatically** (see "Runbook"). |
| anything else | acknowledged (200) and ignored. |

TWINT confirms immediately on Stripe ("Sofort"), so TWINT orders arrive as `paid` in `checkout.session.completed`.

**Idempotency.**
- Each handled event id is stored, and a repeat gets 200 `duplicate_event`.
- The session id is `UNIQUE`, and a second event for the same session never creates a second supplier order.
- A conditional `UPDATE` lock (`lock_until`) lets only one invocation create the Gelato order.
- After a timeout or 5xx (the outcome is unknown), the next attempt first searches Gelato for the order reference (`POST /v4/orders:search`) and creates a new order only if none exists.
- The create call is never retried blindly inside one invocation.

**Retries.**
- **Temporary problems** answer 500, and Stripe delivers the event again for up to 3 days in live mode. These are: Gelato 5xx, 409 or 429; a network error; a bad Gelato key; a missing product UID; a missing secret.
- **Permanent problems** answer 200 and set the order to `failed` or leave it `paid` with `last_error`. These are: Gelato 400/404/422; an incomplete address; an unknown item; missing line metadata.
- The address is never stored, so Stripe's redelivery *is* the retry queue. After Stripe gives up, see "Runbook".

## Order states

`pending_payment → paid → draft_created | awaiting_owner → in_production → shipped → delivered`, plus `failed`, `cancelled` and `refunded`. The transitions are in `src/states.js`:
- Forward moves may skip steps.
- Late or repeated supplier statuses are ignored, so a stale `printed` never overwrites `shipped`.
- `refunded` can follow any state.
- `cancelled` and `refunded` are final.

Every change is written to `order_events` (the audit trail).

| Gelato `fulfillmentStatus` | Order status |
|---|---|
| `draft`, `pending_approval` | `awaiting_owner` |
| `created`, `uploading`, `passed`, `in_production`, `printed`, `on_hold` | `in_production` |
| `shipped`, `in_transit` | `shipped` |
| `delivered` | `delivered` |
| `canceled`/`cancelled` | `cancelled` |
| `failed`, `returned` | `failed` |
| anything else | recorded in `gelato_status` only |

## Owner approval of supplier payments

- **Default (`GELATO_AUTO_CONFIRM = "0"`).** Every Gelato order is created as a **draft**. Gelato does not produce or charge a draft until it is converted to an order. The owner reviews each draft in the Gelato dashboard and submits it there. No admin page of our own is needed.
- **`GELATO_AUTO_CONFIRM = "1"`.** The Worker converts the draft with `PATCH /v4/orders/{id}` `{"orderType":"order"}` (only drafts can be patched, so a repeat cannot double-order). Some orders still wait for the owner:
  - the Stripe subtotal does not equal the catalog prices bundled into the Worker;
  - the order is a test-mode order;
  - the shipping country is not in the store's `ships_to`.

  If the conversion fails, the order stays `draft_created` and the cron job tries again.

## Print files: how Gelato gets them

Gelato's API takes a file **URL** per item (`files: [{type: "default", url}]`) and downloads it. We found no documented way to reference a file already stored in the Gelato account from an API order.

| Option | Free, no card? | Private? | Verdict |
|---|---|---|---|
| Cloudflare R2 + presigned URL | no: the R2 setup adds a subscription through a checkout flow | yes | rejected (card) |
| Workers static assets / Pages | yes | **no**: public, and capped at 25 MiB per file (relief 50x70 is 32 MiB) | rejected |
| D1 BLOBs | yes | yes | rejected: 2 MB per row |
| Upload each file by hand for each order | yes | yes | fallback only: a manual step per order |
| **Workers KV, chunked, served by this Worker with a signed link** | **yes** (1 GB, 25 MiB per value) | **yes**: link bound to one order + one file + expiry; dead once the order is shipped, refunded, cancelled or failed | **chosen** |

**Trade-offs.**
- **The link is a bearer token.** Whoever holds it can download the file until it expires or the order closes. Gelato stores it with the order. That is acceptable for a print file, and it is still not a public download: it cannot be guessed and it is not linked anywhere.
- **Download timing is unknown.** It is not documented whether Gelato downloads the file when the draft is created or only when it is confirmed. So the link lives `FILE_URL_TTL_DAYS` (default 30), longer than any review should take. Each download is counted (`file_fetches`, `first_file_fetch_at`), and the first sandbox order shows the real timing.
- **The chunks are streamed** (`FixedLengthStream`, `Content-Length` set). Whether a 35 MB response stays inside the Free plan's 10 ms CPU per request is not documented. Check it with the first sandbox order: `wrangler tail` shows `file_served` or an error.
- **Upload limits.** Uploading uses about 30 of the 1,000 KV writes per day, and the 14 Niton files take about 158 MB of the 1 GB.

Upload: `node workers/orders/scripts/upload-print-files.mjs` (dry run). It checks every file against the committed sidecar (`products/map-art/previews/<name>.json`: sha256 and size), so a stale render is refused. `--apply` then runs `npx wrangler kv key put … --remote` for each chunk and writes the `:meta` key last.

## What is stored (D1) and retention

`migrations/0001_orders.sql`:

| Stored | Not stored |
|---|---|
| Order reference (`niton-1a2b3c4d`), store, live/test, Stripe session and PaymentIntent ids | customer name, address, email, phone |
| Item/variant ids, quantities, Gelato product UID and file name per line | card or TWINT data (never reaches us) |
| Amounts (subtotal, shipping, total, refunded) and the catalog price check | the Stripe event body |
| Status, Gelato order id and raw status, timestamps, audit trail | Gelato's error messages (they can quote the address) |
| Tracking code, tracking link, carrier name | |
| Short error codes, file-download count | |

- A tracking code can be linked to the recipient through the carrier, so treat it as pseudonymous personal data.
- `stripe_events` (event id, type, reference) is deleted after 35 days. Stripe retries for 3 days, and its List Events API returns 30 days.
- **Retention of orders is the legal agent's decision.** Swiss law requires books and vouchers to be kept for 10 years (OR Art. 958f; `research/legal/legal-operator-memo.md` section 5, `research/legal/launch-gate.md` 1.4). The accounting vouchers are the Stripe reports and the Gelato invoices. This table is an operational copy.
- The Worker deletes nothing unless `ORDER_RETENTION_DAYS` is set (minimum 30). It then deletes **closed** orders (delivered, cancelled, refunded, failed) older than that number of days.

**Logs** (`wrangler tail`, the dashboard) are JSON lines built from a fixed set of fields:
- they contain only ids, codes, numbers and status names;
- they never contain free text, names, addresses, emails or phone numbers;
- they never contain a JSON parse error, which would echo its input.

The tests check this with an invented customer.

## Notifications at CHF 0

| Who | What | How |
|---|---|---|
| Customer | payment receipt | **Stripe**: Settings > Business > Customer emails > "Successful payments" (and "Refunds"). Live mode only; test payments send no receipts. |
| Customer | shipping / tracking | **Gelato does not email end customers.** It sells white-label, and API orders do not trigger even the order-confirmation email to the merchant. **Manual step:** the owner copies the tracking link and sends it from the business mailbox (template below). |
| Owner | new paid order | Stripe's email notification for successful payments (Dashboard: personal settings > communication preferences). |
| Owner | draft waiting | Gelato dashboard (drafts). The Worker sends no email; no email provider is used. |
| Owner | failed or stuck order | Stripe Workbench > Webhooks shows every failed delivery (whether Stripe also emails about a failing endpoint was not verified). Use the D1 queries in the "Runbook" after each order. |

Tracking email template (DE), sent manually:

> Betreff: Ihre Bestellung {order_ref} ist unterwegs
> Grüezi {Vorname}, Ihr Poster wurde heute verschickt. Sendungsverfolgung: {tracking_url}. Freundliche Grüsse, {Shop}

## Owner setup (in order; every step is free, **stop if any signup asks for a card**)

1. **Cloudflare** (the same account as the checkout Worker), from `workers/orders/`:
   1. `npx wrangler d1 create portfolio-orders`. Put the printed `database_id` into `wrangler.toml`. It is an identifier, not a secret.
   2. `npx wrangler kv namespace create PRINT_FILES`. Put the printed `id` into `wrangler.toml`.
   3. `npx wrangler d1 migrations apply portfolio-orders --remote`.
   4. `npx wrangler deploy`, then note the URL `https://portfolio-orders.<subdomain>.workers.dev`.
   5. Generate `FILE_URL_SECRET`: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`. Then run `npx wrangler secret put FILE_URL_SECRET`.
2. **Gelato sandbox**: a *second* Gelato account without a payment method (Gelato's documented sandbox).
   1. Create an API key there, then run `npx wrangler secret put GELATO_TEST_API_KEY`.
   2. Generate a random value (same command as above), then run `npx wrangler secret put GELATO_TEST_WEBHOOK_SECRET`.
   3. In Developer > Webhooks, add `https://…/gelato/webhook/test` for order status updates. As authorization, choose an HTTP header named `x-webhook-token` whose value is that secret. Choose a header, not a query parameter: query strings end up in logs.
3. **Product UIDs** (this needs any Gelato key, and the sandbox key is enough):
   1. Run `GELATO_API_KEY=… node workers/orders/scripts/find-gelato-product-uids.mjs`. In PowerShell: `$env:GELATO_API_KEY='…'; node …`.
   2. For each Niton variant, pick the UID with the right size, portrait, unframed, and the paper named in `specs.Papier` once the test print decides it.
   3. Put it into `data/catalog/niton.json` → `fulfilment.variants.<id>.product_uid`.
   4. Run `node workers/orders/scripts/build-fulfilment-map.mjs` and `npx wrangler deploy`.

   Until this is done, paid orders answer 500 `config_missing`, so Stripe keeps retrying and nothing is lost.
4. **Print files**:
   1. Render with `products/map-art` if `out/` is not current.
   2. Run `node workers/orders/scripts/upload-print-files.mjs` (dry run), then add `--apply`. This needs `npx wrangler login`.
5. **Stripe test mode**:
   1. In Workbench > Webhooks, add an endpoint `https://…/stripe/webhook/test` with the events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` and `charge.refunded`.
   2. Copy its signing secret (`whsec_…`), then run `npx wrangler secret put STRIPE_TEST_WEBHOOK_SECRET`.
6. **Deploy the checkout Worker change** (`workers/checkout`: order lines in metadata). Without it, every order ends as `lines_missing`.
7. **First test order** (a Stripe test card on the test-mode store). Then check:
   - `wrangler tail` shows `supplier_order_created`;
   - the draft appears in the **sandbox** Gelato dashboard;
   - `file_fetches` shows whether Gelato downloaded the file already at draft time;
   - confirm the draft in the sandbox, and the webhook moves the order to `in_production`.

   Record what happened (fetch timing, CPU errors) in this README.
8. **At launch only** (main Gelato account): `GELATO_API_KEY`, `GELATO_WEBHOOK_SECRET` with the webhook `…/gelato/webhook/live`, the live Stripe endpoint `…/stripe/webhook/live`, and `STRIPE_WEBHOOK_SECRET`.
   - Gelato charges the owner's card or wallet for each **confirmed** order. That is the cost of goods, not a plan fee, so it is the owner's decision. Gelato asks for it before it processes orders.
   - Keep `GELATO_AUTO_CONFIRM = "0"`.
9. **Stripe settings**: turn on customer receipts (successful payments, refunds) and the owner's payment notifications.

## Runbook

Queries (no personal data in the table):

```
npx wrangler d1 execute portfolio-orders --remote --command "SELECT order_ref, status, gelato_status, last_error, datetime(updated_at,'unixepoch') FROM orders WHERE status NOT IN ('delivered','refunded','cancelled') ORDER BY created_at"
npx wrangler d1 execute portfolio-orders --remote --command "SELECT order_ref, tracking FROM orders WHERE status = 'shipped'"
```

- **Draft waiting (`awaiting_owner`).** Open the draft in Gelato. Check the product, the quantity and the address against the Stripe payment, then submit it.
- **`failed` with `gelato_rejected_*` or `address_incomplete`.** Find the payment in Stripe (search for the order reference, which is the `client_reference_id`). Then create the order by hand in Gelato, or refund.
- **`paid` with `config_missing`, `gelato_auth_*` or `gelato_5xx`.** Fix the cause and deploy. Stripe redelivers the event for up to 3 days.
  - After that, resend the event with the Stripe CLI: `stripe events resend <evt_id> --webhook-endpoint=<we_id>`. The List Events API returns events of the last 30 days.
  - Alternatively, order by hand.
- **Refund.** Refund in Stripe. The order becomes `refunded` and its file links stop working. **Also cancel the draft or order in Gelato.** The Worker does not, because cancellation after production starts is not possible and the owner decides.
- **Tracking.** Once an order is `shipped`, send the tracking email (template above) and use the email address from the Stripe payment.
- **Rotate a secret.** Run `npx wrangler secret put …` with a new value, and update it on the other side (Stripe "roll secret", Gelato webhook header). For Stripe, both secrets work during the roll window, because any matching `v1` is accepted.

## Configuration

| Name | Kind | Meaning |
|---|---|---|
| `DB` | D1 binding | order store (`portfolio-orders`) |
| `PRINT_FILES` | KV binding | chunked print files |
| `GELATO_AUTO_CONFIRM` | var | `"0"` (default): owner confirms drafts; `"1"`: auto-confirm clean live orders |
| `FILE_URL_TTL_DAYS` | var | lifetime of print-file links, 1–90, default 30 |
| `GELATO_WEBHOOK_HEADER` | var | header name Gelato sends, default `x-webhook-token` |
| `PUBLIC_BASE_URL` | var | optional `https://…` base for file links; default: the URL Stripe called |
| `GELATO_SHIPMENT_METHOD_UID` | var | optional; empty = Gelato's default |
| `ORDER_RETENTION_DAYS` | var | optional, ≥ 30; empty = keep orders |
| `STRIPE_WEBHOOK_SECRET` / `STRIPE_TEST_WEBHOOK_SECRET` | secret | `whsec_…` of the live / test endpoint |
| `GELATO_API_KEY` / `GELATO_TEST_API_KEY` | secret | main / sandbox Gelato account |
| `GELATO_WEBHOOK_SECRET` / `GELATO_TEST_WEBHOOK_SECRET` | secret | ≥ 32 random characters, also set in Gelato's webhook header |
| `FILE_URL_SECRET` | secret | ≥ 32 random characters, signs print-file links |

`fulfilment` in `data/catalog/<store>.json` (schema: `schemas/catalog.schema.json`) tells the Worker the supplier, the product UID and the print file of each variant. `scripts/build-fulfilment-map.mjs` bundles it with the catalog prices into `src/fulfilment-map.js`, and `npm test` fails if the bundle is out of date.

## Free-plan budget (0–5 orders a month)

| Limit (Free) | Use |
|---|---|
| Workers 100,000 requests/day, 10 ms CPU each | a handful per order; streaming the file is the only heavy one (see "Unverified") |
| Workers subrequests: 50 per invocation | at most about 4 Gelato calls per webhook; the cron job does at most 18 (6 orders × 3 tries) |
| D1 50 queries per invocation | about 15 per order event; the cron job at most about 35 (6 orders per run) |
| D1 100,000 rows written/day, 5 GB | negligible |
| KV 1,000 writes/day, 1 GB, 25 MiB per value | about 30 writes per full upload, about 158 MB, chunks of 20 MiB |
| Cron Triggers: 5 per account | 1 |

## Unverified (owner or agent to confirm with the first sandbox order)

- Whether Gelato downloads the file at draft creation or at confirmation. This is measured by `file_fetches`.
- Whether streaming 20–35 MB from KV stays within 10 ms CPU per request on the Free plan.
- The exact JSON of the Gelato webhook and of `GET /v4/orders/{id}`: where `fulfillments[]` and the tracking fields sit. The parser is tolerant, and unknown shapes only miss tracking.
- The response shape of `POST /v4/orders:search` (`orders` array assumed, with `data` as a fallback).
- The webhook event names beyond `order_status_updated` / `order_item_status_updated`. Item events only add tracking.
- Whether `customerReferenceId` may equal `orderReferenceId`. It is required, and we keep no customer ids.
- The dashboard labels for submitting a draft and for webhook authorization in Gelato.
- Whether a Gelato account with no payment method can create drafts. The sandbox article says API keys work, but orders are not processed.
- The product UIDs, which stay `null` until looked up.

## Sources (checked 2026-12-08)

- Stripe webhooks, signature scheme, tolerance, retries, duplicates: https://docs.stripe.com/webhooks
- Stripe manage endpoints, header layout, undelivered events (30 days), secret roll up to 7 days: https://docs.stripe.com/webhooks/process-undelivered-events
- Checkout fulfilment events and `payment_status`: https://docs.stripe.com/checkout/fulfillment
- Checkout Session object (`collected_information`, `customer_details`, `metadata`): https://docs.stripe.com/api/checkout/sessions/object
- `shipping_details` moved in 2025-03-31.basil: https://docs.stripe.com/changelog/basil/2025-03-31/checkout-session-remove-shipping-details
- Metadata limits (50 keys, 500 characters): https://docs.stripe.com/metadata
- Event types (`charge.refunded` incl. partial, `checkout.session.*`): https://docs.stripe.com/api/events/types
- Charge `refunded` / `amount_refunded`: https://docs.stripe.com/api/charges/object
- TWINT (immediate confirmation): https://docs.stripe.com/payments/twint
- Receipts (live mode only): https://docs.stripe.com/receipts
- Owner email notifications (successful payments): https://support.stripe.com/questions/set-up-account-email-notifications
- Gelato Order API v4 (create, draft, PATCH, search, get, cancel), mirror: https://apis.io/apis/gelato/gelato-orders-api/ (dashboard.gelato.com/docs answered 403 to our fetcher)
- Gelato draft flow in practice (create `draft`, PATCH `orderType: order`, webhook statuses, header secret): https://github.com/odoo/odoo/blob/18.0/addons/sale_gelato/models/sale_order.py, https://raw.githubusercontent.com/odoo/odoo/18.0/addons/sale_gelato/controllers/main.py, https://www.odoo.com/documentation/18.0/applications/sales/sales/gelato.html
- Gelato webhooks and their authorization: https://support.gelato.com/en/articles/8996576-how-do-i-configure-notifications-webhooks
- Gelato sandbox (second account without payment method): https://support.gelato.com/en/articles/8996575-do-you-have-a-sandbox-environment
- Gelato file formats and size: https://support.gelato.com/en/articles/8996346-in-what-format-can-i-upload-my-files, https://support.gelato.com/en/articles/8996359-what-is-the-maximum-file-size-you-can-upload
- Gelato customer data needed: https://support.gelato.com/en/articles/8996062-what-customer-information-does-gelato-need-to-process-the-order
- Gelato order statuses: https://support.gelato.com/en/articles/8996125-what-is-the-typical-flow-of-an-order-and-its-possible-statuses
- Gelato emails (none for API orders): https://support.gelato.com/en/articles/8996058-do-you-send-an-order-confirmation-email, https://support.gelato.com/en/articles/8996053-tracking-your-orders
- Gelato payment (charged on approval, card or wallet): https://support.gelato.com/en/articles/8996153-understanding-the-payment-process-for-your-orders, https://support.gelato.com/en/articles/8996007-how-do-i-create-a-gelato-account
- Gelato product catalog search: https://apis.io/apis/gelato/gelato-product-catalog-api/
- Workers limits and pricing: https://developers.cloudflare.com/workers/platform/limits/, https://developers.cloudflare.com/workers/platform/pricing/
- D1 limits (50 queries per invocation on Free, 2 MB row): https://developers.cloudflare.com/d1/platform/limits/; Worker API: https://developers.cloudflare.com/d1/worker-api/; migrations: https://developers.cloudflare.com/d1/reference/migrations/; wrangler d1: https://developers.cloudflare.com/workers/wrangler/commands/d1/
- KV limits and API (25 MiB per value, `type: "stream"`): https://developers.cloudflare.com/kv/platform/limits/, https://developers.cloudflare.com/kv/api/read-key-value-pairs/, https://developers.cloudflare.com/kv/get-started/
- `FixedLengthStream`: https://developers.cloudflare.com/workers/runtime-apis/streams/transformstream/
- Cron Triggers: https://developers.cloudflare.com/workers/configuration/cron-triggers/
- R2 needs a subscription through checkout: https://developers.cloudflare.com/r2/get-started/

## Tests

`npm test` (project root) runs `test/*.test.mjs`. There is no network and no account involved: the tests use a `node:sqlite` stand-in for D1 that runs the real migration, an in-memory KV, a Gelato API mock and **synthetic** Stripe/Gelato fixtures built from the documented shapes (`test/helpers.mjs`), so nothing is recorded. They cover:
- signatures (valid, tampered, wrong secret, old timestamp, v0-only, secret roll);
- idempotency and concurrency;
- delayed payments;
- Gelato 5xx/timeout/401/400 with lookup-before-recreate;
- auto-confirm rules;
- the payload for every Niton item and variant;
- file links and chunk streaming;
- Gelato webhook auth, status mapping and tracking;
- cron sync and pruning;
- the schema and generated map;
- **no personal data in logs, D1 or responses**.
