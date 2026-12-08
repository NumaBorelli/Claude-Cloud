# Launch gate: leaving preview mode

> **Research summary, not legal advice. Verify with a professional before launch.**
> Accessed 2026-12-08. Legal sources are cited in `store-compliance-ch-eu.md` (sections A1 to C), `payments.md`, `platform-terms.md` and `legal-operator-memo.md`. This file collects them into checklists.

A store may change from `preview` to `live` in `data/stores.json` only when **every item** in sections 1 to 4 is true.

**What is automated today.** The build (`packages/commerce/src/preview.js`) refuses `live` unless:
- `OPERATOR_JSON` is complete;
- the checkout provider is not `none` and its status is `tested`;
- eight policy fields are filled in;
- the store is not a demo.

Everything else below is checked by the owner (marked **owner**) or by the store's agent (marked **agent**), who records the result. Items marked **build** should be automated (requests in section 6).

**Who confirms.** An agent prepares the evidence. Only the owner flips a store to `live`, because going live is a commitment (ARCHITECTURE constraint 3).

## 1. One-time prerequisites (whole portfolio)

| # | Check | Why | Who |
|---|---|---|---|
| 1.1 | The owner has decided which postal address is published: home address or a paid business address. Not a P.O. box. | UWG 3 1 s; SLK C.2 (memo section 8) | owner |
| 1.2 | `OPERATOR_JSON` is stored as a GitHub secret with the full legal name, street address, email and, optionally, phone. It is not in the repository, logs or build artefacts other than the rendered legal pages. | ARCHITECTURE constraint 2 | owner, then **build** |
| 1.3 | The owner has registered with the cantonal compensation office (AHV/SVA) as self-employed, or has confirmed with it that the side-income rule (net income up to CHF 2,500, contributions only on request) applies. | AHVG/AHVV Art. 19; memo section 4 | owner |
| 1.4 | Bookkeeping is set up: a simple income/expense record, receipts kept (supplier invoices, Stripe reports, refunds), 10-year retention. | OR 957 para. 2, 958f; memo section 5 | owner |
| 1.5 | Turnover tracking per calendar year. **Alerts:** at CHF 80,000 worldwide turnover (time to prepare for the CHF 100,000 VAT and commercial-register thresholds), and whenever the mail-order question becomes relevant. | MWSTG 10; OR 931; A9 | agent (from Stripe exports), owner |
| 1.6 | The Stripe account is activated in the owner's name as a sole proprietor, with a CHF payout account (IBAN) in the owner's name. The public details are set: legal name, support email, address, terms URL, privacy URL, statement descriptor. Email receipts for successful payments are on. | `payments.md` 3, 8 | owner |
| 1.7 | The TikTok account is a **Business Account** registered to the owner. "Your brand" disclosure is on for promotional posts. Only Commercial Music Library or pre-cleared sounds are used. | TikTok Terms of Service, Business Terms, Branded Content Policy (`platform-terms.md` 2 to 4) | owner |
| 1.8 | Where the server-side checkout is used: the Cloudflare account exists and the Worker is deployed. The Stripe restricted key and webhook secret are stored only as Worker secrets. | `payments.md` 5a | owner, agent |

## 2. Per store

### 2.1 Identity and legal pages

| # | Check | Why | Who |
|---|---|---|---|
| 2.1.1 | Impressum, privacy notice, terms, shipping and returns render with **no placeholders** (`placeholders.length == 0` for every page and language). | UWG 3 1 s; DSG 19; `legal-pages-checklist.md` | **build** (request G2) |
| 2.1.2 | Every item in `legal-pages-checklist.md` sections 1 to 5 is satisfied, including the legal form and the email provider in the privacy notice. | same | agent |
| 2.1.3 | Footer links to all legal pages and the contact page appear on every page, including product, cart and 404. | UWG 3 1 s ("klar") | agent |
| 2.1.4 | Legal pages exist in German. Where other languages exist, the prevailing version is stated. | A3 | agent |
| 2.1.5 | The privacy notice lists the recipients that are **actually configured**: host, payment provider, Worker, supplier country, carriers, analytics, form backend and mailbox provider. Nothing listed that is not used, nothing used that is not listed. | DSG 19 2 c, 19 4 | agent |
| 2.1.6 | A professional has reviewed the legal texts. Strongly recommended before the first store goes live; may cost money, so this is the owner's decision. | the header of all these files | owner |

