# Cross-review: niche and product selection

Reviewer: independent cross-review agent (wave 2). Date: 2026-12-08. All web sources were accessed on 2026-12-08.

Reviewed:
- `research/market/niche-report.md`, `data/niches.json` and `data/products.json`.
- `research/legal/*`: A6 to A10 and C in `store-compliance-ch-eu.md`, plus `payments.md` and `launch-gate.md`.
- `research/suppliers/platforms.md`.
- `research/marketing/*`.

**Evidence labels.** Every claim carries one of these labels:
- **[S]** sourced, with the URL in the text or in section 12.
- **[P]** from a project file.
- **[E]** an estimate, with its assumptions stated.
- **[R]** my reasoning.

## 1. Executive verdict

| Store | Verdict | Launch rank | One-line reason |
|---|---|---|---|
| `swiss-map-art-pod` | **GO WITH CHANGES** | **1** (market agent: 2) | It is the cheapest store to test: no samples are needed, there is no China transit, and its Swiss motifs pull Swiss viewers by themselves. Its weak points: the costs rest on a proxy, and the hiking map runs head-on into swisstopo's own product. |
| `adult-slow-craft-kits` | **GO WITH CHANGES** | **2** (market agent: 1), not before about March 2027 | The content suits TikTok, but most of the reach will land in DE/AT, which a CH-only store cannot serve. The kits are 1.2-1.7x the price of Swiss branded kits. Launch is gated on samples, real CJ quotes and a DE/FR/IT insert. |
| `reading-and-journaling-accessories` | **NO-GO as a separate store at launch** | none; a collection inside store 2 | The store fails the market agent's own private-label test: the sleeve costs more than at Orell Füssli, and the holder and journal are saturated on AliExpress. The demand evidence is German and is about books, not accessories. Keep one bundle as a collection in the crafts store. |

**Ranked launch order:**
1. Map art (POD).
2. Craft kits, with a "cozy reading" collection of one bundle.
3. Re-evaluate after 8 weeks of store-2 data. The options are a standalone reading store (only with an own-design non-commodity hero, see section 8.3), French-speaking Switzerland for map art (the cheapest expansion), or DACH for crafts (needs the paid EU set-up, so it is an owner decision).

**Required changes, short list.** Details are in sections 2 to 9.
1. **Gelato gate.** List a poster size only when Gelato's real CH product plus shipping cost, including any VAT on Gelato's invoice, is at or below the 35%-floor limit:
   - 30x40 at CHF 34.90: CHF 20.13 or less.
   - 50x70 at CHF 54.90: CHF 31.95 or less.

   The market agent's own kill line ("a 30x40 costs more than about CHF 15") is too lax: at CHF 15 plus shipping and VAT the margin is 25% (section 4.3).
2. **Map-art data and naming.**
   - Print "© swisstopo" on the poster itself, not only on the website.
   - Restrict lake prints to lakes that swissBATHY3D covers fully.
   - Handle border peaks, which swissALTI3D does not cover on the foreign side.
   - Never use peak names in brand or line names. Run a Swissreg check per name before listing; Matterhorn is a registered word mark.
3. **Replace or reposition the hiking-region map.** swisstopo sells a custom map with GPX upload for CHF 22.80 (mySwissMap).
4. **Crafts gates.**
   - Each SKU's verified product plus shipping cost must not exceed its floor limit (section 4.1).
   - The supplier must confirm a DE/FR/IT safety insert (PrSV Art. 8). Without it, crafts is NO-GO.
   - Plan a 12% allowance for the first 3 months.
   - Reprice the 3-design set to CHF 44.90.
   - Turn the coaster kit into a bundle.
5. **Reading.** Make no standalone sleeve, no standalone page holder and no leather journal at launch. Only the cozy reading set, as a collection in store 2.
6. **Kill and scale triggers.** Measure success by Swiss clicks and add-to-carts, not by views. The market agent's trigger ("more than 70% of views from DE/AT") will almost certainly fire for crafts [E, section 3], so it carries no information.

## 2. The market agent's own challenge list

### 2.1 Was the "cheap Swiss own-brand equivalent" test applied consistently?

The test killed dog (bundle at 2.4x the zooplus private label) and Pilates (Decathlon own brand) [P]. I applied the same test to the selected niches with the market agent's own data plus what I could reach.

| Niche / item | Swiss equivalent and price | Our price | Ratio | Result under the same test |
|---|---|---|---|---|
| Embroidery beginner kit | Creativ Company CHF 15.70 (Galaxus), DMC CHF 16.45 (Brack), RICO CHF 15.95 (Manor) [P] | 19.90 | 1.21-1.27x | **Partial fail.** We are dearer than branded kits that ship next day. |
| Punch needle starter kit | Folia CHF 16.50, Figured'Art 19.70 (Galaxus), DMC 27.95 (Manor) [P] | 27.90 | 1.0-1.69x | **Partial fail.** We sit at the top of the band with a generic kit. |
| Punch needle coaster kit | No coaster anchor. The complete Folia set costs **CHF 16.50** [P]. | 19.90 | above a complete branded set | **Fail as a standalone product** (section 2.4) |
| Padded book sleeve | Orell Füssli "Herzensgrüsse" and "Buchfilz" Fr. 19.90 [P] | 22.90 | **1.15x** | **Fail.** A China item with 2-3 weeks of delivery costs more than the bookstore's own sleeve. |
| Thumb page holder | Orell Füssli handmade Fr. 16.90; Amazon.de EUR 4.99-8.95; AliExpress CHF 1.30 with 9,000+ sold [P] | 9.90 | cheaper than the bookstore, about 7.6x AliExpress | **Fail as a standalone product** under the logic that rejected cleaning gadgets ("customers can buy the identical gadget on Temu for less", `niches.json`) [P] |
| Leather travel journal | No CH anchor collected [P] | 34.90 | unknown | **Untested.** It also fails test 2 (below). |
| Cozy reading set | Derived bookstore equivalent CHF 49.60 [P] | 44.90 | 0.91x | **Pass, narrowly.** Only 9% under bookstore items that are available immediately. |
| Peak and lake contour posters | No Swiss own-brand found. Etsy CHF 31-42 [P]. A German-language competitor, Marmota Maps "Alpenberge" (Matterhorn A3), exists (search result only, not fetched) [S]. | 34.90-54.90 | comparable | **Pass** |
| Hiking-region map / personalised route | **swisstopo mySwissMap: CHF 22.80**. Any map section, national, hiking or historical maps, GPX/KML upload, own title and dedication, cover image [S] | 44.90 / 59.00 | **2.0-2.6x** | **Fail**, at the same ratio that killed dog (2.4x) |

