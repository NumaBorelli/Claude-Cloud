# Payments: providers and checkout design

> **Research summary, not legal advice. Verify with a professional before launch.**
> All pages accessed 2026-12-08. Fees change; re-check the provider pages before opening an account.

Constraints:
- No fixed fees. Per-transaction fees are acceptable but are a **cost** in every margin calculation.
- The account holder is the owner, a sole proprietor resident in Switzerland (see `legal-operator-memo.md`).
- The stores are static Astro sites. Card data must be entered only on the provider's hosted page; `research/infrastructure/recommended-architecture.md` notes that Cloudflare's free-tier terms forbid collecting card data on free web properties.
- The stores sell to Switzerland only (see `store-compliance-ch-eu.md`, part C).

## 1. Recommendation

**Primary: Stripe Checkout Sessions created by a free Cloudflare Worker.**
- The browser cart (localStorage) posts only `[{id, qty}]` to one Worker endpoint.
- The Worker looks up each item's Stripe Price ID from its own copy of the catalog, never trusting prices sent by the browser.
- It creates a Checkout Session with the secret key (a Worker secret) and redirects to `session.url`.
- Stripe hosts the payment page: cards, TWINT, Apple Pay and Google Pay.

**Fallback (no server): Stripe Payment Links.** One link per product, with adjustable quantity, used as "Buy now" buttons. Same account, same fees, TWINT supported. There is no multi-product cart: a store using the fallback hides the cart or shows a checkout button per line.

Why Stripe:
- It is the only provider checked that meets all of the following at once:
  - no fixed fee;
  - TWINT;
  - sole proprietors explicitly supported;
  - a no-server option (Payment Links);
  - a documented path for a real cart (Checkout Sessions);
  - the lowest Swiss card fee among the zero-fixed-fee options.
- Its hosted page also implements several legal requirements for us:
  - CH-only shipping;
  - an AGB checkbox;
  - links to policies;
  - an email receipt.
- Cards, TWINT, Apple Pay and Google Pay come from one account, so the owner signs up once.

## 2. Provider comparison

| Provider | Fixed fee | CH card fee | TWINT | Static site, no server | Real cart needs | Dispute cost | Verdict |
|---|---|---|---|---|---|---|---|
| **Stripe (CH)** | 0 | 2.9 % + CHF 0.30 (foreign cards 3.25 % + 0.30; +2 % if currency conversion) | Yes, 1.9 % + CHF 0.30, approval needed | Yes (Payment Links / Buy Button, up to 20 items, adjustable quantity) | Server: Checkout Session with secret key (Worker) | CHF 20 per dispute received, + CHF 20 if you respond (refunded if you win) | **Recommended** |
| PayPal Business CH | 0 (none listed) | 3.4 % + CHF 0.55; +1.29 % (EEA/UK) or +1.99 % (other) cross-border | No | No-code "Add to Cart / View Cart" buttons exist; Swiss availability unverified | Server (JS SDK v6 removed client-side order creation) | CHF 15 dispute, CHF 22 chargeback | Optional later only (higher fees; the legacy cart upload used by the existing adapter is deprecated, see 5d). Whether Stripe can offer PayPal to Swiss accounts was not checked. |
| Mollie | 0 | Non-EEA cards 3.25 % + EUR 0.25 (Swiss cards inferred non-EEA) | Yes, 2.30 % + EUR 0.25 | Payment links from dashboard | API key, server | EUR 25 per lost dispute | Not suitable: a registered business entity is likely required (partly unverified) |
| SumUp CH | 0 (pay as you go) | 2.5 % online | Not offered | Manual payment links (one amount each) | unverified | unverified | **Avoid:** not designed for delays of more than 7 days between payment and delivery |
| Payrexx (Free plan) | 0 | 2.5 % + 0.30 | Yes, 1.3 % + 0.30 | Paylinks; amount editable through URL (no tamper protection) | API only on paid plan (CHF 19/month) | Liable for amount and fees | **Avoid:** lists "Dropshipping" as a prohibited high-risk business model |
| wallee | CHF 19.95/month for e-commerce | 1.55 % + 0.20 (+0.20) | Yes | n/a | n/a | unverified | Fails CHF 0 |
| Datatrans (Planet) | from EUR 20/month; EUR 190 minimum note | acquiring priced separately | unverified | n/a | n/a | unverified | Fails CHF 0 |
| TWINT direct | 0 | n/a (TWINT only) | 1.35 % + CHF 0.30 per payment link | Payment link with the amount typed in the app | Integration through a payment provider | CHF 30 per chargeback | Not needed: TWINT through Stripe covers it. The GTC clause against accepting TWINT for goods "provided … by a third party" (section 2.5) may be read against dropshipping. |