### 2.2 Store name, claims and design

| # | Check | Why | Who |
|---|---|---|---|
| 2.2.1 | The store name and logo have been searched on swissreg.ch (and in a web search) without conflict with registered marks or known brands. | MSchG; UWG 3 1 d (memo section 8) | agent, owner confirms |
| 2.2.2 | No Swiss cross, "Swiss made", "Swiss quality" or Swiss-sounding origin claims for foreign goods. The `.ch` domain or Swiss address is not used to suggest Swiss origin. | MSchG 47 3 c; A8 | agent |
| 2.2.3 | No invented reviews, testimonials, customer counts, "bestseller" claims, scarcity or stock counters, countdown timers or "X people are viewing". JSON-LD has no `aggregateRating` unless real reviews exist. | UWG 3 1 b; ARCHITECTURE constraint 4 | agent, **build** for JSON-LD |
| 2.2.4 | No unverifiable environmental or health claims. | UWG 3 1 x; A10 | agent |
| 2.2.5 | Payment badges are shown only for methods actually enabled. TWINT is shown only after approval. | UWG 3 1 b | agent |
| 2.2.6 | The "About" page is honest: operated by a sole proprietor in Switzerland; products shipped by a supplier from the named country. | UWG 3 1 b; A8 | agent |

### 2.3 Shipping, delivery and import charges

| # | Check | Why | Who |
|---|---|---|---|
| 2.3.1 | Shipping restricted to Switzerland on the provider's page (`allowed_countries = ["CH"]`), and `policies.ships_to = ["CH"]`. | part C | agent, **build** |
| 2.3.2 | `ships_from` names the dispatch country. It appears on the product pages, the shipping page and the confirmation. | MSchG 47 3 c; UWG 3 1 b; A8 | agent |
| 2.3.3 | Delivery ranges are based on **measured** data: at least one sample order to a Swiss address, timed from order to delivery, plus the supplier's stated handling time. `basis` is recorded in the catalog. | UWG 3 1 b; ARCHITECTURE constraint 4 | owner orders, agent records |
| 2.3.4 | Typical order values were designed to stay at or below about **CHF 62 including shipping** (import VAT not collected). If the cart total goes above that, the cart shows a notice on import VAT and the carrier's clearance fee before checkout. | A9; UWG 3 1 b | agent, **build** (request G4) |
| 2.3.5 | The supplier declares **true customs values** (order value), with no "gift" declarations or under-valuation. | Customs law (A9); evasion risk lies with the importer and seller | agent (supplier settings), owner confirms |
| 2.3.6 | The late-delivery process is defined: when the customer may cancel and get a refund, and who monitors tracking. | shipping page; dispute prevention (`payments.md` 6) | agent |

### 2.4 Checkout and order flow

