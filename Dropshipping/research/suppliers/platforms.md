# Supplier platforms for a CHF-0 dropshipping portfolio serving Switzerland

Research date: 2026-12-08. Machine-readable version: `data/suppliers.json`. Many vendor pages (Gelato pricing, BigBuy, Printful help, AliExpress terms) returned 403/404 to our fetcher, so some figures come from secondary sources and are labelled. Anything marked "null" or "unverified" must be checked by the adult account holder in the live account before relying on it.

## 1. Recommendation

**Primary route (physical goods): CJdropshipping, ordered through its public API.** Free account, no subscription, a documented developer API (key to access token), and a Frankfurt warehouse. Weakness: reputation. Trustpilot withholds an overall score ("breach of guidelines", fake reviews removed) and 1-2 star reviews describe dispatch delays, tracking mismatches and post-payment price increases. Mitigation: order a sample of every product, and only list products whose real CH shipping cost and time we have seen in the CJ calculator.

**Primary route (print-on-demand): Gelato.** Switzerland is on its list of production-hub countries; over 85% of orders are produced in the destination country (Gelato support page). A Swiss-made item avoids the import VAT, duty and clearance fee that make China parcels awkward. Free plan with API (secondary source).

**Backup route: AliExpress, ordered manually by the account holder** (DSers free plan only if a Shopify/Woo storefront ever exists). Largest catalogue, widely available, but no usable ordering API for our static stores, so every order is a manual step.

**Not recommended at CHF 0:** Zendrop (automation paid), Spocket, AutoDS, Syncee (core features paid), BigBuy (cost model unverified and likely paid, EU VAT number needed). EPROLO and HyperSKU: not enough verifiable data.

Honest caveat: a real quality verdict on CJ cannot come from desk research. The per-product verification wave must order samples.

## 2. Comparison table

| Platform | Cost model (free vs paid) | Card at signup | Min age / holder | API (free?) | CH shipping | Verdict |
|---|---|---|---|---|---|---|
| CJdropshipping | Free account, pay per order, prepay; no subscription | Not needed per third-party guide | Age of majority in country of residence (CJ ToS s.1) | Yes, key to token, 180-day token; fee not stated (probably free, verify) | Yes, about 10 days median China to CH (third-party, all services); verify per SKU | Recommended |
| AliExpress direct | No fee; card/other payment per order | Yes, to pay | Adult (over 18 per EU guide; ToS clause not retrieved) | No usable ordering API | Yes, 7-16 days | Usable (backup) |
| DSers free | Free: 3 stores, 3K products, 500 imports/day; paid USD 19.90/49.90/499.90 | Not stated | 18 (DSers ToS) | No public API; Shopify app | As AliExpress | Usable only with Shopify/Woo |
| Alibaba | Free buyer account; per-order payment; samples 1-10 units | Yes | Not found | No | Supplier-specific | Usable for samples |
| EPROLO | Sources conflict (free vs on request) | Unknown | Unknown | Unknown | Unknown | Unverified |
| HyperSKU | Nothing found | Unknown | Unknown | Unknown | Unknown | Unverified |
| Zendrop | Free plan without auto-fulfilment; Pro about USD 49/mo | Unknown | Unknown | Unknown | Unknown | Avoid |
| Spocket | About USD 39.99/mo; free tier disputed | Unknown | Unknown | Unknown | Unknown | Avoid |
| AutoDS | No permanent free plan; USD 9.90+ and auto-order add-on | Unknown | Unknown | Unknown | n/a | Avoid |
| Syncee | Free browse only; paid from about USD 19/mo | Unknown | Unknown | Unknown | Unverified | Avoid |
| BigBuy | Unverified, reportedly paid; EU VAT number matters | Unknown | Unknown | Yes, free? unknown | Unverified | Avoid |
| Gelato | Free plan; pay per print; Gelato+ optional | Unknown | Unknown | Yes, on free plan (secondary source) | Local CH production | Recommended (POD) |
| Printful | Pay per order; 8.1% Swiss VAT collected at checkout | Unknown | Unknown | Yes, private token, free? not stated | Yes; duties still on customer | Usable |
| Printify | Free plan; Premium USD 39/mo (not needed) | Unknown | Unknown | Yes, PAT, free? not stated | Unverified; choose EU providers | Usable |