**Galaxus, Manor and Migros/Coop.**
- I could not reach Galaxus product pages (timeout), the swisstopo shop (HTTP 403) or any discounter (Lidl, Aldi, Flying Tiger, Pipoo) in the time and search budget available.
- I found no own-brand craft kit at Migros, Coop, Manor or Galaxus. That is **not proven absence**. The market agent's own section 11 names "retailer own brands at about CHF 10" as the trigger that would kill crafts. A human with a browser should check Lidl/Aldi Suisse seasonal craft ranges and Flying Tiger before samples are ordered (section 10, request R6).
- A Swiss specialist shop (Craftinglove, prices in CHF) sells punch-needle sets with German instructions. This comes from a search-result summary only; the page returned HTTP 429 twice, so price and content are unverified [S].
- If confirmed, the market agent's differentiator ("Amazon.de reviews complain about English-only instructions") applies to cheap Amazon kits, not to the Swiss shelf. DMC and RICO kits sold through Swiss retailers are made for the DACH market and very probably carry German instructions [R].

**Verdict on 2.1.**
- The test was applied strictly to dog and Pilates and leniently to the selected niches.
- It does not kill crafts. The gap is 1.2-1.7x, not 2.4x, and content and curation can plausibly carry that premium [R].
- It does kill the standalone reading items and the hiking map. Section 8 has the per-product calls.

**Saturation test 2 was not applied consistently either.** The market agent's rule is "2,000-20,000+ sold per listing = saturated" [P]. By that rule these are saturated:
- the selected **leather journal** (4,000+ sold),
- the **embroidery kit** supplier listing (2,000+ sold),
- the **thumb page holder** (9,000+).

The first two were nonetheless selected, partly on that very sales evidence.

### 2.2 The 8% returns and defects allowance for kits

- **The arithmetic is right.** I reproduced every base margin exactly (section 4). In expected-value terms, 8% of price corresponds to one of two things [R]:
  - about 8% of orders fully refunded (revenue lost, costs already paid), or
  - about 20% of orders replaced at product plus shipping cost (CHF 11.00 on a CHF 27.90 kit).

  That is reasonable for a steady state with a vetted supplier.
- **It is too low for the first months [E].** The allowance must also absorb:
  - missing or defective parts before supplier QA is proven;
  - lost China parcels;
  - proactive refunds when delivery exceeds the stated maximum, which `payments.md` section 6 recommends [P];
  - the Chinese New Year disruption of a February launch (section 6).

  I would plan **12% for the first 3 months** of kits and bundles. At 12% the punch needle kit falls to 44% (32% under both stresses) and the 3-design set to 37% (26%) [section 4.2].
- **Bundles carry a consolidation risk the allowance does not cover.** If CJ cannot ship the 4-component reading set or the 3-kit set as one parcel (open question 5 of the market report [P]), the cost is a second parcel or a missing item, not a percentage. That is a binary gate, not an allowance: the bundle stays unlisted until a sample order arrives as one parcel.

### 2.3 The add-on margin convention (thumb page holder)

- **The incremental logic is correct [R].** Stripe's fixed CHF 0.30 and the dispute share arise once per order, so an add-on in the same parcel pays only 2.9%. I reproduce 67% (CHF 6.62 per add-on).
- **It rests on three unverified premises:**
  1. **Same parcel.** The same parcel is unverified for CJ. AliExpress sellers ship separately. Sleeve plus holder in one cart gives 52% in one parcel and **43% in two** [section 4.1].
  2. **Never bought alone.** A listed product can be bought alone. Standalone the holder makes 31%, and **7%** under both stresses. The Worker must require a main item in the cart (request R3).
  3. **Shipping CHF 0.50.** The CHF 0.50 marginal shipping is an estimate. At CHF 1.00 and +20% cost the add-on still makes 58%, so this premise is not critical.
- **Marketing problem [R].** The market agent makes the holder the "traffic hook" ("best 2-second demo in the niche"). A video that demonstrates a generic CHF 1.30 item advertises the category, and viewers can find it on Temu or AliExpress. Use the holder inside bundle content, not as a hero video.

### 2.4 Promoting the coaster kit and the leather journal without a Swiss price anchor

- **Coaster kit: disagree, drop it as a standalone product.**
  - At CHF 19.90 it costs more than a complete branded punch-needle set on Galaxus (Folia, CHF 16.50) [P]. That is hard to defend once a buyer compares.
  - The indicative supplier listing is rated 4.3 with 162 sold [P]. On AliExpress, where 4.8-5.0 is typical for the listings in this file, that is a quality warning [R].
  - At a market-consistent CHF 14.90 the margin is 35% at base and 17% under both stresses [section 4.2].
  - **Swap:** a "punch needle starter kit plus coaster kit" bundle at CHF 39.90. It makes 49% at base and 39% under both stresses, ships in one parcel (to be verified), stays below CHF 62 and gives a "second project" story.
- **Leather journal: disagree, set it back to shortlisted.**
  - It has no CH or DE price anchor. The market agent made the price check a precondition for listing but still set the status to `selected` [P].
  - It fails test 2 (4,000+ sold).
  - The skin-contact Cr(VI) question is open [P].
  - It invites the "Traveler's Notebook" naming risk [P].
  - It is off the BookTok reading theme.

## 3. Audience reality and CH-only

**What is known:**
- **TikTok audience.** TikTok ad reach in Switzerland is 2.70m adults (36.5% of adults), 67.2% of them female [S, DataReportal, re-checked]. Pinterest's ad reach in Switzerland is **2.72m**, the same size, and Instagram's is 3.60m [S, same page].
- **The German-language TikTok audience is overwhelmingly outside Switzerland.**
  - About 1.65m Swiss adults on TikTok are German-speaking, assuming they mirror the 61% German main-language share [E; inputs from BFS via the market report, P].
  - DE has 24.6m and AT 2.62m adults on TikTok [P, DataReportal via the market report].
  - So Switzerland holds about **6%** of the adult German-language TikTok audience [E, computed].
- **TikTok says country is a weak signal.** Device and account settings "like your language preference, country setting, and device type" are ranking factors, but "they receive lower weight in the recommendation system relative to other data points we measure" [S, TikTok newsroom].