| # | Check | Why | Who |
|---|---|---|---|
| 2.4.1 | Checkout provider configured. `checkout.status = "tested"` only after the owner has done a **test-mode** purchase end to end **and** one real low-value purchase, followed by a refund. | ARCHITECTURE "implemented, untested" rule; DECISIONS D4 | owner |
| 2.4.2 | Every catalog price equals the provider price (Stripe Price), in CHF. Shipping rates equal `policies.shipping_fee`. | PBV 3; UWG 3 1 b | **build** (mapping check), agent |
| 2.4.3 | Not `paypal-standard-cart`. If PayPal is used at all, each payment amount is verified against the catalog before fulfilment. | `payments.md` 5d | agent |
| 2.4.4 | Checkout page shows: the terms checkbox (required), privacy link, CH-only shipping address, shipping cost, total in CHF, and the German locale. Phone collected only if the carrier needs it. | UWG 3 1 s nos. 2 and 3; kmu.admin.ch (A3); DSG 6 (data minimisation) | agent |
| 2.4.5 | **Order confirmation by email without delay** (Stripe receipt or a dedicated email). It identifies the seller (legal name) and lists the items and the total. A thank-you page repeats the delivery estimate, the ships-from country and the import note if relevant. | UWG 3 1 s no. 4 | owner enables, agent checks |
| 2.4.6 | No VAT is shown anywhere (receipts, invoices, product pages) while not VAT-registered. | MWSTG 27 | agent |
| 2.4.7 | The statement descriptor names the store recognisably. | dispute prevention (`payments.md` 5c) | owner |
| 2.4.8 | The fulfilment procedure is written down: who places the supplier order, how soon, how tracking is sent, and how refunds and claims are handled. | UWG 3 1 b (delivery promises); OR 197 ff. | agent drafts, owner approves |

### 2.5 Analytics and tracking

| # | Check | Why | Who |
|---|---|---|---|
| 2.5.1 | Only cookieless analytics (or none). No marketing pixels. | FMG 45c; FDPIC cookie sheet (A5) | agent, **build** |
| 2.5.2 | The privacy notice names the tool, data, purpose and country, and explains how to refuse. | FMG 45c | agent |
| 2.5.3 | If the store's `markets` ever include the EU: consent mechanism before analytics loads. | ePrivacy 5(3); A5 | **build** (blocks live) |

### 2.6 Contact and support

| # | Check | Why | Who |
|---|---|---|---|
| 2.6.1 | The operator email (and phone, if published) is **monitored**. There is a stated target response time. | UWG 3 1 s; DSG 25 (access requests within 30 days) | owner |
| 2.6.2 | The contact form works (or the `mailto:` fallback does). If a form backend is used, it is listed in the privacy notice. | DSG 19 | agent |
| 2.6.3 | Standard replies are prepared: where is my order, defect claim (photos), cancellation, return request, data access request, and complaint about import charges. | operational | agent drafts |

## 3. Per product (before an item is set to `listed`)

| # | Check | Why | Who |
|---|---|---|---|
| 3.1 | Not in a **red-list** category (A10) unless certification is documented and an expert has reviewed it. The categories are: mains-powered electrical devices; lithium batteries; radio equipment; toys and items attractive to children; cosmetics; food, supplements and anything ingestible; food-contact items; chemical products; laser pointers (banned); weapons and look-alikes; products with medical claims; protective equipment; brand look-alikes; tobacco and nicotine. The product's `risks` list and `scores.risk` in `data/products.json` are reviewed. | PrSG; NEV; FAV; VSS; VKos; food law; ChemV; V-NISSG 23; WG; MepV; PSAV; MSchG (A10) | agent |
| 3.2 | Safety documentation exists where the product category needs it: a declaration of conformity or test report from the supplier (electrical, toys, radio equipment). Copies are kept. | PrSG Art. 3, 5; NEV; toys ordinance (A10) | agent requests, owner keeps |
| 3.3 | Warnings and instructions in the required Swiss languages (or symbols) are available, either on the product or as an insert. Age warnings for toys. | PrSV Art. 8 (A10) | agent |
| 3.4 | A **physical sample** has been received and checked for quality, safety, packaging, labels and the actual delivery time. | PrSG (safe product); UWG 3 1 b (description accurate); product liability (the importer or own-brand seller counts as manufacturer: PrHG Art. 2) | owner orders, agent records |
| 3.5 | No counterfeit or look-alike branding; no copied brand names in titles. | MSchG; UWG 3 1 d | agent |
| 3.6 | Images: `kind: "product"` only for real photos of the item sold, used with permission. Licences recorded. | ARCHITECTURE; URG; UWG 3 1 b | agent |
| 3.7 | `compare_at` is `null`, or evidence of the earlier price (date range, at least 30 consecutive days, or within the time limits of PBV Art. 16) is recorded and checked by the build. | PBV 16, 17; A2 | **build** (request), agent |
| 3.8 | The price is a CHF final price. Margin calculation includes the payment fee (about 2.9 % + CHF 0.30), refunds and the dispute allowance. | PBV 3; `payments.md` 4 | agent |
| 3.9 | The description matches the sample: material, dimensions, specifications. No medical or therapeutic claims. | UWG 3 1 b; therapeutic products law (A10) | agent |

