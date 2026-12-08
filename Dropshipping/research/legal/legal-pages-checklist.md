# Legal pages: requirements checklist

> **Research summary, not legal advice. Verify with a professional before launch.**
> Accessed 2026-12-08. Legal sources and quotations are in `store-compliance-ch-eu.md` (section numbers given as A1 to C), `payments.md` and `legal-operator-memo.md`. Only new sources are linked here.

**Purpose.** This file lists what each legal page of a store must contain, with Switzerland first and EU additions at the end. It is the specification for the `legal` module.

**The last column** compares each item with the templates the platform agent has already written (`packages/commerce/src/legal/en.js` and `de.js`, read on 2026-12-08):
- **covered**: the template already does it.
- **data**: the template is right, but the store config or `OPERATOR_JSON` must supply the value.
- **gap**: a change is requested; gaps are collected in section 9.

## 0. Inputs

### 0.1 `OPERATOR_JSON` (GitHub secret, never in the repo)

| Field | Status in `operator.js` | Requirement |
|---|---|---|
| `legal_name` | required | The owner's **full first and last name**. A store brand alone is not enough (UWG Art. 3 para. 1 lit. s; A1). Stripe's TWINT onboarding requires "der vollständige Vor- und Nachname" of a sole proprietor's owner ([Stripe TWINT docs](https://docs.stripe.com/payments/twint)). |
| `street`, `postal_code`, `city`, `country` | required | A real postal address where the owner can be reached. **Not a P.O. box and not a cover address** (SLK principle C.2; A1). Stripe/TWINT: street, house number, postcode and city. The owner decides whether this is the home address or a paid business address (memo section 8). |
| `email` | required | A mailbox that is monitored, because legal requests arrive there: data access requests must be answered within 30 days (DSG Art. 25, A4). |
| `phone` | optional | Not required by Swiss law. Required for EU consumers (CRD Art. 6, B4) and for TikTok e-commerce ads (`platform-terms.md` section 5). |
| `vat_id` | optional | Only if VAT-registered ("CHE-…MWST"). While it is absent, nothing on the site or receipts may show VAT (MWSTG Art. 27, A9). |
| `legal_form` | **missing (gap G1)** | For example "Einzelunternehmen" / "sole proprietorship". Stripe's TWINT review requires the site to show the business's legal form ("Muss die Rechtsform des Unternehmens deutlich anzeigen"). It also makes clear that the brand is not a company. |
| `uid`, `commercial_register` | **missing (gap G1)**, optional | Only if the owner registers the business (memo section 3): the UID ("CHE-…") and the register entry. Not needed while unregistered. |

### 0.2 Store config (`data/stores.json`)

- **`markets`:** `["CH"]` for every store at launch (part C). Any EU code switches on the EU sections (`hasEuMarket`), which must then be completed (section 8).
- **`languages`:** must include `de` for a German-speaking Swiss audience (A3). The first language listed prevails (template clause).
- **`policies`:**
  - `ships_to` must be `["CH"]` only. Leave out `LI` until Liechtenstein customs and VAT handling has been checked (open point in C).
  - `ships_from` must name the **country** (for example "China" or "Germany (supplier warehouse)"). The privacy notice uses it as the country of disclosure (DSG Art. 19 para. 4), and the shipping page as the origin disclosure (MSchG Art. 47 para. 3 lit. c; A8).
  - `processing_days` and `delivery_days` must be measured ranges, not supplier best cases (A8).
  - `duties` must be `"customer"` for normal dropshipping (DDP is unattractive, A9). The shipping page text must then be specific; see gap G4.
  - `return_to` must be the country of the return address. It is not yet required for live (gap G2).

### 0.3 Placeholder behaviour

This is already implemented:
- Missing values render as a visible `<mark class="legal-placeholder">[Missing: …]</mark>` and are collected in `placeholders`.
- A missing operator identity forces preview mode.
- The template carries a "has not yet been reviewed by a lawyer" preview note.

What is requested:
- A live build must have **zero** remaining placeholders on all five pages (gap G2). Today only the operator, the checkout status and eight policy fields block `live`. Placeholders such as `policies.return_to`, `checkout.provider`, `contact.form_provider` or `analytics.provider` would still be published.

## 1. Impressum