## 3. Per-platform detail

### CJdropshipping
- **Cost:** account free, no card at signup (third-party guide). Pay product plus shipping per order. ToS: "Prices for our products are subject to change without notice", and CJ may refuse any order. Payment terms and fees pages were not retrievable; prepay is assumed and must be confirmed in the account.
- **Age:** "you represent that you are at least the age of majority in your country of residence" (CJ ToS s.1). CJ's user agreement also mentions civil capacity. So an adult account holder is required.
- **API:** developers.cjdropshipping.com, API key exchanged for an access token valid 180 days, token endpoint at 1 call/second. No fee is mentioned, but the page does not say it is free either.
- **Shipping:** Frankfurt warehouse; EU lightweight routes CJPacket Euro Ordinary (0-1 kg) at USD 1.80/kg plus USD 0.80 per shipment (subsidised, July 2026 post). CH-specific price/time must come from the calculator per SKU.
- **EU duty:** from 1 July 2026 the EU charges about EUR 3 per item (by tariff classification) on low-value parcels; some CJ routes bundle it. Relevant if we sell to DE/AT.
- **Returns:** ToS says shipping is charged once per order including returns, no restocking fee. The returns policy page was not retrieved.
- **Quality:** see Trustpilot caveats above (13,508 reviews, score withheld).
- **Images:** the ToS bars copying the "Service" and has no explicit image licence for resellers. Do not assume permission; ask CJ in writing, or shoot our own photos from the sample.

### AliExpress / DSers
- AliExpress: retail marketplace, pay per order at checkout. The terms page fetch failed; the EU guide says it is for over-18s. Per-seller image copyright applies; no reseller licence found.
- DSers: free Basic plan of 3 stores, 3K products, 500 imports/day. Paid trials of 14 days exist; whether a card is required is not stated, so do not start a trial. ToS: "at least eighteen (18) years old", one account per customer, no refunds at account termination. DSers is a Shopify app (WooCommerce per a review); no custom-store connector was found, so for our static stores it provides no automation.

### Alibaba
Free buyer account, Trade Assurance escrow, samples of about 1-10 units, some listings MOQ 1. Useful for samples and for finding a factory behind an AliExpress item. Not true dropshipping. No buyer age rule found.

### Paid-automation tools (Zendrop, Spocket, AutoDS, Syncee)
All put order automation or listing management behind a monthly fee (sources in `suppliers.json`). Under the CHF 0 rule they fail unless we later accept a fee. Third-party price pages disagree; recheck if the budget changes.

### BigBuy
Real EU wholesaler with an API (catalogue, orders, shipping cost, tracking). VAT: orders with a valid EU VAT number are VAT-free, otherwise destination VAT is charged. Cost model and CH shipping unverified; the pricing page returned 403. A third-party claim of EUR 120/month is unverified. Treat as paid until proven otherwise.

### Print-on-demand
- **Gelato:** production hubs in 32 countries including Switzerland; free plan (2 stores) with API per secondary sources; Gelato+ optional USD 19.99-29.99. Company claims 90% of orders arrive within 5 days, which is a marketing figure, not CH-specific.
- **Printful:** collects 8.1% Swiss VAT on Swiss orders (registered in CH since 1 June 2022); the customer still pays duties; Printful DDP is only for Canada and the UK. API: private token, "Package shipped" webhook, 120 calls/min. Trustpilot about 4.5.
- **Printify:** free plan; Premium USD 39/month from 17 Feb 2026 only gives discounts. API with personal token (one year), 600 requests/min, webhooks. Choose EU print providers.