## 4. Final switch

1. The owner reviews sections 1 to 3 and confirms them in writing (a task note in `data/tasks.json`).
2. The coordinator sets `status: "live"`. The build must pass, which means the automated gate passes.
3. On the deployed URL, verify:
   - the preview banner is gone;
   - `noindex` is removed;
   - the legal pages show real data;
   - checkout opens the provider page in CHF and with CH-only shipping.
4. After the first live order, request **TWINT** in Stripe. TWINT requires a working public site that is not in a "coming soon" state, the full name and street address in the Impressum, CH shipping and CHF prices (`payments.md` 3).
5. Watch the first orders closely:
   - supplier order placed within the stated processing time;
   - tracking sent;
   - delivery time compared with the published range (adjust the range if needed).

## 5. Ongoing duties after launch

| When | Duty | Basis |
|---|---|---|
| Every order | Forward to supplier; send tracking; keep records | OR 957, 958f; UWG 3 1 b |
| Every complaint | Answer; resolve defects with a refund or replacement; refund a lost parcel; answer disputes with evidence | OR 197 ff.; `payments.md` 6 |
| Data requests | Answer access requests within 30 days, free of charge | DSG 25 |
| Data breach | If likely to cause high risk: report to the FDPIC as soon as possible | DSG 24 |
| Monthly | Update turnover; check the dispute rate; compare actual delivery times with published ranges; check the supplier is still in stock and still compliant | MWSTG 10; A9; UWG 3 1 b |
| On any change | Update legal pages when providers, supplier country, analytics or policies change, with a new "last updated" date | DSG 19; kmu.admin.ch (A3) |
| Price reductions | Use a strike-through price only within PBV Art. 16 limits, with evidence recorded | PBV 16 |
| Yearly | Declare self-employed income in the tax return; AHV contributions on the final assessment; review whether a GmbH or registration makes sense (memo section 7 triggers) | DBG 18; AHVG; memo |
| At CHF 100,000 turnover | VAT registration and commercial register entry become mandatory; ask the ESTV about the mail-order rule | MWSTG 10; OR 931; A9 |

## 6. Build checks requested from the platform agent

| ID | Check |
|---|---|
| B1 | Fail a `live` build if any legal page has remaining placeholders (same as G2 in `legal-pages-checklist.md`). |
| B2 | Fail a `live` build if any `listed` catalog item has a non-null `compare_at` without evidence fields (for example `compare_at_evidence: { from, to, source }`, with `to - from` of at least 30 days, or the Art. 16 para. 3 time-limit rule). |
| B3 | Fail a `live` build if `policies.ships_to` is not exactly `["CH"]` while `markets` is `["CH"]`, or if the markets include the EU and the EU items (consent mechanism, withdrawal function, phone, Art. 27 representative) are missing. |
| B4 | Fail a `live` build if `analytics.provider` is anything other than `none`, `goatcounter` or `cloudflare-web-analytics`, or if any third-party script domain other than the configured provider appears in the built HTML. |
| B5 | Warn when a cart total exceeds CHF 62 without the import notice component. Fail if the notice component is absent from the cart page of a live store. |
| B6 | Fail a `live` build if JSON-LD contains `aggregateRating` or `review` without a real-reviews data source. |
| B7 | Optional: check that catalog CHF prices match a generated Stripe price mapping file, which contains public price IDs, not secrets. |
| B8 | Fail a `live` build if the checkout provider is `paypal-standard-cart` (deprecated; tamperable amounts; `payments.md` 5d). |