**Consequence [R].** A German-language video whose content does not identify Switzerland (a punch-needle process video, a book sleeve) will be shown mostly to DE/AT users, who cannot order from a CH-only store. A Swiss-motif video ("your Hausberg Pilatus as a contour poster") selects Swiss viewers by itself: viewers who live under that peak engage.

**Honest expected traffic** [E]. Every parameter below is my assumption, to be replaced by measured data after 30 videos.

Common assumptions:
- 22 posts per month (5 per week, the playbook minimum [P]).
- Median views per post for a new account: 150 (low), 500 (base), 2,000 (high). The experiment framework itself expects "tens to hundreds" early [P].
- Bio-link clicks per CH view: 0.2%, 0.5%, 1.0%.
- Store conversion: 0.5%, 1.5%, 3%.
- Share of views from CH:

  | Content type | Low | Base | High |
  |---|---|---|---|
  | Geography-neutral (crafts, reading) | 10% | 20% | 35% |
  | Swiss motif (map art) | 40% | 60% | 75% |

Monthly results from TikTok alone, per store, months 1-3:

| Store type | Scenario | Views | CH views | CH store visits | Orders |
|---|---|---|---|---|---|
| Geography-neutral | low | 3,300 | 330 | about 1 | about 0 |
| Geography-neutral | base | 11,000 | 2,200 | about 11 | about 0.2 |
| Geography-neutral | high | 44,000 | 15,400 | about 154 | about 4.6 |
| Swiss motif | low | 3,300 | 1,320 | about 3 | about 0 |
| Swiss motif | base | 11,000 | 6,600 | about 33 | about 0.5 |
| Swiss motif | high | 44,000 | 33,000 | about 330 | about 10 |

One 100k-view outlier adds about 1.5 orders for geography-neutral content and about 4.5 for a Swiss motif (base rates) [E].

**Reading of the table [R]:**
- Organic TikTok in a CH-only store will most likely bring **0-5 orders per month per store** in the first three months.
- Per CH viewer, map art converts about 3x better because of the geo-filter, not because of any assumption about demand.
- Two conclusions follow:
  - Do not judge stores by orders in the first 8 weeks. Judge them by CH click-through and add-to-carts.
  - Do not spread one human's posting time across three accounts.
- For map art, Pinterest has a Swiss reach equal to TikTok's, carries a clickable link on every pin, and keeps pins alive for months [P, playbook section 12]. It should be a **co-primary channel**, not "likely the stronger free channel" as a footnote.

**Is CH-only right per store?**

| Store | CH-only? | Reason |
|---|---|---|
| Map art | **Yes.** French-speaking CH next. | The motif is Swiss, so the audience self-selects. Designs are nearly language-free [P]. |
| Crafts | **Yes as a legal start, but probably not viable as a business without DACH** [E] | Most reach goes to DE/AT. DACH needs the paid EU set-up (GPSR responsible person, GDPR Art. 27 representative, IOSS intermediary) [P, legal C], which conflicts with CHF 0. The owner should decide in advance whether a working CH test would justify that cost. Until then, tilt content toward CH: Swiss German captions or voice, Swiss settings, CHF prices, "Versand in die Schweiz" [R]. |
| Reading | **No** standalone CH-only store | The demand evidence is German (28m BookTok books sold in DE [P]). CH-only captures about 6% of that audience [E]. |

## 4. Unit economics (recomputed)

Model as in the market report: final price including delivery, no VAT deducted, Stripe 2.9% + CHF 0.30, disputes CHF 0.20 per order, and an allowance (8% kits and bundles, 5% single China items, 3% POD) [P]. I re-implemented it independently and **reproduce every base margin to the percent** (scripts kept outside the repo).

### 4.1 Recomputed margins and sensitivity

"Both" means +CHF 2 shipping and +20% supplier cost together. The +20% covers promo-price mismatches, FX fees on supplier payments, and any Swiss VAT a supplier adds to the invoice. The last two are unverified for AliExpress and CJ [R].

| Store | Product | Price | Base | +2 ship | +20% cost | Both | Max product + ship for a 35% floor (assumed) |
|---|---|---|---|---|---|---|---|
| Crafts | Punch needle starter kit | 27.90 | 48% | 41% | 43% | 36% | **14.59** (11.00) |
| Crafts | Embroidery beginner kit | 19.90 | 46% | **36%** | 42% | **32%** | **10.27** (8.00) |
| Crafts | Embroidery 3-design set | 39.90 | 41% | 36% | 35% | **30%** | **21.09** (18.50) |
| Crafts | Coaster kit | 19.90 | 49% | 39% | 45% | 35% | 10.27 (7.50) |
| Map | Peak 30x40 | 34.90 | 50% | 44% | 45% | 39% | **20.13** (15.00) |
| Map | Peak 50x70 | 54.90 | 55% | 51% | 50% | 46% | 31.95 (21.00) |
| Map | Lake 30x40 | 34.90 | 50% | 44% | 45% | 39% | 20.13 (15.00) |
| Map | Hiking region 40x50 | 44.90 | 53% | 48% | 48% | 44% | 26.04 (18.00) |
| Map | Framed 30x40 | 89.00 | 50% | 47% | 43% | 41% | 52.10 (39.00) |
| Reading | Cozy reading set | 44.90 | 49% | 45% | 43% | 39% | 23.79 (17.50) |
| Reading | Book sleeve | 22.90 | 46% | 38% | 41% | **32%** | **12.58** (10.00) |
| Reading | Leather journal | 34.90 | 55% | 49% | 50% | 45% | 19.43 (12.50) |
| Reading | Thumb holder, alone | 9.90 | **31%** | **11%** | **27%** | **7%** | 5.15 (5.50) |
| Reading | Thumb holder, add-on | 9.90 | 67% | n/a | n/a | 58% (+20%, CHF 1.00 ship) | n/a |
| Reading | Sleeve + holder, one parcel | 32.80 | 52% | | | | |
| Reading | Sleeve + holder, two parcels | 32.80 | 43% | | | | |

The price and assumed costs come from the market agent; the margins are my own computation.

**Below or at the 35% floor under stress:** embroidery beginner kit, 3-design set, coaster kit (exactly 35%), book sleeve, and the standalone thumb holder. The +CHF 2 shipping case alone takes the embroidery kit to 36%.

**The rule I recommend** [R]: the right-hand column becomes a **hard listing gate**. A SKU is listed only when its verified CJ or Gelato product plus shipping cost to a Swiss address is at or below that number.

### 4.2 Allowance and repricing scenarios