**Minimum age (one line):** Stripe allows accounts from age 13 with an adult representative; PayPal and SumUp require 18; Payrexx 16. The owner is an adult, so this is not a constraint.

Sources, by provider:
- **Stripe:**
  - [pricing](https://stripe.com/ch/pricing) (re-checked by this agent: "keine Einrichtungsgebühren, Monatsgebühren oder versteckte Gebühren"; 2.9 % + 0.30 CHF Swiss cards; 3.25 % + 0.30 CHF foreign; +2 % conversion; CHF 20 dispute fees)
  - [local payment methods pricing](https://stripe.com/ch/pricing/local-payment-methods)
  - [TWINT docs](https://docs.stripe.com/payments/twint) (re-checked)
  - [Payment Links](https://docs.stripe.com/payment-links); [create](https://docs.stripe.com/payment-links/create) (re-checked, "bis zu 20 Posten"); [customize](https://docs.stripe.com/payment-links/customize) (re-checked)
  - [redirectToCheckout removal](https://docs.stripe.com/changelog/clover/2025-09-30/remove-redirect-to-checkout) (re-checked)
  - [Checkout quickstart](https://docs.stripe.com/checkout/quickstart); [Services Agreement](https://stripe.com/en-ch/legal/ssa) (last modified 28 Sept 2026); [restricted businesses](https://stripe.com/en-ch/legal/restricted-businesses); [payouts](https://docs.stripe.com/payouts); [bank account ownership](https://support.stripe.com/questions/bank-account-ownership-verification)
- **PayPal:** [merchant fees](https://www.paypal.com/ch/webapps/mpp/merchant-fees) (page states "Zuletzt aktualisiert: 16. März 2022", possibly stale); [Swiss user agreement PDF, 13 June 2024](https://www.paypalobjects.com/marketing/ua/pdf/CH/en/ua-061324.pdf); [v4 to v6 migration](https://developer.paypal.com/v4-v6); [cart upload deprecated](https://developer.paypal.com/archive/paypal-payments-standard/integration-guide/cart-upload); [no-code cart button](https://developer.paypal.com/payment-links-buttons/create-cart-button)
- **Mollie:** [pricing](https://www.mollie.com/pricing); [eligibility](https://help.mollie.com/hc/en-us/articles/115002116105); [chargeback fees](https://help.mollie.com/hc/en-us/articles/35795203499154)
- **SumUp:** [payment links](https://www.sumup.com/de-ch/zahlungslinks/); [terms](https://www.sumup.com/de-ch/terms/) (from 10.12.2024: "mindestens 18 Jahre"); [delayed delivery](https://help.sumup.com/en-US/articles/1AeI42pPk9iu5OfUitO01u)
- **Payrexx:** [pricing](https://payrexx.com/en-ch/pricing); [terms](https://www.payrexx.com/en/legal/terms-and-conditions); [prohibited business models](https://docs.payrexx.com/merchant/english/account-verification/prohibited-business-models)
- **wallee:** [pricing CH](https://app-wallee.com/pricing/ch)
- **Datatrans / Planet:** [pricing](https://datatrans.weareplanet.com/pricing)
- **TWINT:** [payment link](https://www.twint.ch/en/business-customers/products/twint-for-online-shops/payment-link/); [prices](https://www.twint.ch/en/business-customers/twint-acquiring/prices/); [GTC merchant, v2.6, July 2026](https://www.twint.ch/en/business-customers/twint-acquiring/gtc-merchant/)

Except for the Stripe pages marked "re-checked", provider details were collected by a delegated research agent. Its notes on what it could not verify are kept in the "unverified" entries above and in section 7.

## 3. Stripe details that matter here

**Account and payouts**
- Contract partner for Switzerland: Stripe Payments Europe, Limited; English law governs (SSA). Sole proprietors are covered: "If User is a sole proprietor, both User and Representative agree to be bound".
- Identity verification and business details are collected at activation: name, address, date of birth, phone, website URL, product description, bank account.
- Whether Stripe requires a UID or commercial-register number from a non-registered Swiss individual is **unverified**.
- **Payouts:** first payout after about 7 calendar days, then 3 business days by default. The bank account currency must match the payout currency, so use a **CHF IBAN**. The account must be in the name of the sole proprietor, which is the owner's own name.

**TWINT through Stripe** ([docs](https://docs.stripe.com/payments/twint), re-checked). Access is "Genehmigung erforderlich" (approval required), for B2C only, in CHF, from CHF 0.50 to 5,000. Before requesting it:
- The website must work and must **not be password-protected or in a "Demnächst verfügbar" (coming soon) state**. Consequence: request TWINT only after a store has left preview mode. Launch with cards first.
- The Impressum or terms must show, for a sole proprietorship, "der vollständige Vor- und Nachname der Inhaberin oder des Inhabers" and a business address with street, number, postcode and city.
- Physical goods must ship to Switzerland. Prices must be in CHF at the latest at checkout.
- After activation the site must also show the business name, legal form, address, general terms and a contact email or phone, and must not use misleading marketing.
- The `legal-pages-checklist.md` template covers all of this.

**What the hosted page can do** ([customize docs](https://docs.stripe.com/payment-links/customize), re-checked; the same options exist for Checkout Sessions):
- **Restrict shipping countries** (`shipping_address_collection.allowed_countries = ["CH"]`) and add **shipping rates**.
- **Require acceptance of the AGB** with a checkbox (`consent_collection.terms_of_service = "required"`, terms URL set in the account's public details). This is the "Ich habe die AGB gelesen und akzeptiert" checkbox the SECO KMU portal suggests. The privacy policy is linked automatically if its URL is set.
- Show return, refund and legal policies and support contact on the payment page (Dashboard, Checkout settings).
- Collect the customer's phone number, needed by many carriers and suppliers for delivery.
- Set the page language (`locale=de`).
- Note: Adaptive Pricing is always on for Payment Links, so a foreign visitor may see a converted currency. Irrelevant for CH-only shipping, but expect occasional conversion questions.

**Client-only Checkout is gone.** "Die Methode `stripe.redirectToCheckout` wird in Stripe.js nicht mehr unterstützt." Client-only integrations should "zu Payment Links und Buy Buttons" migrate. A cart with per-order line items therefore needs a server-side Checkout Session, hence the Worker.

**Disputes and reserves**
- CHF 20 per dispute received, plus CHF 20 per dispute answered manually (refunded if you win), plus a further CHF 20 counter-fee per objection (all per [pricing](https://stripe.com/ch/pricing)).
- A lost dispute on a CHF 40 order costs about CHF 40 refunded, plus CHF 20 to 40 in fees, plus the goods already paid to the supplier.
- TWINT payments can also be disputed.
- The SSA allows Stripe to hold a **reserve** (section 12) and set off amounts against it (section 7.2(c)).

**Dropshipping and the restricted list**
- Stripe's restricted-businesses list mentions drop shipping only for Japan (advisory services). Generic dropshipping of physical goods to CH is not listed.
- Long delivery times are the main dispute driver, and dispute rates drive reserves and account reviews.

## 4. Costs to book per order

| Order value | Swiss card (2.9 % + 0.30) | TWINT (1.9 % + 0.30) | Foreign card (3.25 % + 0.30) |
|---|---|---|---|
| CHF 20 | CHF 0.88 | CHF 0.68 | CHF 0.95 |
| CHF 40 | CHF 1.46 | CHF 1.06 | CHF 1.60 |
| CHF 60 | CHF 2.04 | CHF 1.44 | CHF 2.25 |

- Refunds: Stripe's pricing page did not state whether the original fee is returned. Assume it is **not** returned.
- The market-research margin model (`est_gross_margin_pct`) should subtract these fees plus an allowance for disputes and refunds.

## 5. Checkout designs for the platform agent

### 5a. Primary: Worker plus Checkout Session

```
Browser (static store)                   Cloudflare Worker (free)            Stripe
cart in localStorage  --POST /checkout-> validate ids/qty against           
[{id, qty}]                              server-side catalog (price IDs,     
                                         max qty, status=listed)             
                                         create Checkout Session ----------> hosted page
                                         <- session.url                      (cards, TWINT,
redirect to session.url  <---------------                                     Apple/Google Pay)
success_url / cancel_url on the store <------------------------------------ 
                                         POST /webhook (optional): verify
                                         signature, record order / notify
```

**Session parameters (minimum):**
- `mode=payment`, `currency=chf`
- `line_items` from catalog Price IDs (never from browser prices)
- `shipping_address_collection.allowed_countries=["CH"]`, `shipping_options` (rate IDs)
- `consent_collection.terms_of_service=required`
- `phone_number_collection.enabled=true`
- `locale=de` (or the store language)
- `success_url` pointing to the store's thank-you page (without the session id, which the store does not need: security review S14); `cancel_url` back to the cart
- `client_reference_id` set to a store slug plus a random order reference
- `metadata.store=<slug>`

**Secrets and keys:**
- The secret key, or better a **restricted key** limited to Checkout Sessions write and Prices read, is stored as a Worker secret only, never in the repository or the browser.
- The webhook signing secret is also a Worker secret.

**Worker hardening:**
- CORS limited to the stores' origins.
- Reject unknown ids, quantities above a cap, items not `listed`, and an empty cart.
- Cap the cart value at CHF 62 including shipping, or show the import-charges notice (see `store-compliance-ch-eu.md` A9).

**Free-tier fit:** Cloudflare Workers free plan gives 100,000 requests per day and 10 ms CPU per invocation ([pricing](https://developers.cloudflare.com/workers/platform/pricing/)). Session creation is a network call, not CPU-heavy. Whether webhook signature verification fits in 10 ms CPU is untested, which is one more reason the webhook is optional.

**Status label until tested end-to-end in Stripe test mode:** "implemented, untested".

### 5b. Fallback: Payment Links (no server)

- `stores.json → checkout: { "provider": "stripe-payment-links", "payment_links": { "<catalog item id>": "https://buy.stripe.com/…" } }` (field name as in `schemas/stores.schema.json`). These are public URLs, not secrets.
- Each link: one product, adjustable quantity (1 to N), CH-only shipping, shipping rate, terms checkbox, phone collection, confirmation page redirect to the store's thank-you page.
- Append `client_reference_id=<slug>` to each link for tracking. That is the only documented free-form parameter, up to 200 characters.
- The cart UI either hides itself or lists the per-item "Pay" buttons. The order is split into several payments, which is acceptable only for very small catalogs.

### 5c. Things both designs must do

- **Order confirmation** (UWG Art. 3 para. 1 lit. s no. 4):
  - Enable Stripe's automatic email receipts for successful payments in the Dashboard.
  - The thank-you page repeats: the order summary, the seller identity, delivery estimate, shipping origin, and the import-charge note if applicable.
  - The receipt must show the owner's legal name and address, so set them in the Stripe public details.
- **Statement descriptor:** recognisable store name (fewer "unrecognised charge" disputes). TWINT shows the Stripe account's business name.
- **No VAT on receipts or invoices** while not VAT-registered (MWSTG Art. 27). Do not enable Stripe Tax, which is a paid product anyway.
- **Price consistency:** the CHF price in `data/catalog/<slug>.json` must equal the Stripe Price. Ideally the build checks this against a generated mapping file.
- **Refund process:** refund through Stripe to the original payment method. TWINT refunds are possible up to 180 days.

### 5d. The adapters that already exist in `packages/commerce`

The platform agent has written two adapters: `stripe-payment-links` and `paypal-standard-cart`. They also left an `endpoint` field for a future Worker.

- **`stripe-payment-links`** matches fallback 5b.
- **`paypal-standard-cart`** (`cmd=_cart`, `upload=1`) has two problems:
  - **It is deprecated.** PayPal's page for this integration carries a "DEPRECATED" banner: "This product is deprecated and should not be used for new integrations. Use Payment Links and Buttons instead." ([PayPal, cart upload command](https://developer.paypal.com/archive/paypal-payments-standard/integration-guide/cart-upload), re-checked by this agent)
  - **It can be tampered with.** The same page warns: "In production, you must always use encrypted or hosted buttons in your web pages to prevent malicious users from tampering with the code." A cart-upload form built in the browser sends item amounts from the client, so a buyer can change the price.

  **Recommendation:**
  - Do not use `paypal-standard-cart` for a live store.
  - If it is kept for testing, the owner must check every PayPal payment amount against the catalog price before forwarding an order to the supplier.
  - The Stripe Worker design (5a) avoids this because prices are looked up on the server.

## 6. Dispute and chargeback prevention (dropshipping-specific)

1. Show realistic delivery ranges (measured, not supplier best case) on the product page, cart, checkout and confirmation.
2. Send the tracking number as soon as the supplier ships.
3. Offer a proactive refund or cancellation when a parcel exceeds the stated maximum. A refund costs less than a dispute (CHF 20 to 40 extra).
4. Use photo-based claims for defects, with no return to China; refund quickly.
5. Respond to disputes with evidence: tracking, delivery confirmation, the accepted AGB, communications.
6. Monitor the dispute rate; payment providers react to high rates with reviews and reserves.
7. Never let suppliers under-declare customs values. A seized parcel leads to a dispute.

## 7. Open points

- Whether Stripe asks a non-registered Swiss sole proprietor for a UID; whether Stripe accepts the store's preview banner during account activation (TWINT certainly needs a live site).
- PayPal: Seller Protection terms and acceptable use policy (pages blocked); whether the no-code cart buttons work in CH.
- Mollie: minimum age and whether an unregistered sole proprietor qualifies.
- SumUp: chargeback fee.
- The Cloudflare Worker CPU limit for webhook verification: test in practice.

## 8. Steps for the owner (not for agents)

1. Open a **Stripe** account as a sole proprietor (own name, Swiss address, CHF IBAN in own name). Accept the Stripe Services Agreement. Complete identity verification.
2. In Stripe public details: legal name, support email, address, terms URL, privacy URL. Set the statement descriptor. Enable receipts for successful payments.
3. Enable cards, Apple Pay and Google Pay. Request **TWINT** only once a store is live.
4. Create products and prices (or let the platform agent prepare a script that the owner runs with a key the owner holds), shipping rates (CH only) and, for the fallback, Payment Links.
5. For the primary design: create a Cloudflare account (see the infrastructure research), deploy the Worker, and store the restricted key and webhook secret as Worker secrets.
6. Run a test-mode purchase end to end, then one real low-value purchase, and refund it.