| # | Must contain | Basis | Template |
|---|---|---|---|
| 1.1 | Store brand and "operated by" the owner's full legal name | UWG 3 1 s; A1 | covered |
| 1.2 | Legal form ("Einzelunternehmen / sole proprietorship") | Stripe TWINT site requirement; clarity under UWG 3 1 b | **gap G1** |
| 1.3 | Postal address: street and number, postcode, city, country | UWG 3 1 s; SLK C.2 | covered (data) |
| 1.4 | Email address | UWG 3 1 s ("einschliesslich derjenigen der elektronischen Post") | covered (data) |
| 1.5 | Phone: optional in CH; shown if provided; placeholder if the EU is targeted | CRD Art. 6 (EU) | covered |
| 1.6 | UID / commercial register entry, if registered | A1 | **gap G1** |
| 1.7 | VAT number, only if VAT-registered | MWSTG 27; A9 | covered |
| 1.8 | Reachable from every page (footer link "Impressum") | UWG 3 1 s ("klare … Angaben") | store markup; check in launch gate |

Note: the "External links" disclaimer in the template is harmless but has no legal effect under Swiss law. It can stay.

## 2. Privacy notice (Datenschutzerklärung)

| # | Must contain | Basis | Template |
|---|---|---|---|
| 2.1 | Controller: the owner's name, address, email | DSG 19 2 a | covered |
| 2.2 | Purposes per processing (hosting, cart, contact, orders, fulfilment, analytics) | DSG 19 2 b | covered |
| 2.3 | Recipients or categories: host, payment provider, supplier, carriers, analytics, form backend | DSG 19 2 c | covered |
| 2.4 | **Email/mailbox provider** of the operator address (it stores all customer emails) | DSG 19 2 c; DSG 9 (processors) | **gap G3** |
| 2.5 | **Checkout Worker** (Cloudflare) if the primary checkout design is used: it receives the cart contents and the IP address | DSG 19 2 c, 19 4 | **gap G3** |
| 2.6 | Countries abroad with the safeguard or exception: USA (host, DPF or SCC), EU (GoatCounter, adequacy), **supplier country by name** (contract exception Art. 17 1 b no. 1) | DSG 16, 17, 19 4; A4 | covered (data: `ships_from` must name the country) |
| 2.7 | Data categories (implicit in each section: name, address, email, phone, order, IP, payment status) | DSG 19 (minimum is purposes and recipients; categories are good practice) | covered |
| 2.8 | Cart in localStorage, no cookies | FMG 45c; A5 | covered |
| 2.9 | Analytics: tool, data, purpose, country, and **how to refuse** | FMG 45c (opt-out); A5 | covered (opt-out by content blocker or disabling JavaScript; a one-click opt-out link would be friendlier, optional) |
| 2.10 | Phone number collected at checkout (if enabled): purpose is delivery | DSG 19 2 b | **gap G3** (template says "where the carrier requires it", which is fine if Stripe collects it; mention Stripe checkout fields) |
| 2.11 | Retention: 10 years for order and accounting records; emails as needed | OR 958f; DSG 19 / 25 2 | covered |
| 2.12 | Rights: access (free, 30 days), data portability, correction, deletion, objection; FDPIC contact | DSG 25, 28, 32; A4 | covered |
| 2.13 | No marketing pixels or newsletter tracking. If they are ever added: prior consent and a new section | FDPIC cookie sheet; A5 | covered (no pixels) |
| 2.14 | "Last updated" date | good practice | covered |

Do **not** mention a Swiss representative (not needed, DSG 14) or a record of processing activities (exempt, DSV 24).

## 3. Terms and conditions (AGB)