| Scenario | Price | Base | +2 ship | +20% cost | Both |
|---|---|---|---|---|---|
| Punch needle kit, 12% allowance | 27.90 | 44% | 37% | 39% | 32% |
| Embroidery kit, 12% allowance | 19.90 | 42% | 32% | 38% | 28% |
| 3-design set, 12% allowance | 39.90 | 37% | 32% | 31% | 26% |
| Cozy reading set, 12% allowance | 44.90 | 45% | 41% | 39% | 35% |
| **3-design set repriced to 44.90** (8%) | 44.90 | 47% | 42% | 41% | 36% |
| 3-design set at 44.90, shipping 6.00 | 44.90 | 45% | 40% | 39% | 34% |
| **Bundle: punch needle kit + coaster kit** (8%) | 39.90 | 49% | 44% | 44% | 39% |
| Same bundle, shipping 6.00 | 39.90 | 46% | 41% | 41% | 36% |
| Coaster kit alone at a market price | 14.90 | 35% | 22% | 30% | 17% |

TWINT (1.9% + 0.30) adds about 1 percentage point per order [S, `payments.md` P]. That helps but changes no verdict.

### 4.3 Map-art costs: the proxy problem and Swiss VAT on Gelato's invoice

- **The cost is a proxy.** All poster costs are a **Printful** proxy (30x40 from USD 8.25) [P]. No Gelato price could be read [P]. A third-party Gelato pricing article also gives no base prices and advises reading them in the dashboard [S].
- **Gelato does not say what it makes in Switzerland.** Its own page lists Switzerland as one of 32 hub countries but says nothing about which products are made there. "Over 85% of orders" being produced in the delivery country is a **global** figure, and routing considers "stock availability and production capacity" [S, Gelato support, dated 30 Oct 2025].
- **VAT on the supplier invoice is not in the model.** The market model deducts no VAT. But a POD order produced and delivered inside Switzerland is a domestic supply to the operator. A Swiss-VAT-registered supplier will add 8.1%, which the non-registered operator cannot reclaim [R].
  - Printful already collects 8.1% Swiss VAT on Swiss orders [P, supplier research].
  - Whether Gelato does is **unverified**. Assume yes until the account shows otherwise.

| Gelato case (3% allowance) | Price | Base | +2 ship | +20% cost | Both |
|---|---|---|---|---|---|
| 30x40, proxy 8.00 + 7.00, + 8.1% VAT | 34.90 | 46% | 40% | 41% | 36% |
| 30x40, product 12.00 + ship 9.00, + VAT | 34.90 | **28%** | 22% | 20% | 14% |
| 30x40 at the market agent's kill line, 15.00 + 7.00, + VAT | 34.90 | **25%** | 19% | 15% | 10% |
| 30x40 repriced to 39.90, 12.00 + 9.00, + VAT | 39.90 | 36% | 31% | 29% | 24% |
| 50x70, proxy 14.00 + 7.00, + VAT | 54.90 | 52% | 48% | 46% | 43% |
| 50x70, product 20.00 + ship 9.00, + VAT | 54.90 | 36% | 32% | 28% | 25% |

**Conclusions [R]:**
- The market agent's kill line ("a 30x40 costs more than about CHF 15 before shipping") is too lax: at that cost the poster makes 25%. The correct gate is "product plus shipping, including VAT, CHF 20.13 or less".
- The 30x40 at CHF 34.90 is fragile. The **50x70 is the robust lead SKU**.
- If Gelato's Swiss prices sit well above the proxy, price the 30x40 at CHF 39.90, which the Etsy anchors of CHF 32-42 allow [P], or sell only 40x50 and 50x70.

## 5. Map-art legality and data

### 5.1 May we sell prints derived from swisstopo open data?

**Yes, with the source reference on the print. High confidence for swissALTI3D, medium-high for swissBATHY3D.**

- **The terms allow commercial use.** swisstopo's "Terms of use for free geodata and geoservices (OGD)" (version 1.3.2021, published 26 Aug 2022) say the data "may be used, distributed and made accessible … may be enriched and processed and also used commercially" [S].
- **The source reference must be on the print.**
  - The wording: "In the case of digital or analogue representations and publications, as well as in the case of dissemination, one of the following source references must be attached in any case."
  - Accepted forms include "©swisstopo" and "Federal Office of Topography swisstopo", plus DE/FR/IT/RM versions.
  - swissALTIRegio and swissEO need different wording [S].
  - **A poster is an analogue representation, so "© swisstopo" goes on the print itself**, not only on the product page [R on [S]].
- **Wider terms.** Section 4 of the OGD terms also applies the general FSDI terms of use and operating regulations [S]. **I did not review those.** The OGD page itself contains no endorsement clause. Still, never say "official swisstopo map" or use the swisstopo logo; that would mislead [R; UWG Art. 3 para. 1 lit. b, P].
- **swissALTI3D** is published in the federal STAC catalogue (licensor swisstopo) and covers "the surface of Switzerland and the Principality of Liechtenstein" [S]. swisstopo's free-geodata page states the terms "allow free use for all purposes and oblige the user to indicate the source" [S].
- **swissBATHY3D:**
  - The full per-lake datasets are downloadable from the federal open-data service (data.geo.admin.ch) [S]. Together with the general statement above, that places them under the OGD terms [R].
  - Its product page does not repeat the terms. Its **sample data** carries a different rule: "kostenlos und ausschliesslich für Testzwecke … Eine Verwendung in Produkten ist nicht gestattet" (free and for test purposes only; use in products is not permitted) [S].
  - Required practice: build products only from the production tiles on data.geo.admin.ch, never from the sample. Record the download date.
  - Owner option: a one-line confirmation email to swisstopo (geodata@swisstopo.ch) would make this certain (task T5).

**Data coverage limits the market agent missed [S]:**
- **swissBATHY3D covers 22 lakes, some only partly:**
  - Lake Zurich: "main lake between Zurich and Rapperswil only, depths of about 5 m or more; no Obersee data".
  - Lago Maggiore: Swiss part only.
  - Lake Geneva: the French part only below about 5 m.
  - Lungern, Sils, Silvaplana and Walensee: deeper parts only.
  - **Lake Lugano is not covered.**

  The market agent's example list ("Lake Zurich, Lucerne, Geneva...") therefore needs care. Lucerne, Zug, Thun, Brienz, Biel, Neuchâtel, Constance (3 m grid), Hallwil, Sempach, Ägeri, Sarnen, Morat and the Swiss part of Geneva are full-lake products. Lake Zurich would print with a blank Obersee unless the design handles it.
