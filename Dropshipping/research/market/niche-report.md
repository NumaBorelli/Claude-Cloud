# Niche and product research: Switzerland, organic TikTok, CHF 0

Research date: 2026-12-08. All sources were accessed on that date unless stated otherwise. Machine-readable data: `data/niches.json` (15 niches) and `data/products.json` (45 products). Every number here is either sourced or labelled **estimate**.

This version follows the legal research:
- Margin model and VAT treatment: `research/legal/store-compliance-ch-eu.md` A6 and A9, and `research/legal/payments.md`.
- Red list: A10.
- Origin claims: A8.
- Market scope: C.

## 1. Recommendation in one page

**Run three stores, in this order. Each rests on a different piece of evidence and a different supply model.**

| Priority | Store (niche id) | Why it is a real opportunity | Supply | Selected starting products |
|---|---|---|---|---|
| 1 | Beginner craft kits for adults (`adult-slow-craft-kits`) | The best fit for organic TikTok. Process videos are native to the platform; the audience skews female (TikTok CH is 67% female); the goods are light, unbreakable and need no sizing. The trend is strong (Etsy beginner needlepoint +175%; German weekly handicraft participation rose from 3% to 10%). Craft kits are absent from the dropshipping "trending" lists. | China (CJ preferred) | Punch needle starter kit, embroidery beginner kit, 3-design embroidery set, punch needle coaster kit. Shortlisted: geometric needlepoint kit. |
| 2 | Mountain and lake map art, print on demand (`swiss-map-art-pod`) | Produced at Gelato's Swiss hub, so most orders carry no import VAT, no clearance fee and no 2-3 week transit. This is an internal cost advantage, **not a sales claim**. Designs are original, generated from free swisstopo data, so there is no image-rights problem. Marketing can start with **no samples**: designs and contour-drawing animations render from data. | Gelato | Peak contour posters 30x40 and 50x70, lake depth print, hiking-region map. Shortlisted: framed version. |
| 3 | BookTok reading and journaling accessories (`reading-and-journaling-accessories`) | The strongest DACH-specific demand evidence: BookTok sold 28m books in Germany in 2025, and its bestseller list covers Switzerland. Weakness: Swiss bookstores sell the same accessories at CHF 16.90-22.90, so bundles must lead. | China (CJ preferred) | Cozy reading set bundle, padded book sleeve, thumb page holder (add-on), leather travel journal. Shortlisted: annotation kit. |

**Runner-up:** dog enrichment (`dog-enrichment-and-walks`). It has the best organic content of all niches, but zooplus.ch private label sells the same items at CHF 2.50-12. Not selected.

**If posting capacity allows only two TikTok accounts,** run stores 1 and 2. They use different supply chains, and the POD store needs no samples. Reading/journaling then starts as a collection inside the craft store; the "screen-free evening" theme connects them.

**Market scope:** Switzerland only, German first, as the legal research also recommends. French-speaking Switzerland comes next. DE/AT come later, once the paid EU representatives and IOSS are in place (section 4).

**Biggest unknowns:**
- The real CH shipping cost per parcel from CJ. Every shipping figure here is an estimate.
- Gelato's Swiss prices, product range and which SKUs it produces in Switzerland.
- Google Trends and TikTok Creative Center data, which the fetcher could not read.

## 2. Method

1. **Broad discovery.** Discovery started from trend sources, not "top dropshipping products" lists:
   - Pinterest Predicts 2026; Etsy SS26 and FW26 trend reports; Exploding Topics (updated 16 and 23 Nov 2026).
   - TikTok newsroom (BookTok, TikTok Next 2026); DataReportal Digital 2027 (CH, DE, AT).
   - NielsenIQ/Handelsverband Swiss online-retail figures; Galaxus 2025 bestseller news.
   - German and Swiss news on hobbies, pets, sport and gardening; BASPO "Sport Schweiz 2026".
   - CJdropshipping's "100+ trending products 2026" served only as a **saturation signal**: what it pushes to thousands of dropshippers, we avoid.
2. **Long list of 15 niches.** Each was scored 1-5 on the seven ARCHITECTURE.md criteria: 5 = best; competition 5 = low competition; risk 5 = low risk, scored against the legal red list. The margin score follows the estimated gross margin:

   | Margin | Score |
   |---|---|
   | 60% or more | 5 |
   | 50-59% | 4 |
   | 40-49% | 3 |
   | 25-39% | 2 |
   | under 25% | 1 |

   In `products.json` the margin score is derived from `est_gross_margin_pct` wherever a cost exists.
3. **Product research.** I researched the 4 strongest physical niches plus POD:
   - Four sub-agents worked in parallel on crafts, reading/journaling, dog and Pilates; I researched POD myself.
   - **Swiss and German competitor prices** came from Galaxus, Digitec, Brack, Manor, Orell Fuessli, Ex Libris, Decathlon, zooplus, Fressnapf and Amazon.de.
   - **Indicative supplier prices** came from public AliExpress search pages.
   - I re-checked two figures myself: the AliExpress thumb page holder (CHF 1.30, 9,000+ sold) and the zooplus.ch kooa lick mat (CHF 3.50).
4. **Exclusions:** the brief's exclusions plus the legal red list (section 6).

**Margin model (all CHF; follows the legal research)**

`margin = (price - product - shipping - Stripe - disputes - allowance) / price`