| # | Must contain | Basis | Template |
|---|---|---|---|
| 3.1 | Scope; the brand; the seller's identity with a link to the Impressum | UWG 3 1 s | covered |
| 3.2 | Ordering steps, error correction in cart and checkout, conclusion of contract | UWG 3 1 s nos. 2 and 3 | covered |
| 3.3 | Electronic order confirmation without delay | UWG 3 1 s no. 4 | covered (also needs real emails; launch gate) |
| 3.4 | Prices: final prices in CHF; VAT statement (not registered → no VAT); shipping shown separately before ordering | PBV 3, 4; MWSTG 27 | covered |
| 3.5 | Import charges: reference to the shipping page | PBV 3/4; UWG 3 1 b; A9 | covered |
| 3.6 | Payment methods and timing (advance payment) | SLK C.2 | covered |
| 3.7 | Delivery area (CH), delivery times as estimates, what happens on delay | UWG 3 1 b; A8 | covered (cancellation right on delay is on the shipping page) |
| 3.8 | Warranty: statutory, **not excluded**, 2 years, seller pays returns of defective goods | OR 197 ff., 210 4; UWG 8; A6 | covered |
| 3.9 | Voluntary returns: reference to the returns page | A7 | covered |
| 3.10 | Liability: no exclusion of intent or gross negligence; product liability unaffected | OR 100; PrHG 8; UWG 8 | covered |
| 3.11 | Swiss law, CISG excluded, consumer jurisdiction (ZPO Art. 32) | IPRG 114/120; ZPO 32 | covered |
| 3.12 | Language versions and which one prevails | A3 | covered |
| 3.13 | **Acceptance at checkout:** a checkbox on the payment page (Stripe `consent_collection.terms_of_service=required`) and terms available before ordering | kmu.admin.ch (A3); [Stripe customize docs](https://docs.stripe.com/payment-links/customize) | checkout configuration; launch gate |
| 3.14 | **Version kept per order** (which terms applied) | kmu.admin.ch recommends keeping the version | partly covered: the git history of the rendered page is the archive. Gap G5: show the "last updated" date in the order confirmation or keep a dated copy. |
| 3.15 | Do not include: price changes after order, "delivery times non-binding" without a cancellation right, returns of defective goods abroad at the customer's cost, jurisdiction abroad | UWG 8; A3 | covered (none present) |
| 3.16 | Payment Links fallback: "one checkout per product" explained | UWG 3 1 s no. 2 | covered |

## 4. Shipping page

| # | Must contain | Basis | Template |
|---|---|---|---|
| 4.1 | Delivery countries (CH only) | A8, C | covered (data) |
| 4.2 | **Dispatch country** and that the supplier ships directly; separate parcels possible | MSchG 47 3 c; UWG 3 1 b; A8 | covered (data) |
| 4.3 | Processing and delivery time as realistic ranges, labelled as estimates | UWG 3 1 b; ARCHITECTURE constraint 4 | covered (data must be measured) |
| 4.4 | Shipping costs, and free-shipping threshold if any | PBV 4 | covered |
| 4.5 | **Import VAT and carrier fees, concretely:** orders up to about CHF 62 including shipping are normally free of import VAT (tax ≤ CHF 5 is not collected). Above that: 8.1 % import VAT plus the carrier's clearance fee. Example: Swiss Post charges CHF 16 (from non-EU countries) or CHF 13 (from the EU) plus 3 % of the value; check the current carrier fees. | UWG 3 1 b; PBV 3/4; A9 | **gap G4**: the template text for `duties: "customer"` is generic ("depends on the value … and the carrier's fees") |
| 4.6 | Tracking: sent by email when available | A8 | covered |
| 4.7 | Late, lost or damaged parcels; customer may cancel and get a refund after a delay | UWG 3 1 b, 8; A8 | covered. Optional improvement: a fixed number of days after the latest estimate instead of "a reasonable additional period that we agree with you". |

## 5. Returns, refunds and warranty page

| # | Must contain | Basis | Template |
|---|---|---|---|
| 5.1 | No statutory right of withdrawal for online purchases in CH; the voluntary policy applies | OR 40a/40b; A7 | covered |
| 5.2 | Voluntary return window (or "no returns of defect-free goods"), condition of goods | UWG 3 1 b; A7 | covered (data) |
| 5.3 | Who pays return shipping for voluntary returns | A7 | covered (data) |
| 5.4 | **Country of the return address**, stated before purchase, with the expected cost if abroad | UWG 3 1 b, 8; A7, A8 | covered (data `return_to`, currently not blocking live → G2) |
| 5.5 | Refund method (original payment method) and deadline | A7 | covered (data) |
| 5.6 | Exclusions (hygiene items, custom items), if any | A7 | **optional** (add a `return_exclusions` text if a store sells such items) |
| 5.7 | Defects: photo-based claim, no return to China required, seller bears return cost, 2-year warranty, customer's choice of remedy | OR 197 ff., 205, 206, 210; A6 | covered |
| 5.8 | Contact procedure (email with order number) | A7 | covered |

## 6. Other places that carry legal content

These are outside the five legal pages but part of the same duties. They are checked in `launch-gate.md`.

- **Every page:** footer links to Impressum, privacy, terms, shipping, returns and contact.
- **Product page:**
  - CHF final price; product clearly specified (PBV 3, 9).
  - `compare_at` only with evidence (PBV 16).
  - Ships-from country and delivery range (A8).
  - Real images (ARCHITECTURE).
  - Safety warnings and age labels where the product needs them, in the required languages (PrSV Art. 8, A10).
  - No scarcity timers, invented stock or reviews (UWG 3 1 b).
- **Cart:**
  - Edit quantities and remove items (UWG 3 1 s no. 3).
  - Subtotal, shipping and total.
  - Link to the terms.
  - Import-charge notice when the total exceeds about CHF 62 (A9).
- **Checkout (provider-hosted):**
  - CH-only shipping.
  - Shipping rate shown.
  - Terms checkbox.
  - Privacy link.
  - Statement descriptor naming the store (`payments.md` 3, 5c).
- **Confirmation page and email:**
  - Order summary and seller identity (UWG 3 1 s no. 4).
  - Delivery estimate, ships-from country, import note if relevant.
  - No VAT line while not registered.
- **About page:** honest. Operated by a sole proprietor in Switzerland; products are sourced from and shipped from the named country. No "Swiss made", Swiss cross or "Swiss quality" for foreign goods (MSchG 47, A8).
- **FAQ:** answers must match the policies. The FAQ is not a place for different promises.
- **TikTok videos and captions:** prices in videos must be real CHF prices (PBV 13/14); commercial-content toggle on (`platform-terms.md`).

## 7. Language

- German is the recommended main language for Swiss stores (A3). English may be added, with a clause saying which version prevails (covered).
- Product **safety warnings** follow PrSV Art. 8 (all official languages unless symbols suffice), which is stricter than the language of the legal pages (A10).
- French and Italian legal pages are needed only if a store targets Romandie or Ticino. Not planned.

## 8. EU add-ons (only if a store's `markets` includes an EU/EEA country)

Not recommended at launch (part C). If ever enabled, all of the following must be completed before live:

| # | Item | Basis | Template |
|---|---|---|---|
| 8.1 | Phone number in the Impressum | CRD Art. 6(1)(c); B4 | covered (placeholder) |
| 8.2 | GDPR section: legal bases, rights Art. 15 to 22, right to complain (Art. 77) | GDPR 3(2), 13; B6 | covered |
| 8.3 | **Art. 27 GDPR representative in the EU** (a paid service in practice; the owner decides) | GDPR 27; B6 | covered (placeholder) |
| 8.4 | **Consent before analytics** for EU visitors | ePrivacy 5(3); EDPB 2/2023; A5 | covered (placeholder; mechanism not built) |
| 8.5 | 14-day withdrawal information, model withdrawal form | CRD Art. 6(1)(h), 9 to 16, Annex I; B4 | covered |
| 8.6 | **Online withdrawal function** (from 19 June 2026) | CRD Art. 11a (Directive (EU) 2023/2673); B4 | covered (placeholder; function not built) |
| 8.7 | Legal guarantee, 2 years minimum | Directive (EU) 2019/771; B5 | covered |
| 8.8 | Rome I clause (consumer keeps home-country protection) | Rome I Art. 6(2); B1 | covered |
| 8.9 | GPSR: EU responsible person, manufacturer details, product identifiers and warnings on each listing | GPSR Art. 16, 19; B2 | **not in templates** (product-level data) |
| 8.10 | EUR prices including VAT; IOSS/OSS registration via an intermediary | B3; A9 | **not in templates** |
| 8.11 | Packaging registration (e.g. LUCID for Germany) | B8 | outside the site |

## 9. Gaps requested from the platform agent

| ID | Request |
|---|---|
| G1 | Add optional `OPERATOR_JSON` fields `legal_form` (default text "Einzelunternehmen" / "sole proprietorship" when absent), `uid` and `commercial_register`. Show them in the Impressum and in the terms' seller clause. |
| G2 | Fail the build for a `live` store if any rendered legal page has `placeholders.length > 0`. In particular, make `return_to` and `ships_to` required for live. |
| G3 | Privacy notice: add a configurable "email provider" recipient (store or operator config, for example `contact.mail_provider` and its country). Add a section for a server-side checkout endpoint (Cloudflare Worker: cart contents, IP address, USA, DPF/SCC) when `checkout.endpoint` is set. Add a `stripe-checkout` provider name to `PROVIDER_NAMES`. Mention phone collection at checkout if enabled. |
| G4 | Shipping page, `duties: "customer"`: add the concrete threshold sentence (about CHF 62 including shipping; 8.1 % import VAT above that; carrier clearance fee example). Make the carrier fee figures config values with an "as of" date, not hard-coded text. Add the matching cart notice above CHF 62. |
| G5 | Order confirmation: include the terms' "last updated" date or a link to the dated version. |
| G6 | Do not use `paypal-standard-cart` for live stores. PayPal marks the cart upload command as deprecated, and client-side amounts can be tampered with (`payments.md` 5d). |