## 4. Automation path at zero fixed cost

Our stores are static Astro sites with no server, so automation must sit outside the browser.

1. Customer pays through the store's checkout provider (separate legal/payments research decides which).
2. The provider's webhook (or a scheduled poll) triggers a GitHub Actions workflow or free serverless function that writes the order into a queue. No fixed cost on public repos; secrets in GitHub Secrets, never in the repo.
3. For CJ: call the CJ API to create the order and pay from the CJ balance. For Gelato/Printful/Printify: call their order API. All of these need an adult account holder to create the account and API key.
4. Tracking sync: Printful has a "Package shipped" webhook; Printify supports webhooks; Gelato and CJ webhooks are unverified, so poll their order endpoints on a cron schedule.
5. Customer notification emails need a free sender; that belongs to the infrastructure research.

Practical limit: human approval of each supplier payment is advisable at first, because the account holder carries the commitment. Until an API key exists, step 3 is manual.

## 5. Cash flow (who pays first)

Every route is prepay per order. We must pay the supplier when we place the order. Customer money arrives through the checkout provider, often with a payout delay, so with a CHF 0 budget the account holder's own card or wallet fronts the money. Consequences: (a) keep an item's cost well below the amount we collect, (b) refund cost for lost parcels falls on us, (c) a payment-provider reserve or hold can leave the supplier payment unfunded. The legal/payments research should model payout timing.

## 6. Swiss customs and VAT, supply side

- **Importer pays at the door unless DDP.** BAZG: carriers such as DHL, UPS and Swiss Post clear parcels using the sender's declaration, and carrier clearance fees are billed to the recipient with duties and taxes. The BAZG says the sender must describe contents completely and accurately.
- **VAT 8.1%** (2.6% reduced for food, books and some other goods). Tax under CHF 5 is not collected, which corresponds to an assessment base of about CHF 62 at 8.1% (BAZG). Customs duty is based on gross weight, often under CHF 1 per kilo; duty under CHF 5 is not levied.
- **Swiss Post clearance fees** (post.ch, accessed 2026-12-08, excl. VAT): basic fee CHF 13.00 for EU origin, CHF 16.00 for other countries; CHF 1.50 discount if paid online; surcharge 3% of goods value (incl. shipping and duties); maximum CHF 70. Other charges: general processing CHF 25.00, notification CHF 13.00, inspection and storage CHF 20.00. GLS parcels: import administration CHF 18.00. Whether the basic fee is charged on parcels under the CHF 5 tax limit was not stated; treat as unknown.
- **DDP:** Swiss Post's PDDP service covers exports from Switzerland to Europe and the USA, not imports into CH. For imports DDP means the supplier or its carrier pays Swiss VAT before delivery. Printful collects Swiss VAT at checkout but not duties; CJ and AliExpress DDP to CH is unverified.
- **Seller VAT obligation:** foreign mail-order sellers with at least CHF 100,000 annual turnover from small consignments must register for Swiss VAT with a Swiss tax representative (ESTV). Platforms taxed as deemed supplier since 2025 (secondary sources).
- **Customer price transparency:** a Swiss customer of a China parcel may face VAT plus a CHF 13-16 clearance fee that could exceed the product price. Show this honestly in store shipping copy or prefer low-tax routes (local POD, EU warehouse, parcels under about CHF 62 value if clearance fee is not triggered, verify).
- **EU:** from 1 July 2026 about EUR 3 per item duty on low-value consignments (CJ post). IOSS handling per CJ route is unverified.

## 7. Supplier vetting checklist (use for every product)