- **swissALTI3D stops at the border.** Border peaks lack data on the foreign side: Matterhorn (IT), Monte Rosa/Dufourspitze (IT), Piz Bernina (IT), Dents du Midi area (FR) [S for coverage; R for the consequence]. A Matterhorn contour poster needs the Italian face. Either fill it with Copernicus GLO-30 (section 5.2; visibly coarser, so the seam must be designed in) or choose interior peaks first (Eiger, Pilatus, Säntis, Rigi, Titlis, Niesen) [R].

### 5.2 Copernicus DEM as a fallback

**Allowed, including commercially, with three duties. Use the GLO-30 "F" (public) instance, not "R".**

- **Which licence.** The licence for COP-DEM-GLO-30-F ("Licence for the use of the Copernicus WorldDEM-30") applies [S, licence PDF, issue 21/02/2025].
  - Art. 4 grants "reproduction; distribution; communication to the General Public; adaptation, modification and combination with other data", worldwide and without time limit. Art. 5 makes it free of charge.
  - There is **no purpose restriction**. The "non-commercial activities" restriction in the same PDF (clause 3.4.3) belongs to the separate restricted CCM licence used for COP-DEM-GLO-30-R and EEA-10-R [S].
- **Duty 1, attribution.** When the data are modified: "produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved" [S, Art. 6(b)].
- **Duty 2, liability sentence.** Add "The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30" (or a translation) to the licence or legal notice covering the distribution, for example the store terms or the product page [S, Art. 6(c)].
- **Duty 3, no endorsement.** Do not suggest endorsement by the Copernicus bodies [S, Art. 6(d)], and do not use the WorldDEM or Copernicus marks beyond what the licence allows [S, Art. 9].
- **Practical limit [R].** A 30 m grid gives about 170 x 230 cells for a 5 x 7 km peak area. That is too coarse for a single-peak poster on its own, but fine for large-area designs (the Alps, a whole canton) and for filling a border gap.

### 5.3 Are mountain or lake names in product titles a trademark risk?

**Yes for some names, Matterhorn above all. Low for descriptive use done carefully, but this is reasoning, not settled law.**

- **Matterhorn is a registered and enforced mark.**
  - Zermatt Tourismus registered "nebst dem Logo auch die Wortmarke 'Matterhorn'" (the word mark "Matterhorn" alongside the logo). It ended a two-year case at the Kantonsgericht Wallis with a settlement in which the other side deleted its marks and undertook not to register or use "Zermatt, Matterhorn, Cervin und Cervino" as mark components.
  - The article concludes that the word "darf … nicht für die Kennzeichnung von anderen Produkten verwendet werden" (may not be used to label other products) [S, hogapage, 23 Jan 2019].
  - In 2011 swissinfo reported that about 95% of requests for promotional use were refused [S].
- **What the statute protects.** MSchG Art. 13 para. 1 gives the owner the exclusive right to use the mark "zur Kennzeichnung der Waren oder Dienstleistungen, für die sie beansprucht wird" (to label the goods or services for which it is claimed) [S, WIPO Lex copy of MSchG, version 1 Jan 2017; check against fedlex].
  - Naming the mountain a poster depicts is, in my reading, a description of the motif, not a label for the goods [R].
  - But I found no statutory descriptive-use defence or Swiss decision confirming that. The classes the Matterhorn mark covers are also unknown.
- **Rules to adopt [R]:**
  1. No peak or lake name in a store name, brand, logo, product-line name, domain or handle.
  2. Titles put the generic noun first and the motif second, with a factual qualifier. Example: "Höhenlinien-Poster: Matterhorn, 4478 m". Not "Matterhorn Poster" as a product name.
  3. No imitation of destination logos or of the Matterhorn tourism silhouette styling.
  4. Before listing, check each name in Swissreg for classes 16 (paper and printed matter, posters), 20 and 27 (frames, wall decoration). This is task T4, an extension of the existing `trademark-check` task.
  5. Expect hits on names shared with companies, such as mountain railways and Pilatus (Pilatus Aircraft). This is an unverified expectation; check it [R].
  6. Lead the launch with peaks that have no known conflict.
- **Origin claims.** A geographic name that the relevant public does not read as an origin indication is not an indication of source (MSchG Art. 47 para. 2, paraphrased in the WIPO copy) [S]. A peak name describing the depicted motif is therefore not an origin claim [R]. The no-Swiss-cross rule stays.

### 5.4 Does "printed in Switzerland" become a permissible factual claim if Gelato confirms CH production?

**Legally yes, if every unit sold under the claim is printed in Switzerland. Practically not at launch.**

- **The statute.** MSchG Art. 47 para. 3ter: "Angaben zu Forschung oder Design oder anderen spezifischen Tätigkeiten, die mit dem Produkt im Zusammenhang stehen, dürfen nur verwendet werden, wenn diese Tätigkeit vollumfänglich am angegebenen Ort stattfindet" (statements about research, design or other specific activities connected with the product may only be used if that activity takes place entirely at the stated place) [S].
  - Printing is such a specific activity [R]. So "Gedruckt in der Schweiz" (printed in Switzerland) is lawful when the printing takes place entirely in CH.
- **What it does not allow.** It does not allow "Swiss made", "Schweizer Produkt" or the Swiss cross. Those make the product's origin Swiss and require Art. 48c: at least 60% of manufacturing costs in CH, plus the activity that gives the product its essential characteristics and an essential manufacturing step [S]. Imported paper and frames make that doubtful [R].
- **Why not at launch [R]:**
  - Gelato routes per order, considering "stock availability and production capacity" [S], and documents no way to pin production to one country.
  - One order produced in DE under a "printed in Switzerland" label is a false statement (UWG Art. 3 para. 1 lit. b) [P].
- **Recommendation.** Keep the coordinator's no-claim rule. Revisit only if Gelato confirms in writing, or its API reports per order, that a SKU is produced exclusively in CH. Then use text only, on the product page only, never in the brand name and never with a cross.
- **The conflict the market agent missed.** Launch gate 2.3.2 requires `ships_from` to name the real dispatch country [P]. "No location claim" cannot mean "no location". The product and shipping pages must truthfully cover Gelato's possible production countries, for example "Druck und Versand durch unseren Druckpartner in der Schweiz oder in Deutschland" (printed and shipped by our print partner in Switzerland or Germany), with the countries confirmed in the Gelato account. Orders produced in the EU and priced above CHF 62 (the framed poster) also need the import notice [P].

## 6. Operational risk