| Term | Value | Basis |
|---|---|---|
| price | Final consumer price, delivery included (no separate shipping charge) | Design choice |
| VAT | **None deducted** | Below CHF 100,000 turnover the operator is not VAT-registered (MWSTG Art. 10 para. 2 lit. a). A non-registered seller must not show VAT at all (MWSTG Art. 27), so prices carry no "inkl. MWST". Dropship sales shipped from abroad are not Swiss domestic supplies in any case (BAZG Publ. 52.25, legal research A9). |
| Stripe | 2.9% x price + CHF 0.30 per order (Swiss card) | `research/legal/payments.md`, Stripe CH pricing. TWINT is cheaper (1.9% + 0.30); foreign cards cost more (3.25% + 0.30). |
| disputes | CHF 0.20 per order (**estimate**: 1% of orders x CHF 20 dispute fee) | Stripe dispute fee per `payments.md` |
| allowance | 5% of price for China-shipped single items; **8%** for multi-component kits and bundles (missing or defective parts); 3% for made-to-order POD (**estimates**) | Covers refunds, lost parcels and photo-based defect replacements under the 2-year warranty (OR Art. 210; no return to China, legal research A6) |
| add-ons | Pay only the 2.9%, no fixed fee or dispute share, and ship in the main parcel (CHF 0.50) | The standalone margin is shown too |

- **Worked example: punch needle kit at CHF 27.90.**
  - Costs: product 6.50; shipping 4.50; Stripe 1.11; disputes 0.20; allowance (8%) 2.23.
  - Margin: (27.90 - 6.50 - 4.50 - 1.11 - 0.20 - 2.23) / 27.90 = 13.36 / 27.90 = **48%**.
- **China-to-CH shipping is an estimate.** No CH shipping quote could be retrieved.
  - CHF 3.50 up to about 150 g; 4.50 up to about 300 g; 6.00 up to about 600 g.
  - CHF 0.50 extra for an add-on in the same consolidated parcel.
  - Domestic POD shipping: CHF 7.00 for a poster tube, 9.00 framed, 2.50-3.00 flat.
- **Sensitivity to shipping.** CHF 2 more shipping per parcel takes the punch needle kit to 41%, the embroidery kit to 36% and the book sleeve to 38%. Bundles hold up better.
- **Sensitivity to VAT registration.** Registration only applies above CHF 100,000. If it happens, domestic POD sales would carry 8.1% VAT and the poster margins would fall from 50% to about 46% (30x40) and from 55% to about 51% (50x70). China-shipped sales stay outside Swiss domestic VAT; the mail-order-rule question is in section 12.
- **Promotional prices.** AliExpress prices of CHF 0.95 are new-buyer promotions. I used regular-looking listings or a buffer above them.

**What could not be done, and why**

| Source | Status |
|---|---|
| TikTok Creative Center (hashtags, top products) | JavaScript-only page; the fetcher received an empty shell. **Human check needed.** |
| Google Trends CH/DE | JavaScript-only, and the session's permission policy denied scripted API access. **Human check needed.** |
| Amazon.de Movers & Shakers / Best Sellers | HTTP 503 to the fetcher. Individual Amazon.de prices came from search summaries. |
| Galaxus/Digitec bestseller lists | Direct fetch timed out. Product prices came from search summaries; I used the 2025 bestseller news. |
| Reddit | Not reached. The session's shared web-search budget (200 calls) ran out near the end of the research. |
| CJdropshipping catalogue and calculator | Bot check (redirect). Only its public blog list was read. |
| Gelato pricing and product pages | HTTP 403. Printful list prices are used as a labelled proxy. |

## 3. Swiss specifics that shape every pick