Pass all hard checks before shortlisting; record the date and source.
1. Ships to CH: shipping method, cost and days shown in the supplier's own calculator, not a listing banner. Screenshot or note.
2. Who pays CH VAT, duty and clearance fee? DDP or recipient pays; estimate the customer's total at the door.
3. Seller history: age of store, ratings, order count, response to bad reviews; read the 1-3 star reviews for the same item.
4. Photos in reviews match the listing; check for stock images only (a red flag for drop-in clones).
5. Order a sample (account holder). Compare quality, packaging, arrival time, tracking behaviour.
6. Tracking: carrier named, number valid within the supplier's stated dispatch time; test with the sample.
7. Stock and price stability: price changes after payment, stock-outs, "processing" for weeks.
8. Returns and refunds: written policy, who pays return shipping, whether the supplier accepts our customers' returns or only our stock.
9. Images: written permission or licence to use the supplier's photos; else take our own photos or use honest illustration.
10. Safety and legal: CE/ElektroG marking for electronics, REACH for cosmetics/jewellery, no counterfeits or brand-name goods, no regulated goods (batteries, liquids, cosmetics need extra checks).
11. Margin: supplier cost + shipping + 8.1% VAT-on-our-sales effect + payment fees + returns allowance < target price.
12. Supplier contact: working chat or email; do not rely on a single point of contact.
13. Red flags to reject: no verifiable address, price far below peers, "too good to be true" reviews, only stock photos, refuses a sample, asks for payment outside the platform, no tracking, constant claim of "ships from EU" without evidence.

## 8. Sources (all accessed 2026-12-08)

- CJdropshipping Terms of Service: https://cjdropshipping.com/termsofservice
- CJ developer docs (auth): https://developers.cjdropshipping.com/en/api/api2/api/auth.html
- CJ EU customs update July 2026: https://cjdropshipping.com/blogs/cj-news/EU-Customs-Duty-Update-for-July-2026
- CJ on Trustpilot: https://www.trustpilot.com/review/cjdropshipping.com
- CJ free account (third party): https://revenuegeeks.com/?p=28142
- DSers pricing: https://www.dsers.com/pricing ; DSers terms: https://www.dsers.com/terms-of-service
- AliExpress age (EU guide): https://better-internet-for-kids.europa.eu/en/guide-to-apps/aliexpress
- Delivery times China to CH (parcelsapp): https://parcelsapp.com/en/delivery-times/china/switzerland
- Alibaba samples: https://activity.alibaba.com/page/resources/how-to-request-samples.html ; https://www.salehoo.com/learn/alibaba-dropshipping
- Zendrop/Spocket/AutoDS pricing comparison: https://www.dropified.com/blog/dropshipping-app-pricing-compared/
- Syncee free plan: https://help.syncee.com/en/articles/8885619-before-subscribing
- BigBuy API: https://bigbuy.eu/en/api_bigbuy.html ; BigBuy taxes: https://www.bigbuy.eu/en/taxes.html
- Gelato production countries: https://support.gelato.com/en/articles/8996076-where-do-you-print-locally ; Switzerland page: https://www.gelato.com/print-on-demand/switzerland ; pricing summary: https://ecommerce-platforms.com/articles/gelato-print-on-demand-pricing
- Printful Swiss VAT: https://help.printful.com/hc/en-us/articles/4883595323036-Why-am-I-charged-VAT-for-orders-shipped-to-Switzerland- ; API: https://developers.printful.com/docs/
- Printify API: https://developers.printify.com/ ; Premium change: https://help.printify.com/hc/en-us/articles/42641734110225
- Swiss Post import clearance fees: https://www.post.ch/en/receiving-mail/import-customs-clearance
- Swiss Post PDDP (exports only): https://www.post.ch/en/business-solutions/exports-imports-and-customs-clearance/exports/postal-delivered-duty-paid/general
- BAZG parcels and VAT: https://www.bazg.admin.ch/en/receipt-of-letters-and-parcels ; https://www.bazg.admin.ch/en/courier-by-post-online-shopping-mail-order-importation-companies
- ESTV mail-order VAT: https://www.estv.admin.ch/en/vat-mail-order-trade-and-platform-taxation