| Risk | Market agent | My assessment |
|---|---|---|
| **Kit quality variance** | Sample first; 8% allowance [P] | **Agree on samples**, and add three quality gates [R]: (1) the punch-needle sample must hold the fabric drum-tight (a gripper frame or a no-slip hoop). Loose cheap hoops are the classic beginner failure in punch needle, which would undercut the "your first finished piece" promise. (2) Floss and yarn quantities must match the pattern. (3) The printed pattern must be aligned and must wash out where needed. Each failure on the sample is a NO-GO for that SKU, not a higher allowance. |
| **"First finished piece in one evening"** | Store angle [P] | This is a factual promise. If a sample takes 6+ hours it is misleading (UWG Art. 3 para. 1 lit. b) [P]. Time a sample before using it [R]. |
| **DE/FR/IT safety insert** | "Our own insert carries them" [P] | **Missed logistics.** A China-shipped dropship parcel contains only what the supplier packs. An insert needs a supplier custom-insert or packaging service (CJ offers such services, but cost, minimum quantities and stock-holding are **unverified**) [R]. Without it the kits fail launch gate 3.3 (PrSV Art. 8) [P]. Make this a hard gate for crafts. |
| **Delivery 2-3+ weeks vs Swiss expectations** | Show measured ranges; refund proactively [P] | **Agree.** Add a Mother's Day 2027 (Sun 9 May) order cut-off of about mid-April for China items [E, from 10-18 business days]. Before Valentine's Day, avoid promising gift delivery. |
| **Chinese New Year 2027** | Not mentioned | Chinese New Year falls on 6 Feb 2027 (calendar fact, not fetched; verify). Supplier and logistics slowdowns around it usually last 2-4 weeks [E]. A crafts launch in February would start with the longest delays and the most "where is my order" tickets. **Launch China-shipped stores from about March 2027** [R]. |
| **Seasonality vs a Q1-Q2 2027 launch** | January "new hobby" window and Valentine's Day for crafts [P] | **Disagree for crafts.** Samples ordered now arrive around mid-January (2-3 weeks plus holidays [E]), then come photos, video and owner tasks, then Chinese New Year. The January window is realistically missed [R]. All three niches probably peak in Q4 gifting (market agent: "not verified"). So Q1-Q2 is a **learning season**: decision thresholds must not treat low spring sales as low demand [R]. Map art can launch in January: Gelato needs no China transit, it fits Mother's Day, and it fits the hiking season from May [R]. |
| **Defect handling** | Photo-based claim, refund or reship [P] | Agree with the photo process. Prefer a refund or partial refund over reshipping from China, because a replacement means 4-6 weeks of total waiting and a dispute risk [R, `payments.md` section 6]. |
| **Samples under CHF 0** | Open owner question [P] | This is real cash [E]: about CHF 50-75 for 4-5 craft kits, about CHF 20-40 for the reading bundle components, and about CHF 15-30 for one Gelato test print. Only map art can start without samples. Even there, one test print is strongly advised, because fine contour lines and dark backgrounds can band [R]. |

## 7. Portfolio logic

- **Three stores or two?** Two at launch, and a different two from the market agent's fallback in emphasis.
  - The market agent's fallback (crafts and map art, with reading as a collection inside crafts) is the right structure. I would make it the **default**, not the fallback, and **swap the launch order**.
  - The posting load is 5-7 posts per week per account [P], all done by a human. Expected CH orders per store are small in months 1-3 [E, section 3]. A third account adds about 30% more human posting time for the least defensible store [R].
- **Why map art first [R]:**
  - It needs no samples, which matters under CHF 0 [P].
  - It has no China transit, no dispute exposure from delivery time and no insert logistics.
  - Its content selects Swiss viewers by itself (section 3).
  - It can have Pinterest as a co-primary channel with equal Swiss reach [S].
  - It can go live in January while the crafts samples are still in transit.
  - Its weakness, thin demand evidence [P], is exactly what a cheap test resolves. I am ranking on cost-to-test, not on proven demand.
- **Merging reading into crafts.** The "screen-free evening" audiences overlap: women 20-45 and readers 16-39, on a 67%-female TikTok [P].
  - The playbook warns that mixed-topic accounts dilute TikTok's classification [P]. Keep the reading collection small: one bundle, featured in about 1 post in 5 [R].
- **Is a better niche being overlooked in `niches.json`?**
  - No candidate or watch niche beats the selected ones on the evidence in the file.
  - The dog niche remains correctly rejected under the private-label test, which I would apply even more strictly than the market agent did.
  - **The structural lesson is that local POD beats China dropshipping for a CH-only, CHF-0 operation** [R]. Two POD lines already sit in the file:
    - `swiss-dialect-gifts-pod` (candidate, folded into map art) [P];
    - `german-reading-journal-pod` (candidate, cost unknown) [P].

    The own-design reading journal is the only non-commodity in the reading niche. If Gelato makes notebooks in CH at a workable cost, a reading store built on it plus one China bundle would pass the private-label test that the current reading line-up fails [R]. Request R7 asks the supplier agent to check this.

## 8. Per-product calls

### 8.1 Store 1 (launch rank 2): `adult-slow-craft-kits`

| Product | Market agent | Call | Reason and condition |
|---|---|---|---|
| Punch needle starter kit | selected | **KEEP, gated** | Verified product + shipping must be CHF 14.59 or less. The sample must pass the tight-fabric and one-evening checks. A DE/FR/IT insert must be confirmed. |
| Embroidery beginner kit (1 design) | selected | **KEEP, gated** | Product + shipping CHF 10.27 or less. It is the most stress-sensitive SKU (32% under both stresses) and 1.2x the Swiss branded kits. If the gate fails, drop it and lead with the set. |
| Embroidery starter set (3 designs) | selected | **KEEP, reprice to CHF 44.90** | It has the store's lowest base margin (41%) and 30% under stress. At 44.90: 47% base, 36% under both stresses, still under CHF 62. It must arrive as one parcel. |
| Punch needle coaster kit | selected (promoted) | **SWAP into a "punch needle kit + coaster kit" bundle at CHF 39.90** | As a standalone it costs more than a complete Folia set (CHF 16.50) and the listing is rated 4.3. At 14.90 it makes 35% base and 17% under stress. The bundle makes 49% base and 39% under stress, and needs one parcel. |
| Geometric needlepoint kit | shortlisted | **Agree: shortlisted** | No supplier; highest IP risk [P]. |
| Magnetic needle minder | candidate | **Agree: candidate** | Red list #4 [P]. |
| Stitch markers + floss box | candidate | **Agree: free-gift filler only** | 3% standalone margin [P]. |