- **Orders must stay at or under CHF 62, delivery included.** Import tax up to CHF 5 is not collected. At 8.1% that equals an assessment base of CHF 62, which includes all transport costs to the Swiss destination (BAZG, https://www.bazg.admin.ch/de/postversand-interneteinkauf-kurierverkehr-einfuhr-firmen).
  - In a dropship chain, import VAT is levied on what the customer paid the seller (BAZG Publ. 52.25, per legal research A9).
  - Swiss Post's clearance fee for non-EU origin is CHF 16.00 + 3% (CHF 13.00 for EU origin), capped at CHF 70. Its German page adds: "Wenn die Abgaben unter 5.– Franken liegen, werden Ihnen keine Kosten verrechnet." (https://www.post.ch/de/empfangen/importverzollung, quoted in legal research A9.)
  - **Consequence:** every China-shipped product and bundle is priced at CHF 44.90 or less, delivery included. Multi-item carts can still pass CHF 62, so the checkout needs the import-charge notice from legal research A9 (request in the report). The POD store is not bound by the line when Gelato produces in Switzerland.
- **EU-warehouse stock does not avoid Swiss import formalities.** A parcel from CJ's Frankfurt warehouse is still an import (EU-origin fee once tax is due). It only shortens transit, and stocking it needs inventory money, which conflicts with CHF 0.
- **No statutory right of withdrawal for online purchases in Switzerland** (legal research A7). This keeps the allowance low for CH-only sales. The 2-year warranty cannot be shortened (OR Art. 210 para. 4); defects are handled by photo, so defect-prone kits carry the higher 8% allowance.
- **The TikTok audience is female-skewed and small.** Users aged 18+: Switzerland 2.70m (36.5% of adults, 67.2% female); Germany 24.6m (66.1% female); Austria 2.62m (67.1% female) (DataReportal Digital 2027). German is the main language of 61% of Swiss residents, French 23%, Italian 8% (BFS 2024, https://statistik.admin.ch/de/redirect/bfs/de/home/statistiken/bevoelkerung/sprachen-religionen/sprachen.html).
- **No TikTok Shop in Switzerland.** It has been live in DE, FR and IT since March 2025 and in AT since 15 June 2026 (PCtipp, 6 Nov 2026, https://www.pctipp.ch/themen/pressemeldungen/tiktok-shop-schweiz-rundherum-laeuft-er-nur-hier-nicht). Swiss viewers must follow a link to our own store, and they see fewer in-app competitors.
- **Asian marketplaces set the price anchors for generic gadgets.** About 20m small parcels a year come from Asia (NielsenIQ/Handelsverband/Post, https://nielseniq.com/global/de/news-center/2026/schweizer-online-konsum-wachst-im-jahr-2025-erneut-um-6-prozent-das-wachstum-der-einkaufe-im-ausland-flacht-ab/).
- **Swiss retail private labels are the real competitors.** Decathlon (sport) and zooplus (pets) sell the same generic items at CHF 3-22 with fast delivery. This single factor rejected or downgraded three niches.
- **No Swiss origin claims.** No "Swiss made", "printed in Switzerland", Swiss flags or crosses, and no Swiss-sounding brand for foreign goods (MSchG Art. 47 para. 3 lit. c; UWG Art. 3; legal research A8; coordinator rule). Product pages must state the real dispatch country and a measured delivery range.

## 4. Should DE/AT, the wider EU or English-speaking markets be added?

All scores in the JSON are for CH. EU potential is noted as "later".

| Option | For | Against | Verdict |
|---|---|---|---|
| **CH only (German)** | Simplest legal setup; no statutory withdrawal right; no in-app TikTok Shop competition; Swiss price level | Small audience. German videos also reach DE/AT users. TikTok names country setting as one ranking signal among many, without stating its weight (https://newsroom.tiktok.com/how-tiktok-recommends-videos-for-you?lang=en) | **Launch here** |
| **French-speaking CH** | 23% of residents; same law, currency and shipping; map art is nearly language-free | A second content language. Romandie uses Temu/Shein more (Horizont 2024 study, via search summary, https://www.horizont.net/schweiz/nachrichten/beispiel-schweiz-wie-chinesische-anbieter-den-online-handel-praegen-225901). Safety warnings must be in DE/FR/IT anyway (PrSV Art. 8) | **First expansion**, cheaper than the EU |
| **DE/AT** | About 10x the German-speaking TikTok audience | Paid EU representatives (GPSR responsible person; GDPR Art. 27 representative); an IOSS intermediary (Switzerland is not on the exemption list, legal research A9); 14-day withdrawal right with a withdrawal button; EUR 3 duty per tariff line (1 July 2026 to 1 July 2028, https://taxation-customs.ec.europa.eu/news/guidance-and-legal-text-temporary-flat-fee-low-value-imports-which-will-apply-until-1-july-2028-2026-06-08_en) plus a EUR 2 handling fee per line from 1 November 2026 (https://www.post.ch/en/pages/eu-customs-reform-2026); TikTok Shop sellers in-app | **Later**, once Swiss conversion is proven and the paid EU set-up is affordable |
| **Wider EU / English-speaking** | Large markets | No specific advantage; head-on competition with established dropshippers; more tax registrations | **Not recommended** before DE/AT. Possible exception later: map art in English for expats and travellers |

## 5. Long list (15 niches)

Scores: D demand, C competition (5 = low), M margin, O organic marketing, S shipping feasibility, R risk (5 = low), L longevity. The maximum total is 35. Full evidence with URLs is in `data/niches.json`.

| # | Niche | D | C | M | O | S | R | L | Total | Key evidence | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Beginner craft kits (punch needle, embroidery, needlepoint) | 4 | 3 | 3 | 5 | 5 | 3 | 4 | **27** | Etsy beginner needlepoint +175%; DE weekly handicraft 3% to 10% (2015 to 2026), yarn EUR 400m (+7%); CH branded kits CHF 15.70-27.95; AliExpress kits CHF 4-13 with low sold counts | **selected** |
| 2 | BookTok reading and journaling accessories | 4 | 2 | 3 | 4 | 5 | 4 | 4 | **26** | BookTok 28m books in DE in 2025, CH bestseller list; Orell Fuessli sleeves Fr. 19.90, page holder Fr. 16.90 | **selected** |
| 3 | Swiss mountain and lake map art (POD) | 3 | 3 | 4 | 3 | 5 | 4 | 4 | **26** | swisstopo data free for commercial use; Gelato CH hub; Etsy wall art +110%; Etsy topo prints CHF 32-42 | **selected** |
| 4 | Journaling and letter-writing stationery | 3 | 2 | 3 | 4 | 5 | 4 | 3 | 24 | Etsy traveler journal searches x2; Pinterest "Pen Pals" | candidate (product line inside #2) |
| 5 | Dog enrichment and walk accessories | 4 | 1 | 3 | 5 | 3 | 3 | 4 | 23 | 515k dogs in CH; zooplus.ch private label lick mat CHF 3.50, snuffle mat CHF 7.90 | candidate (runner-up) |
| 6 | Swiss German dialect cards and prints (POD) | 2 | 3 | 3 | 3 | 5 | 4 | 3 | 23 | Dialect postcards already on Digitec; Ex Libris saying cards CHF 3.90 | candidate (add-on line in #3) |
| 7 | Hiking day accessories | 4 | 1 | 2 | 3 | 4 | 4 | 4 | 22 | 57% of residents hike; Decathlon sit pad CHF 7.40 | rejected |
| 8 | Non-electric cleaning gadgets | 3 | 1 | 2 | 5 | 4 | 4 | 3 | 22 | Temu-scale price anchors (thin, structural evidence) | rejected |
| 9 | Padel accessories | 4 | 1 | 2 | 3 | 5 | 3 | 3 | 21 | 19.4m players worldwide; Decathlon overgrips CHF 4.50-5.90 | rejected |
| 10 | Travel packing organizers | 3 | 1 | 2 | 3 | 4 | 4 | 4 | 21 | Thule cube sets about CHF 27-30 on Galaxus | rejected |
| 11 | Renter-friendly home organization | 4 | 1 | 2 | 4 | 3 | 3 | 3 | 20 | Magnetic shelf +983% (US data); IKEA, tesa, Temu | rejected |
| 12 | Bag and phone charms | 3 | 2 | 3 | 4 | 5 | 2 | 1 | 20 | Bag charms 146.4K searches/month but "reached their peak"; Labubu down since July 2025 | rejected |
| 13 | Indoor plant care accessories | 2 | 2 | 3 | 3 | 3 | 4 | 3 | 20 | No current DACH demand data found (thin) | watch |
| 14 | Home Pilates accessories | 4 | 1 | 1 | 4 | 3 | 3 | 3 | 19 | DACH Reformer bookings +240% (2024); Decathlon ring CHF 21.90, ball 6.90, band 5.90 | rejected |
| 15 | Balcony gardening and seed starting | 3 | 2 | 2 | 3 | 3 | 4 | 2 | 19 | Urban gardening a top trend (Valindex); LANDI pots CHF 1.50; AliExpress soil blockers CHF 17-35 with 3-57 sold | candidate (seasonal collection at most) |

**Saturation was checked, not assumed, with three tests:**
1. **The CJ "trending 2026" list.** It pushes pets, padel, yoga/home fitness, storage organizers and custom art prints. It does not list craft kits, book accessories, journaling or seed starting (https://www.cjdropshipping.com/blogs/selling-strategies/trending-products-to-sell-online).
2. **AliExpress sold counts.**
   - Saturated: craft accessories, page holders, bookmarks, treat pouches and travel bowls sell 2,000-20,000+ per listing.
   - Fragmented: craft kits and padded sleeves sell 1-137 per listing.
3. **Cheap Swiss own-brand equivalents.** Decathlon, zooplus, IKEA and LANDI sell them. This was the decisive test.

## 6. Exclusions and the legal red list

**Trend items seen in the sources, mapped to the red list in legal research A10** (do not list without certification and expert review):

| Red list # | Category | Trend items seen and dropped |
|---|---|---|
| 1-3 | Mains electrical, lithium batteries, radio | 20K power bank, mini air purifier, hair dryer, portable monitor, monitor light (Exploding Topics); rechargeable book light |
| 4 | Toys and anything attractive to children (incl. magnets) | Nostalgia toys (Pinterest "Throwback Kid"); amigurumi animal kits; magnetic needle minders moved to candidate; magnetic bookmarks only as flexible sheet magnets |
| 5 | Cosmetics | PDRN serum, nano-hydroxyapatite toothpaste, eye and microneedle patches, peptide lip balm (Exploding Topics) |
| 6 | Food, supplements | Creatine and saffron gummies, GLP-1 supplements |
| 7 | Food contact | Mini rice cooker, coffee gadgets. Dog bowls, lick mats and water bottles are flagged (unclear whether pet items are covered). |
| 8 | Chemical products (glues, scented liquids) | Scent beads, perfume layering (Pinterest "Scent Stacking"); craft kits with glue; scented highlighters |
| 11 | Medical or therapeutic claims | Posture or "lymphatic" products; Pilates "for back pain"; craft kits as "anxiety relief" |
| 13 | Brand look-alikes | Labubu charms, LickiMat/KONG shapes, "Woobles" look, fandom book sleeves, the "Traveler's Notebook" name |
| (brief) | Oversized/heavy, sizing apparel, jewelry metals | Floor beds, acoustic panels, yoga mats, book stands, ankle weights; ballet flats, grip socks; agate rings, metal charms |

**Rules that apply to the selected products:**
- **Safety warnings** (needles, magnets) must be in German, French and Italian unless symbols suffice (PrSV Art. 8). Our own insert carries them, because China kits usually ship English-only leaflets.
- **No children's positioning** for kits.
- **No glue** or other chemical mixtures in kits.
- **Wellness wording only.** "Feierabend-Hobby" is fine; health effects are not.

## 7. Shortlist rationale

The real choice was between six niches: crafts, reading, map art, journaling, dog and Pilates.

- **Pilates fell out on margin.** Decathlon CH sells the core items as own brand: ring CHF 21.90, mini ball 6.90, band 5.90, grip socks 8.40, weights 12.90. Health claims would also be tempting (red list #11). Only core sliders (CH CHF 15.50-22) and a Pilates bar kit (CHF 24.50-29.95) lack a Decathlon anchor. They stay as candidate products, but two items do not make a store.
- **Dog fell out on competition.** zooplus.ch private label sells lick mats at CHF 3.50 and snuffle mats at CHF 7.90 (both checked), travel bowls at 2.90-4.50 and slow feeders at 5.50-8.90, with free delivery from CHF 49. A three-item bundle at CHF 39.90 would cost 2.4x its private-label equivalent (CHF 16.90). Several items also touch the food-contact question.
- **Journaling** became a product line inside the reading store. Single fillers (washi, bookmarks) are too cheap to ship alone (standalone margins of about 19-20%), but they lift bundles.
- **Crafts, reading and map art** remain. Their risk profiles differ on purpose:
  - Crafts carries IP, quality and red-list labelling risk, managed with samples and our own insert.
  - Reading carries price-anchor risk, managed with bundles.
  - Map art carries demand risk, managed with cheap tests that need no samples.

## 8. Product tables

Notes for all tables:
- Prices are final consumer prices in CHF, delivery included, with no VAT shown (section 2).
- Costs and shipping are estimates unless the source is a listing. Full evidence, URLs, supplier offers and per-product risks are in `data/products.json`.
- "3-second visual" is my judgement of whether the value is obvious in a video's first 3 seconds.

### 8.1 Store 1: beginner craft kits

| Product | Status | Price | Product | Ship (est.) | Margin | CH competitor prices | DE/EU prices | Supplier (indicative public listing) | 3-second visual |
|---|---|---|---|---|---|---|---|---|---|
| Punch needle starter kit | selected | 27.90 | 6.50 | 4.50 | 48% | Galaxus Folia 16.50; Figured'Art 19.70; Manor DMC Panda 27.95 | none collected | AliExpress CHF 5.49-12.69 (24-36 sold) | Yes: punching rhythm, then the flip to the loops |
| Embroidery beginner kit (1 design) | selected | 19.90 | 4.50 | 3.50 | 46% | Brack DMC Mindful Making 16.45; Galaxus Creativ Company 15.70; Manor RICO 15.95-24.95 | Amazon.de JSRQT EUR 7.99; Homwiz 4 kits EUR 17.99 | AliExpress CHF 3.86 (2,000+ sold, 5.0) to 19.89 | Yes: hoop reveal, back-side flip |
| Embroidery starter set (3 designs) | selected | 39.90 | 13.50 | 5.00 | 41% | Manor marketplace 3-hoop kit 62.00 (ceiling) | Homwiz 4 kits EUR 17.99 | 3 x single kit | Yes, as a series |
| Punch needle coaster kit | selected (promoted) | 19.90 | 4.00 | 3.50 | 49% | none collected | none collected | AliExpress CHF 2.33-2.40 (up to 162 sold) | Yes |
| Geometric needlepoint kit | shortlisted | 39.90 | 12.00 (unverified) | 4.50 | 46% | **none found** at Manor/Galaxus (possible gap) | Amazon.de Luca-S EUR 44.75; Etsy about USD 25-43 | supplier not found | Yes: canvas fills with colour |
| Magnetic needle minder (add-on) | candidate (red list #4) | 12.90 | 5.00 | 0.50 | 49% add-on / 22% alone | none collected | none collected | AliExpress promo CHF 0.95, regular about CHF 4-6 | Weak alone |
| Stitch markers + floss box | candidate (filler) | 9.90 | 4.85 | 1.00 | 33% add-on / 3% alone | Galaxus Knitpro 5.80; Brack Prym 6.30 | n/a | AliExpress 1.64 (4,000+) and 3.21 (10,000+) | No |
| Crochet starter tool kit | rejected | 24.90 | 14.00 | 5.00 | 11% | Manor 14.95-24.95 | n/a | AliExpress 13.64-18.99 | Margin too low |
| Amigurumi animal kit | rejected | | | | | | | 4,000+ sold | Toy-like (#4); cloned brand look (#13) |
| Wooden yarn bowl | rejected | | | | | | | CHF 6.16-14.57 | Heavy, cracks |
| Embroidery hoops (alone) | rejected | | | | | Brack 3.95; Manor 11.95 | | | Commodity |

**Store risks:**
- **Design IP.** Use generic florals, geometrics or public-domain motifs (for example William Morris), and ideally an own pattern line.
- **Kit quality.** Order samples first. The 8% allowance assumes some missing-part replacements.
- **Adults only.** Warnings must be in DE/FR/IT on our own insert. No glue in kits.
- **Dye compliance.** Ask for REACH/azo or OEKO-TEX statements for yarn and floss.
- **Price ceiling.** Swiss branded kits at CHF 15.70-27.95 cap the price. The German video guide is the differentiator: Amazon.de reviews complain about English-only instructions.

### 8.2 Store 2: mountain and lake map art (POD)

| Product | Status | Price | Cost (proxy) | Ship (est., domestic) | Margin | Competitor prices | Supplier | 3-second visual |
|---|---|---|---|---|---|---|---|---|
| Peak contour poster 30x40 (Matterhorn, Eiger, Pilatus, Säntis...) | selected | 34.90 | 8.00 | 7.00 | 50% | Etsy CH: topo giclée 32.61, elevation map 41.92; Zazzle Matterhorn 35.15; IKEA BILD 4.95-14.95 (low anchor) | Gelato CH hub (price to verify) | Yes: contour lines draw the mountain (rendered from data) |
| Peak contour poster 50x70 | selected | 54.90 | 14.00 | 7.00 | 55% | Etsy topo prints CHF 31-42 at smaller sizes | Gelato | Same |
| Lake depth print 30x40 (Lake Zurich, Lucerne, Geneva...) | selected | 34.90 | 8.00 | 7.00 | 50% | No competitor search possible (budget); absence not proven | Gelato | Yes: the lake "fills" to depth |
| Hiking-region map 40x50 | selected (promoted; launches second) | 44.90 | 11.00 | 7.00 | 53% | Etsy CH maps CHF 31-42 | Gelato | Medium |
| Framed contour poster 30x40 | shortlisted | 89.00 | 30.00 | 9.00 | 50% | Etsy framed 3D Eiger map 150.70 | Gelato (CH framing unverified) | Medium. **Above CHF 62**: import notice needed unless produced in CH |
| Dialect typography print A4 | candidate | 19.90 | 5.00 | 3.00 | 51% | Dialect cards on Digitec (Fotoeigenart) | Gelato | Low |
| Dialect greeting cards 4-pack | candidate | 16.90 | 6.00 | 2.50 | 41% | Ex Libris saying card CHF 3.90 each | Gelato | Low |
| Personalised hike route poster | candidate (phase 2) | 59.00 | 11.00 | 7.00 | 63% | none collected | Gelato | High, but needs a per-order pipeline |

**Cost proxy.** Gelato's pages returned 403, so these costs use Printful list prices: a 30x40 cm matte poster from USD 8.25 (a snippet showed EUR 8.41 incl. VAT, shipping from EUR 4.99) and a framed poster with mat from USD 22.95. **Read Gelato's CH prices, range and production location per SKU in the account before listing.**

**Store risks:**
- **Competition.** Topo prints are common on Etsy. The edge is Swiss motifs, data-driven variety, German (later French) copy and short delivery.
- **No origin claims.** No "printed in Switzerland" or "Swiss made" claims, and no Swiss cross or cantonal arms. The Swiss coat of arms is reserved for authorities (https://www.kmu.admin.ch/de/swissness-geschuetzte-symbole-und-labels, via search summary). Store and brand names should avoid "Swiss"/"Schweiz". Gelato chooses the production location per order (over 85% in-country, not all), so a location claim could also become untrue.
- **Data terms.** Confirm the terms of each swisstopo dataset, especially lake-floor data. The attribution "© swisstopo" is mandatory (https://www.swisstopo.admin.ch/ogd-conditions).
- **Conversion.** Wall art converts more slowly than gadgets; Pinterest is likely the stronger free channel.

### 8.3 Store 3: BookTok reading and journaling accessories

| Product | Status | Price | Product | Ship (est.) | Margin | CH competitor prices | DE/EU prices | Supplier (indicative public listing) | 3-second visual |
|---|---|---|---|---|---|---|---|---|---|
| Cozy reading set (sleeve, page holder, mini annotation set, 2 flexible magnetic bookmarks) | selected | 44.90 | 12.50 | 5.00 | 49% | The same items at Orell Fuessli/Ex Libris cost about CHF 49.60 (derived) | n/a | Components below | Yes: unboxing, "pack my book bag" |
| Padded quilted book sleeve | selected | 22.90 | 6.50 | 3.50 | 46% | Orell Fuessli "Herzensgrüße" Fr. 19.90, "Buchfilz" 19.90, Bookchair leather 49.90 | Thalia.de padded sleeve (price not captured) | AliExpress CHF 0.95-6.35, max about 137 sold (low saturation) | Yes: slide-in, pattern reveal |
| Wooden thumb page holder (add-on) | selected | 9.90 | 2.00 | 0.50 | 67% add-on / 31% alone | Orell Fuessli handmade Fr. 16.90 | Amazon.de about EUR 4.99-8.95 | AliExpress CHF 1.30, 9,000+ sold, 4.9 (re-checked) | Yes: one-hand reading |
| Leather travel journal | selected (promoted; CH price check first) | 34.90 | 8.00 | 4.50 | 55% | **not collected** (gap) | not collected | AliExpress cowhide CHF 6.24 (4,000+ sold, 4.9) | Yes: journal set-up |
| Annotation kit | shortlisted (bundle part) | 16.90 | 6.00 | 3.50 | 30% | Ex Libris Korsch sticky notes 11.80; Orell Fuessli sets Fr. 8.90 | Amazon.de Forhome 700 notes + 6 highlighters EUR 4.99; Hoiny EUR 7.99 | AliExpress CHF 0.95-3.56 (2,000-3,000+ sold) | Yes: "annotate with me" |
| German reading journal (own design, POD) | candidate | 24.90 | unknown | unknown | n/a | Orell Fuessli Book Journal Fr. 16.90; Ex Libris Wort Welten 23.20; Panini 35.90 | n/a | POD, to verify | Monthly fill-in content |
| Magnetic bookmarks (filler) | candidate | 6.90 | 1.00 | 0.30 | 73% add-on / 20% alone | Ex Libris 4-pack CHF 3.90 | n/a | AliExpress up to 20,000+ sold | Low |
| Washi tape set (filler) | candidate | 9.90 | 3.20 | 0.50 | 55% add-on / 19% alone | not collected | not collected | AliExpress 32 rolls CHF 3.21 | Low |
| Book stand | rejected | | | | | Bookchair at Galaxus | | | Heavy and bulky |
| Letter-writing set | rejected | | | | | | | | Weak demand, IP designs |
| Rechargeable book light | rejected | | | | | | | | Li-ion (red list #2) |

**Store risks:**
- **Price anchors.** Bookstores sell the same accessories at CHF 16.90-22.90.
- **Sleeve sizing.** The sleeve's inner size must be stated for German paperback formats; this is the main return driver.
- **One parcel per bundle.** Bundles need consolidated parcels (CJ).
- **Cart value.** Bundle plus add-ons can exceed CHF 62, so the checkout needs the import notice.
- **Red list.** Flexible-sheet magnets only; no scented pens; no book, author or franchise prints.
- **Trademark.** Do not use the "Traveler's Notebook" name (reportedly a trademark; unverified).
- **Leather.** Ask for a chromium VI test report.

### 8.4 Runner-up (not selected): dog enrichment

| Product | Status | Price | Cost | Ship (est.) | Margin | Decisive comparison |
|---|---|---|---|---|---|---|
| Snuffle mat | candidate | 29.90 | 6.00 | 6.00 | 50% | Fressnapf 16.95, Galaxus 17.90-31.50, Brack 38.90; but zooplus.ch TIAKI 7.90 |
| Enrichment set (snuffle mat, lick mat, slow feeder) | candidate | 39.90 | 11.50 | 7.00 | 41% | zooplus private-label equivalent CHF 16.90; food-contact question |
| Hike set (bottle, bowl, pouch, dispenser) | candidate | 34.90 | 8.00 | 5.50 | 49% | zooplus equivalents about CHF 21.80; bottle is red list #7 |
| Lick mat / travel bowl / treat pouch | rejected | 7.90 / 6.90 / 8.90 | | | 10% / 12% / 23% at Swiss market prices | zooplus.ch CHF 3.50-5.90 |

## 9. Store briefs (positioning hints)

None of the three brands should use "Swiss", "Schweiz", Swiss crosses or origin claims. Each product page states the real dispatch country and a measured delivery range (legal research A8).

### Store 1: beginner craft kits (priority 1)
- **Audience:** women 20-45 in German-speaking Switzerland who want a calm, screen-free evening hobby or a gift; beginners.
- **Angle:** "Your first finished piece in one evening, explained in German." Every kit comes with our own German video and PDF guide, plus a safety insert in DE/FR/IT. The store sells confidence, not thread. No health or therapy claims.
- **Language:** Swiss Standard German ("ss", not "ß", per the marketing playbook); French later.
- **Price positioning:** upper-mid. Single kits CHF 19.90-27.90; the 3-design set CHF 39.90. All China-shipped, so orders stay at or under CHF 62.
- **Starting products:** punch needle starter kit, embroidery beginner kit, 3-design embroidery set, punch needle coaster kit. Add geometric needlepoint once a non-copied design and a supplier exist.
- **Season:** the January "new hobby" period and long evenings until March fit a Q1 launch. Valentine's Day (Sun 14 Feb 2027) and Swiss Mother's Day (Sun 9 May 2027, the 2nd Sunday of May) suit gift sets. A summer dip for indoor hobbies is likely but **unverified**.

### Store 2: mountain and lake map art, POD (priority 2)
- **Audience:** residents 25-55 furnishing a flat or looking for a meaningful gift ("my mountain", "my lake", "our hike"); hikers.
- **Angle:** "Your mountain, drawn from official elevation data." The credit "© swisstopo" is honest and doubles as a quality signal. Delivery promises use measured Gelato times only, with no production-location claim.
- **Language:** German first. The designs are nearly language-free, so French (Lac Léman, Romandie peaks) is the cheapest expansion in the portfolio.
- **Price positioning:** premium-accessible. CHF 34.90 (30x40), 44.90-54.90 (larger). The CHF 89 framed version only if Gelato frames in CH; otherwise it needs the import notice.
- **Starting products:** peak contour posters 30x40 and 50x70 (5-10 peaks), lake depth print, then the hiking-region map.
- **Season:** Mother's Day (9 May 2027) and the spring/summer hiking season fit. The strongest wall-art gift season is probably Q4 (not verified with data).

### Store 3: BookTok reading and journaling (priority 3, or a collection inside store 1 at first)
- **Audience:** readers 16-39 who follow BookTok, and people buying gifts for them.
- **Angle:** "cozy reading" sets, everything for the book bag in one box, sized for German paperbacks.
- **Language:** German with the usual BookTok English loanwords.
- **Price positioning:** the CHF 44.90 bundle is the main product; singles CHF 9.90-34.90.
- **Starting products:** cozy reading set, padded book sleeve, thumb page holder (add-on), leather travel journal. Later: annotation kit and an own German reading journal (POD).
- **Season:** summer holiday reading (travel-proof sleeves) and Mother's Day fit.

## 10. Risks across the portfolio

1. **CHF 0 versus samples.** Authentic product videos need the physical product, and suppliers grant no image rights. The two physical stores need samples bought by the adult account holder. Only the POD store can start on renders. This needs a decision.
2. **Shipping cost.** All China-to-CH shipping figures are estimates. CHF 2 more per parcel takes single kits to 36-41%.
3. **Delivery time and disputes.** China transit is 2-3 weeks (median about 10 days per the supplier research), against next-day delivery from Galaxus or zooplus. Long delivery is the main driver of disputes (`payments.md`). Show measured delivery ranges, and refund proactively when a parcel exceeds the stated maximum.
4. **Cart value above CHF 62.** Multi-item carts from China can trigger import VAT and a CHF 16 + 3% Post fee at the door. The checkout must warn, or the cart must be capped.
5. **Evidence geography.** Much of the craft evidence comes from the US. DACH evidence covers knitting/yarn and BookTok; Swiss needlepoint demand is unproven.
6. **IP.** Copied designs are common in craft kits and stationery.
7. **Account capacity.** Three TikTok accounts at 5-7 posts per week each (marketing playbook) means 15-21 posts per week of human posting.
8. **TikTok Shop CH.** A launch in Switzerland would bring in-app competition.

## 11. What would change my mind

- **Google Trends CH.** A flat or falling 5-year line for "Punch Needle", "Sticken", "Stickset" or "Gobelin" moves crafts down. Rising "Buchhülle" or "Lesezeichen" moves reading up.
- **Samples and CJ quotes.** If kit quality is poor, or real CJ shipping to CH exceeds about CHF 7 per small parcel, crafts single kits fall to about 35%. I would then sell bundles only.
- **Gelato.** If Gelato does not produce posters in CH, or a 30x40 costs more than about CHF 15 before shipping, the map-art store loses its structural advantage and would face import charges. I would reconsider.
- **Retailer own brands.** If Galaxus or Manor launch own-brand beginner kits at about CHF 10, crafts would follow the dog niche into the private-label trap.
- **The first 6-8 weeks.** If more than about 70% of views come from DE/AT while Swiss orders lag, bring the EU phase forward, with the paid EU set-up. If views are fine but click-through is very low, the product is wrong, not the channel.
- **A differentiated dog product** that zooplus does not stock (own design, local maker, hiking-specific) would reopen the dog niche.

## 12. Open questions

Answered by the legal research and no longer open:
- The Post fee applies only when tax of CHF 5 or more is due.
- Import VAT in a dropship chain is levied on what the customer paid the seller.
- The operator is not VAT-registered below CHF 100k.

Still open:
1. **Legal:** may a POD poster factually say where it was printed, if Gelato confirms CH production per SKU? Until confirmed: no location claim.
2. **Legal:** do the food-contact rules (red list #7) cover pet bowls, lick mats and dog water bottles?
3. **Legal:** must skin-contact leather (journal cover) have a chromium VI test under Swiss rules?
4. **Legal:** does the mail-order rule (MWSTG Art. 7 para. 3 lit. b) reach a dropship intermediary before CHF 100k? This matters for the long-run margin.
5. **Supplier:** CJ's CH shipping cost and time per SKU, and whether CJ consolidates multi-item orders into one parcel.
6. **Supplier:** Gelato CH product range, base prices and production location per SKU (posters, framed, cards, notebooks).
7. **Data:** is swissBATHY3D (lake floor) covered by the free OGD terms, and what attribution does each dataset need?
8. **Owner:** who pays for samples, and how much is acceptable under CHF 0?
9. **Owner:** how many TikTok accounts can the human run?
10. **Human with a browser:** check Google Trends, TikTok Creative Center, Amazon.de Movers & Shakers and the Galaxus bestseller lists.

## 13. Main sources (accessed 2026-12-08)

**Legal research (project):** `research/legal/store-compliance-ch-eu.md` (A6 warranty, A8 disclosure and origin, A9 VAT and import, A10 red list, C market scope); `research/legal/payments.md` (Stripe fees, disputes).

**Swiss import and consumer rules**
- BAZG, small consignments and the CHF 5/62 rule: https://www.bazg.admin.ch/de/postversand-interneteinkauf-kurierverkehr-einfuhr-firmen
- Swiss Post import clearance: https://www.post.ch/de/empfangen/importverzollung ; https://www.post.ch/en/receiving-mail/import-customs-clearance
- Swiss Post, EU customs reform 2026: https://www.post.ch/en/pages/eu-customs-reform-2026
- EU EUR 3 duty guidance: https://taxation-customs.ec.europa.eu/news/guidance-and-legal-text-temporary-flat-fee-low-value-imports-which-will-apply-until-1-july-2028-2026-06-08_en
- No withdrawal right in CH: https://ch.ch/de/sicherheit-und-recht/waren-zuruckgeben-oder-umtauschen ; https://www.kmu.admin.ch/de/widerrufsrecht-in-der-schweiz-und-der-eu

**Audience and market**
- DataReportal Digital 2027: https://datareportal.com/reports/digital-2027-switzerland ; https://datareportal.com/reports/digital-2027-germany ; https://datareportal.com/reports/digital-2027-austria
- BFS main languages 2024: https://statistik.admin.ch/de/redirect/bfs/de/home/statistiken/bevoelkerung/sprachen-religionen/sprachen.html
- TikTok Shop not in CH: https://www.pctipp.ch/themen/pressemeldungen/tiktok-shop-schweiz-rundherum-laeuft-er-nur-hier-nicht
- Swiss online retail 2025: https://nielseniq.com/global/de/news-center/2026/schweizer-online-konsum-wachst-im-jahr-2025-erneut-um-6-prozent-das-wachstum-der-einkaufe-im-ausland-flacht-ab/

**Trends**
- Pinterest Predicts 2026: https://newsroom.pinterest.com/news/pinterest-predicts-nonconformity-self-preservation-and-escapism-drive-21-trends-for-2026/
- Etsy SS26: https://community.etsy.com/forum/etsy-success-300/topic/etsy-insights-explore-the-trends-shaping-spring-and-summer-2026-165859/
- Etsy FW26: https://community.etsy.com/forum/etsy-success-300/topic/etsy-insights-etsy-trend-edit-fallwinter-26-190171/
- Exploding Topics: https://explodingtopics.com/product-topics ; https://explodingtopics.com/blog/trending-products
- German handicraft boom: https://www.infranken.de/ratgeber/verbraucher/stricken-handarbeit-trend-2026-2027-art-6411960
- BookTok Europe 2025: https://newsroom.tiktok.com/booktok-50-millionen?lang=de-DE
- Sport Schweiz 2026: https://www.srf.ch/news/schweiz/studie-sport-schweiz-2026-so-sportlich-ist-die-schweizer-bevoelkerung

**Suppliers and data**
- CJ trending list (saturation signal): https://www.cjdropshipping.com/blogs/selling-strategies/trending-products-to-sell-online
- swisstopo OGD terms: https://www.swisstopo.admin.ch/ogd-conditions
- Gelato production hubs: https://support.gelato.com/en/articles/8996076-where-do-you-print-locally

**Per-product and per-niche URLs:** competitor and supplier URLs per product are in `data/products.json`; evidence per niche is in `data/niches.json`.