### 8.2 Store 2 (launch rank 1): `swiss-map-art-pod`

| Product | Market agent | Call | Reason and condition |
|---|---|---|---|
| Peak contour poster 50x70 | selected | **KEEP, lead SKU** | The most robust: 43% with VAT under both stresses. Gate: product + shipping (incl. VAT) CHF 31.95 or less. |
| Peak contour poster 30x40 | selected | **KEEP, gated** | Gate CHF 20.13 incl. VAT. If above, price at 39.90 or drop the size. Start with interior peaks. Matterhorn only after the Swissreg check and with Italian-side data. |
| Lake depth print 30x40 | selected | **KEEP, restricted list** | Only lakes with full swissBATHY3D coverage (section 5.1). Lake Zurich only with a design that handles the blank Obersee. No Lake Lugano. Same cost gate as the 30x40. |
| Hiking-region map 40x50 | selected (promoted) | **SWAP**: a relief-art region print (shaded relief, no trails or route data), or drop at launch | swisstopo's mySwissMap (CHF 22.80, custom section, GPX, title) is the official, cheaper answer to "our region, our hike" [S]. Compete as decor, not as a map. |
| Framed contour poster 30x40 | shortlisted | **Agree: shortlisted** | Above CHF 62; CH framing unverified; glazing breakage [P]. |
| Personalised hike route poster | candidate (phase 2) | **Downgrade: phase 2 only as clearly art-styled** | Directly faces mySwissMap at 2.6x the price [S]. Customer route data is personal data [P]. |
| Dialect print / cards | candidate | **Agree: candidate add-ons** | Cheap to test once the store exists. |

### 8.3 Store 3: `reading-and-journaling-accessories` (NO-GO standalone; collection inside store 1)

| Product | Market agent | Call | Reason and condition |
|---|---|---|---|
| Cozy reading set bundle | selected | **KEEP as the only reading SKU**, inside the crafts store | 49% base (39% under both stresses; 35% at a 12% allowance under both). Gate: a sample order proves one parcel from one supplier, with flexible-sheet magnets only. |
| Padded quilted book sleeve | selected | **DROP as a standalone product**; bundle component only | It costs more than Orell Füssli's own sleeves (Fr. 19.90) [P], makes 32% under both stresses, and inner sizing is the main return driver [P]. |
| Thumb page holder | selected (add-on) | **Bundle component and cart add-on only; cannot be bought alone; not a hero video** | 31% alone (7% under stress). The add-on maths needs one parcel (section 2.3). |
| Leather travel journal | selected (promoted) | **HOLD: back to shortlisted** | No CH anchor; fails saturation test 2 (4,000+ sold); Cr(VI) open; naming risk [P]. |
| Annotation kit | shortlisted | **Agree: shortlisted** | 30% margin [P]. |
| German reading journal (own design, POD) | candidate | **PROMOTE to "evaluate first"** | The only non-commodity. Check Gelato's CH notebook range and cost (R7). |
| Magnetic bookmarks, washi | candidate | **Agree: bundle fillers only** | Standalone margins of 19-20% [P]. |

## 9. Risks the market agent missed (consolidated)

1. **Reach leaks out of Switzerland.**
   - CH is about 6% of the German-language adult TikTok audience [E].
   - TikTok gives country "lower weight" [S].
   - The DE/AT trigger in section 11 of the market report will fire by default for crafts and reading. Measure CH clicks instead.
2. **swisstopo's mySwissMap** (CHF 22.80, custom, GPX) undercuts the hiking-region map and the personalised route poster [S].
3. **Matterhorn is a registered, enforced word mark** of Zermatt Tourismus [S].
4. **Data coverage.**
   - swissALTI3D covers CH and FL only, so border peaks lack data on the foreign side [S].
   - swissBATHY3D lacks Lake Lugano, covers Lake Zurich only partly and Lago Maggiore only on the Swiss side [S].
   - swissBATHY3D sample data must not be used in products [S].
5. **The attribution belongs on the printed poster** (an analogue representation), not only on the website [S]. A Copernicus fill also needs its notice and liability sentence [S].
6. **The Gelato kill line is too lax.** At CHF 15 plus shipping and VAT the margin is 25%. The model also omits Swiss VAT on Gelato's invoice (unverified for Gelato; Printful charges it [P]).
7. **Ships-from versus "no location claim".** The dispatch country must still be disclosed truthfully, covering Gelato's routing [P].
8. **Insert logistics** for DE/FR/IT warnings on China-shipped kits: a supplier service is needed, with unverified cost [R]. This is a hard gate (PrSV Art. 8) [P].
9. **Chinese New Year** on 6 Feb 2027 overlaps a Q1 China launch [calendar; length E].
10. **The saturation test was applied inconsistently** (journal 4,000+, embroidery listing 2,000+, holder 9,000+) [P].
11. **The "German guide" differentiator is weaker than claimed.** Swiss-shelf kits are DACH products, and a Swiss specialist with German tutorials exists (unverified) [S, R].
12. **Hero-videoing a CHF 1.30 commodity** sends buyers to Temu or AliExpress [R].
13. **FX fees and possible supplier-side Swiss VAT on AliExpress or CJ purchases** are not modelled. The +20% stress covers them; both are unverified [R].
14. **Pinterest's Swiss reach equals TikTok's** (2.72m vs 2.70m) [S]. For map art it is a co-primary channel, not an afterthought.
15. **The "one evening" promise** must be proven on a sample (UWG Art. 3 para. 1 lit. b) [P, R].
16. **Inconsistent records.** `niches.json` calls map art "Selected (third priority)", while the report ranks it second [P].

## 10. Where I agree (briefly)

- **The margin model's structure.** No VAT deducted, Stripe CH fees, a dispute share and a per-product allowance. The arithmetic reproduces exactly.
- **Rejecting the dog, Pilates, cleaning, hiking, padel, packing and charms niches.** The evidence holds, and I would apply the private-label test at least as strictly.
- **Red-list handling** (adults only, no glue, flexible magnets, no therapy claims) and the IP rules for patterns and prints.
- **CH-only and German-first as the legal starting scope** (legal research C), with French-speaking Switzerland as the cheapest next step for map art.
- **No origin claims for China goods**, and the CHF 62 order design with an import notice above it.
- **The market agent's honesty about unknowns.** CJ CH shipping, Gelato prices and Google Trends are all correctly flagged as unverified. My gates in section 4.1 turn those unknowns into explicit listing conditions.

## 11. Requests (summarised in the final report)

Changes to files I do not own:

- **R1** (market agent / `data/products.json`):
  - Set `leather-travel-journal` to `shortlisted`.
  - Set `punch-needle-coaster-kit` to `candidate` and add a bundle product `punch-needle-starter-plus-coaster-bundle` at CHF 39.90.
  - Reprice `embroidery-starter-set-3-designs` to CHF 44.90.
  - Mark `padded-book-sleeve` and `thumb-page-holder` as bundle or add-on only (status `candidate`, or keep and add a note).
  - Replace `hiking-region-map-poster` with a relief-art region print, or set it to `candidate`.
  - Add the per-SKU floor limits from section 4.1 to `est_unit_cost.basis` or `risks`.
  - Add the swissBATHY3D lake list and the border-peak data note to the lake and peak products.
  - Add the Matterhorn trademark risk to `peak-contour-poster-*`.
  - Raise the allowance to 12% for kits and bundles during the first 3 months.
- **R2** (market agent / `data/niches.json` and `niche-report.md`):
  - Fix the map-art priority inconsistency.
  - Set `reading-and-journaling-accessories` to a collection inside crafts.
  - Replace the Gelato kill line with "product + shipping incl. VAT above CHF 20.13 (30x40 at 34.90)".
  - Replace the "70% DE/AT views" trigger with CH click-through and add-to-cart triggers.
- **R3** (platform agent): cart and Worker rule so that items flagged `addon_only` cannot be checked out without a main item.
- **R4** (map-art agent, `products/map-art/`):
  - Print "© swisstopo" on every poster, plus the Copernicus notice when GLO-30 data is used.
  - Use only production tiles from data.geo.admin.ch, recording the download date.
  - Handle border peaks and partial lakes.
  - Use generic-noun-first titles.
- **R5** (map-art brand/store agent and legal agent):
  - `ships_from` wording that covers Gelato's production countries.
  - The Copernicus liability sentence in the terms or legal notice.
  - No "printed in Switzerland" until exclusive CH production is confirmed.
- **R6** (coordinator, human with a browser): check Lidl/Aldi Suisse, Flying Tiger, Pipoo, Migros, Coop and Galaxus own-brand craft kits, and Craftinglove's prices, before any crafts samples are bought.
- **R7** (supplier verification agent):
  - Gelato CH: which poster sizes and notebook or journal SKUs are produced in Switzerland, whether production can be pinned, base prices, CH shipping, and whether Gelato's invoice carries 8.1% Swiss VAT.
  - CJ: CH shipping per SKU, consolidation of multi-SKU orders into one parcel, and the custom-insert service (cost, minimum quantity, whether stock-holding is required).
- **R8** (legal agent):
  - The FSDI general terms of use referenced by the swisstopo OGD terms (section 4).
  - Whether digital-only (QR or email) DE/FR/IT warnings could satisfy PrSV Art. 8 for needles.
  - The current fedlex text of MSchG Art. 13 and 47 (I used a WIPO copy dated 1 Jan 2017).

## 12. Sources (all accessed 2026-12-08)

**Geodata and licences**
- swisstopo, Terms of use for free geodata and geoservices (OGD): https://www.swisstopo.admin.ch/ogd-conditions
- swisstopo, free geodata overview: https://www.swisstopo.admin.ch/en/free-geodata-ogd
- swissBATHY3D product pages: https://www.swisstopo.admin.ch/en/height-model-swissbathy3d ; https://www.swisstopo.admin.ch/de/hoehenmodell-swissbathy3d
- swissBATHY3D in the federal STAC catalogue (collection and items): https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissbathy3d ; https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissbathy3d/items?limit=3
- swissALTI3D in the federal STAC catalogue (coverage "Switzerland and the Principality of Liechtenstein"): https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissalti3d
- Copernicus DEM collection page: https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM
- Copernicus DEM licences (PDF, issue 21/02/2025; GLO-30-F licence Art. 3-9; restricted CCM licence clause 3.4.3): https://dataspace.copernicus.eu/sites/default/files/media/files/2025-06/copernicus_contributing_mission_data_access_v2_cop_dem_licenses.pdf

**Competitors**
- swisstopo mySwissMap: https://www.swisstopo.admin.ch/en/myswissmap-tailor-made-paper-map
- swisstopo 2026 price list (mySwissMap CHF 22.80; "1:25000 Gipfel" sheets): https://www.swisstopo.admin.ch/dam/it/sd-web/CP2jLgYxIZmm/Verkaufspreise%20DF%202026.pdf
- Marmota Maps Matterhorn poster (search result, not fetched): https://www.astroshop.eu/earth-moon/marmota-maps-poster-matterhorn/p,61055
- Craftinglove punch-needle set (search result; page returned HTTP 429): https://www.tuftinglove.com/products/punch-needle-set-herzen-zame-collection-craftinglove-deutsch

**Trademark and origin law**
- MSchG (SR 232.11), WIPO Lex copy as of 1 Jan 2017: Art. 13, 47 (incl. para. 3ter), 48, 48c: https://www.wipo.int/wipolex/en/text/476094
- Matterhorn word mark and court settlement (hogapage, 23 Jan 2019): https://www.hogapage.de/nachrichten/politik/recht/matterhorn-verteidigt-seine-marke/
- Zermatt protects the Matterhorn brand (swissinfo, 1 Sep 2011): https://www.swissinfo.ch/eng/zermatt-protects-priceless-matterhorn-brand/31030350

**Audience and platforms**
- DataReportal, Digital 2027 Switzerland (TikTok 2.70m, 67.2% female; Pinterest 2.72m; Instagram 3.60m): https://datareportal.com/reports/digital-2027-switzerland
- TikTok, how recommendations work (country setting "lower weight"): https://newsroom.tiktok.com/how-tiktok-recommends-videos-for-you?lang=en

**Suppliers**
- Gelato, where it prints locally (dated 30 Oct 2025): https://support.gelato.com/en/articles/8996076-where-do-you-print-locally
- Gelato pricing article (no base prices; "pull the live per-item base cost … inside the Gelato dashboard"): https://ecommerce-platforms.com/articles/gelato-print-on-demand-pricing

**Project files:** `research/market/niche-report.md`, `data/niches.json`, `data/products.json`, `research/legal/store-compliance-ch-eu.md`, `research/legal/payments.md`, `research/legal/launch-gate.md`, `research/suppliers/platforms.md`, `research/marketing/tiktok-organic-playbook.md`, `research/marketing/content-experiment-framework.md`.
