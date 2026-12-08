# Store compliance: Switzerland first, EU optional

> **Research summary, not legal advice. Verify with a professional before launch.**
> Accessed 2026-12-08 unless noted. Swiss law is cited from fedlex.admin.ch (consolidated texts in force on that date); EU law from the Publications Office / EUR-Lex (Official Journal texts).

Scope: a sole proprietor resident in Switzerland (see `legal-operator-memo.md`) selling low-value consumer goods to consumers from static web stores. Goods are shipped directly by suppliers abroad (dropshipping). Part A is the Swiss baseline. Part B lists what changes if a store also targets EU consumers. Part C gives the recommendation.

Contents
- A1 Impressum and the online ordering process
- A2 Prices (PBV)
- A3 Terms and conditions (AGB)
- A4 Privacy notice (revDSG)
- A5 Cookies and analytics: CH vs EU
- A6 Warranty (OR 197 ff.)
- A7 Withdrawal and returns
- A8 Dropshipping-specific disclosures
- A9 VAT and import charges
- A10 Product compliance and the red list
- A11 Other Swiss rules that touch the stores
- B  Selling to EU consumers
- C  Recommendation: CH only first

---

## A1. Impressum and the online ordering process (UWG Art. 3 para. 1 lit. s)

[UWG Art. 3 para. 1 lit. s](https://www.fedlex.admin.ch/eli/cc/1988/223_223_223/de#art_3) makes it unfair to offer goods in electronic commerce without:

1. "klare und vollständige Angaben über seine Identität und seine Kontaktadresse einschliesslich derjenigen der elektronischen Post" (clear and complete information on identity and contact address, including email);
2. pointing out "die einzelnen technischen Schritte, die zu einem Vertragsabschluss führen" (the technical steps leading to the contract);
3. "angemessene technische Mittel …, mit denen Eingabefehler vor Abgabe der Bestellung erkannt und korrigiert werden können" (means to detect and correct input errors before ordering);
4. confirming the customer's order "unverzüglich auf elektronischem Wege" (without delay, electronically).

SECO restates the same four duties for online shops. [seco.admin.ch/de/onlinehandel](https://www.seco.admin.ch/de/onlinehandel)

What this means for a sole proprietor:
- **Identity:** the owner's full legal name (first and last name). A store brand may appear, but the person behind it must be clear, for example "Brand X is operated by [first name last name], sole proprietorship". If the business is registered: the registered business name, the UID, and the VAT number if VAT-registered.
- **Contact address:** a postal address where the owner can actually be reached, plus an email address. The Swiss Fairness Commission's principle on distance selling requires "Name, Firma, Post- und E-Mailadresse" and adds: "Deckadressen und Postfachnummern genügen nicht" (cover addresses and P.O. box numbers are not sufficient). [SLK Grundsatz C.2](https://www.faire-werbung.ch/wp-content/uploads/2025/01/SLK-Grundsaetze_DE-1.1.2025.pdf) The same principle lists the information a distance seller must give: essential characteristics, price, validity of the offer, payment and delivery details (delivery costs, delivery times), return or withdrawal options, and guarantee and customer service. A phone number is not required by Swiss law. It is required for EU consumers (see B4) and by TikTok's ad policy for e-commerce landing pages (see `platform-terms.md`).
- **Ordering steps, error correction and confirmation:** the cart page must show the items, quantities and total before payment and let the customer edit them. After payment an order confirmation must be sent by email without delay. If the payment provider's receipt is used as the confirmation, it must identify the seller and the order.
- **Sanction:** intentional breaches are criminal on complaint ([UWG Art. 23](https://www.fedlex.admin.ch/eli/cc/1988/223_223_223/de#art_23)). A missing or incomplete Impressum was one of the main complaints in the consumer foundation's 2025 action against dropshipping shops ([Beobachter, 24.07.2025](https://www.beobachter.ch/konsum/konsumentenschutz-zeigt-dropshipping-shops-an-845302), secondary source).

## A2. Prices (Preisbekanntgabeverordnung, PBV, SR 942.211)

| Rule | Text | Source |
|---|---|---|
| Final price in CHF | "muss mit dem Angebot stets der tatsächlich zu bezahlende Preis in Schweizerfranken (Detailpreis) bekanntgegeben werden" | [PBV Art. 3 para. 1](https://www.fedlex.admin.ch/eli/cc/1978/2081_2081_2081/de#art_3) |
| VAT and all non-optional charges included | "Überwälzte öffentliche Abgaben … sowie weitere nicht frei wählbare Zuschläge jeglicher Art … müssen im Detailpreis inbegriffen sein." | [PBV Art. 4 para. 1](https://www.fedlex.admin.ch/eli/cc/1978/2081_2081_2081/de#art_4) |
| Shipping can be shown separately | "Versandkosten dürfen separat bekanntgegeben werden." | PBV Art. 4 para. 1 |
| Visible and legible | "leicht sichtbar und gut lesbar … in Zahlen" | [PBV Art. 8](https://www.fedlex.admin.ch/eli/cc/1978/2081_2081_2081/de#art_8) |
| Product and unit specified | The price must say which product and sales unit it refers to. | [PBV Art. 9](https://www.fedlex.admin.ch/eli/cc/1978/2081_2081_2081/de#art_9) |
| Advertising (TikTok, social posts) | If a price is mentioned in advertising, it must be the actual price, and the product must be specified (brand, type, quality, properties). A readable reference to a web page that shows the details is allowed. | [PBV Art. 13](https://www.fedlex.admin.ch/eli/cc/1978/2081_2081_2081/de#art_13), [Art. 14](https://www.fedlex.admin.ch/eli/cc/1978/2081_2081_2081/de#art_14) |
| Unit price | Only for measurable goods (per kg or litre). Goods sold per piece are exempt. | [PBV Art. 5](https://www.fedlex.admin.ch/eli/cc/1978/2081_2081_2081/de#art_5) |
| Sanction | Intentional breach: fine up to CHF 20,000 | [UWG Art. 24](https://www.fedlex.admin.ch/eli/cc/1988/223_223_223/de#art_24) |

The SECO practice guide confirms that the rules apply "in Onlineshops" and that the price shown must be the CHF price including VAT. [SECO, PBV Wegleitung für die Praxis 2025](https://www.ag.ch/media/kanton-aargau/dgs/dokumente/verbraucherschutz/lebensmittelkontrolle/lebensmittelinspektorat/merkblaetter/preisbekanntgabeverordnung-wegleitung-fuer-die-praxis-2025.pdf) (SECO publication, copy hosted by Canton Aargau)

**Reference and strike-through prices ("statt", `compare_at`).** Since 1 January 2025 ([PBV Art. 16](https://www.fedlex.admin.ch/eli/cc/1978/2081_2081_2081/de#art_16)), a comparison price is allowed only if one of these holds:
- **Self-comparison, variant 1:** the seller really charged that price up to immediately before the reduction. It may then be shown for half as long as it was charged, and for at most two months (Art. 16 para. 1 lit. a no. 1, para. 3).
- **Self-comparison, variant 2:** the seller really charged that price for at least 30 consecutive days. It may then be shown without a time limit and for all later reductions (Art. 16 para. 1 lit. a no. 2, para. 3).
- **Introductory price:** the seller will really charge the higher price immediately afterwards, and the announcement must say that it is an introductory price (Art. 16 para. 1 lit. b, para. 2).
- **Competitor comparison:** other sellers in the relevant market really sell the predominant quantity of the same goods at that price, and the announcement must say so (Art. 16 para. 1 lit. c, para. 2). Supplier or "recommended" prices count only if this condition is met (Art. 16 para. 5).
- The seller must be able to substantiate the conditions on request (Art. 16 para. 2).
- Percentages ("-30 %") are treated like comparison prices ([PBV Art. 17](https://www.fedlex.admin.ch/eli/cc/1978/2081_2081_2081/de#art_17)).

**Consequence for the catalog schema:** `compare_at` must stay `null` for a newly launched store. A store that has never sold an item cannot have a self-comparison price, and an AliExpress "original price" is not a valid reference. If `compare_at` is ever set, the catalog needs evidence fields (the date range the old price was charged), and the build should refuse a `compare_at` without them.

**Import charges and the "actual price".** If a customer must pay import VAT and a carrier clearance fee on delivery, those amounts are not part of the price the seller charges, but they change what the customer really pays. Showing a CHF price without warning could be misleading under [UWG Art. 3 para. 1 lit. b](https://www.fedlex.admin.ch/eli/cc/1988/223_223_223/de#art_3). See A9 for the options.

## A3. Terms and conditions (AGB)

**Incorporation.** Terms bind only if the customer accepted them, and they must be available before the order process ("Sie müssen dem Kunden vor dem Bestellvorgang zur Verfügung gestellt werden"). The SECO KMU portal suggests a checkbox ("Ich habe die AGB gelesen und akzeptiert"), recommends keeping the version that applied to each contract, and says clauses that increase the consumer's risk must be clearly highlighted. [kmu.admin.ch, Allgemeine Geschäftsbedingungen](https://www.kmu.admin.ch/de/allgemeine-geschaeftsbedingungen)

**Content control ([UWG Art. 8](https://www.fedlex.admin.ch/eli/cc/1988/223_223_223/de#art_8)).** It is unfair to use terms "die in Treu und Glauben verletzender Weise zum Nachteil der Konsumentinnen und Konsumenten ein erhebliches und ungerechtfertigtes Missverhältnis zwischen den vertraglichen Rechten und den vertraglichen Pflichten vorsehen" (that, contrary to good faith and to the consumer's detriment, create a significant and unjustified imbalance between contractual rights and duties).

Clauses to avoid in these stores (each risks an "imbalance" under Art. 8 and is often found in dropshipping templates):
- Excluding all warranty, or limiting it below what A6 allows.
- Requiring returns to an address abroad at the customer's cost, and with no refund, when the goods are defective.
- "Delivery times are non-binding" combined with no right to cancel after long delays.
- A one-sided right for the seller to change prices or terms after the order.
- Excluding liability for the seller's own gross negligence or intent. (Such waivers are void in advance under OR Art. 100 para. 1; not quoted here.)
- A jurisdiction clause forcing consumers to sue outside their home. Swiss consumers can always sue at their own domicile and cannot waive this in advance ([IPRG Art. 114](https://www.fedlex.admin.ch/eli/cc/1988/1776_1776_1776/de#art_114) for international cases; the Swiss Civil Procedure Code protects domestic consumers in the same way, not quoted here).

**Language.** No Swiss statute fixes the language of AGB. Terms the customer cannot understand risk not being validly accepted, and the SECO portal's advice to highlight risky clauses assumes they can be read. Recommendation: publish legal pages in German for a German-speaking Swiss audience. English can be offered in addition, with a clause saying which version prevails.

## A4. Privacy notice (revDSG, SR 235.1, in force since 1.9.2023)

Information duty ([DSG Art. 19](https://www.fedlex.admin.ch/eli/cc/2022/491/de#art_19)). At collection, the controller must give at least:
- (a) "die Identität und die Kontaktdaten des Verantwortlichen" (identity and contact details of the controller, here the owner);
- (b) "den Bearbeitungszweck" (the purposes);
- (c) the recipients or categories of recipients;
- and, for disclosure abroad (para. 4), "den Staat oder das internationale Organ und gegebenenfalls die Garantien nach Artikel 16 Absatz 2 oder die Anwendung einer Ausnahme nach Artikel 17" (the country, and the safeguard or the exception relied on).

Further points:
- **Rights to mention:** access ([DSG Art. 25](https://www.fedlex.admin.ch/eli/cc/2022/491/de#art_25), free of charge, normally within 30 days), plus correction and deletion. The access right covers the retention period, which is a good reason to state retention periods in the notice.
- **Cross-border transfers:** allowed to countries the Federal Council lists as adequate ([DSG Art. 16 para. 1](https://www.fedlex.admin.ch/eli/cc/2022/491/de#art_16); list in [DSV Annex 1](https://www.fedlex.admin.ch/eli/cc/2022/568/de#annex_1)). The list includes the EU/EEA states and the UK. The **United States** is listed only for organisations certified under the Swiss-US Data Privacy Framework. **China is not listed.** Sending the customer's name, address and phone number to a supplier or carrier in China to deliver the order is covered by the contract exception: the disclosure "steht in unmittelbarem Zusammenhang mit dem Abschluss oder der Abwicklung eines Vertrags … zwischen dem Verantwortlichen und der betroffenen Person" ([DSG Art. 17 para. 1 lit. b no. 1](https://www.fedlex.admin.ch/eli/cc/2022/491/de#art_17)). The privacy notice must name China (or the supplier's country) and this exception (Art. 19 para. 4).
- **Processors** (hosting, form backend, analytics, email) may be used if they process data only as the controller could, and the controller must make sure they keep the data secure ([DSG Art. 9](https://www.fedlex.admin.ch/eli/cc/2022/491/de#art_9)).
- **Record of processing activities:** natural persons and businesses with fewer than 250 employees are exempt, unless they process sensitive data on a large scale or run high-risk profiling ([DSV Art. 24](https://www.fedlex.admin.ch/eli/cc/2022/568/de#art_24)). The stores are exempt.
- **Data breaches** likely to cause a high risk must be reported to the FDPIC "so rasch als möglich" (as soon as possible) ([DSG Art. 24](https://www.fedlex.admin.ch/eli/cc/2022/491/de#art_24)).
- **No Swiss representative is needed**, because the controller is in Switzerland. DSG Art. 14 applies only to controllers abroad.
- **Sanction:** intentionally failing to inform is punishable by a fine up to CHF 250,000 for the **private person** responsible ([DSG Art. 60](https://www.fedlex.admin.ch/eli/cc/2022/491/de#art_60)).

Recipients to list for this architecture (to be confirmed against what is actually configured):

| Recipient | Purpose | Country | Basis for transfer |
|---|---|---|---|
| Website host (GitHub Pages now, Cloudflare later) | serving the site; server logs with IP addresses | USA | DPF certification of the host, or standard contractual clauses; verify in the host's privacy terms |
| Payment provider (see `payments.md`) | payment, fraud prevention, chargebacks | provider-specific (e.g. Ireland/EU, USA) | adequacy (EU), or the provider's safeguards |
| Supplier / dropshipping platform | fulfilment (name, address, phone, order content) | China or another supplier country | DSG Art. 17 para. 1 lit. b no. 1 (contract performance) |
| Carriers (postal operator, courier) | delivery and customs clearance | country of dispatch and CH | contract performance |
| Analytics (cookieless, e.g. GoatCounter per `research/infrastructure/recommended-architecture.md`) | aggregate visit statistics | EU (Finland/Germany per that file) | adequacy |
| Contact-form backend, email provider | answering enquiries | provider-specific | verify |

## A5. Cookies and analytics: Switzerland vs EU

| | Switzerland | EU / EEA |
|---|---|---|
| Rule for storing or reading data on the device | [FMG Art. 45c](https://www.fedlex.admin.ch/eli/cc/1997/2187_2187_2187/de#art_45_c): allowed if users are "über die Bearbeitung und ihren Zweck informiert und darauf hingewiesen werden, dass sie die Bearbeitung ablehnen können" (informed of the processing and its purpose, and told they can refuse it). | [ePrivacy Directive 2002/58/EC Art. 5(3)](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:02002L0058-20091219), as amended in 2009: allowed only if the user "has given his or her consent, having been provided with clear and comprehensive information", except storage or access "strictly necessary" for a service the user explicitly requested. |
| Regulator's reading | The FDPIC: Swiss law relies on transparent information and a right to object (opt-out), "prinzipiell vor der Aktivierung der Cookies" (in principle before the cookies are activated). Prior explicit consent is required only for "unexpected" or "high-risk" processing or sensitive data. The FDPIC contrasts this with EU law, which "eine vorgängige, ausdrückliche Zustimmung … verlangt". [EDÖB Merkblatt Cookies, 31.03.2026](https://www.edoeb.admin.ch/dam/de/sd-web/ByXs53ExpIEy/20260327%20Merkblatt%20Cookies_DE.pdf) | EDPB Guidelines 2/2023 on the technical scope of Art. 5(3), version 2.0, adopted 7 October 2024: JavaScript that instructs the browser to send information falls "eindeutig in den Anwendungsbereich von Artikel 5 Absatz 3" (clearly within the scope of Art. 5(3)) (para. 33). [EDPB Guidelines 2/2023 v2 (DE)](https://www.edpb.europa.eu/system/files/2025-02/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_de.pdf) |
| Cart in `localStorage` (no cookies) | Strictly necessary for the requested service. Mention it in the privacy notice; no banner needed. | Covered by the "strictly necessary" exemption; no consent needed. |
| Cookieless analytics (script, no storage, no IP retention) | **No consent banner needed.** Name the tool, purpose, data and country in the privacy notice and give an opt-out (for example a link that sets a do-not-track flag, or instructions to block the script). | The script itself is an "access" in the EDPB's reading, so **consent is the safe default**. Some national authorities exempt limited audience measurement, which would have to be checked per country. If a store targets the EU: either a consent prompt before loading analytics, or no analytics for EU visitors. |
| Marketing pixels (TikTok/Meta pixel) | Likely "unexpected" profiling, so prior consent is advisable (FDPIC sheet). | Consent required. |

This answers the question in `research/infrastructure/recommended-architecture.md`: **for CH-only stores, cookieless GoatCounter needs no consent banner, but it must be described in the privacy notice with an opt-out.** For EU-targeted stores, treat it as needing consent. No tracking pixels should be added without a consent mechanism.

## A6. Warranty for defects (OR Art. 197 ff.)

| Rule | Text | Can it be limited in B2C? |
|---|---|---|
| Seller is liable for promised qualities and for defects that remove or significantly reduce value or fitness, even if unknown to the seller | [OR Art. 197](https://www.fedlex.admin.ch/eli/cc/27/317_321_377/de#art_197) | Statutorily yes, since the rule is not mandatory, **except** where the seller fraudulently concealed the defect ([OR Art. 199](https://www.fedlex.admin.ch/eli/cc/27/317_321_377/de#art_199)). In consumer AGB a full exclusion is very likely an unfair term under UWG Art. 8 and undermines trust. **Do not exclude.** |
| Remedies: rescission (Wandelung) or price reduction (Minderung); for generic goods also replacement | [OR Art. 205](https://www.fedlex.admin.ch/eli/cc/27/317_321_377/de#art_205), [Art. 206](https://www.fedlex.admin.ch/eli/cc/27/317_321_377/de#art_206) | Common practice is "replacement or refund at our choice". This is acceptable if it does not leave the customer worse off than the law (UWG Art. 8). |
| Damages: direct damage caused by defective goods; further damage unless the seller proves no fault | [OR Art. 208](https://www.fedlex.admin.ch/eli/cc/27/317_321_377/de#art_208) | Liability for gross negligence and intent cannot be excluded (OR Art. 100, not quoted). |
| Buyer must inspect and notify defects promptly | [OR Art. 201](https://www.fedlex.admin.ch/eli/cc/27/317_321_377/de#art_201) | A reasonable notice period (for example "within 30 days of discovery") is customer-friendly and defensible. |
| Limitation period: 2 years from delivery | [OR Art. 210 para. 1](https://www.fedlex.admin.ch/eli/cc/27/317_321_377/de#art_210) | **Cannot be shortened below 2 years (1 year for used goods)** if the goods are for the buyer's personal or family use and the seller acts professionally (OR Art. 210 para. 4). |
| Product liability for personal injury and damage to private property | [PrHG Art. 1, 2, 8](https://www.fedlex.admin.ch/eli/cc/1993/3122_3122_3122/de#art_8) | **Cannot be excluded** ("nichtig"). |

**Recommended warranty text:** 2 years from delivery for defects; remedy by replacement or refund, at the customer's choice where replacement is not possible; the seller bears the return costs for defective goods; no requirement to ship defective goods to China (ask for a photo instead, then refund or reship). This matches what suppliers usually offer: a photo-based claim with no physical return.

## A7. Withdrawal and returns

- **Switzerland: no statutory right of withdrawal for online purchases.** The OR withdrawal right ([OR Art. 40a](https://www.fedlex.admin.ch/eli/cc/27/317_321_377/de#art_40_a), [Art. 40b](https://www.fedlex.admin.ch/eli/cc/27/317_321_377/de#art_40_b)) covers offers made at the workplace or home, on public transport or streets, at promotional trips, or "am Telefon oder über vergleichbare Mittel der gleichzeitigen mündlichen Telekommunikation" (by phone or similar simultaneous voice communication). Website orders are not in the list.
- Any return right a store offers is therefore **voluntary and contractual**, and must be honoured exactly as stated. State it precisely: the period, the condition of the goods, who pays return shipping, the **return address and its country**, the refund method and timing, and any exclusions (hygiene items).
- Do not advertise "free returns" or "30-day money-back guarantee" unless the economics and the supplier's return process really support it ([UWG Art. 3 para. 1 lit. b](https://www.fedlex.admin.ch/eli/cc/1988/223_223_223/de#art_3), misleading statements about one's business conditions).
- EU consumers: 14-day statutory withdrawal; see B4.

## A8. Dropshipping-specific disclosure duties

Dropshipping is legal in Switzerland. What makes a shop unlawful is hiding or misstating facts. The general rule is [UWG Art. 3 para. 1 lit. b](https://www.fedlex.admin.ch/eli/cc/1988/223_223_223/de#art_3): it is unfair to make "unrichtige oder irreführende Angaben" (false or misleading statements) about oneself, one's goods, prices, available stock, or business circumstances.

| Topic | Duty | Source |
|---|---|---|
| Who the seller is | The owner as seller, in the Impressum and terms. The supplier is not the seller. | UWG Art. 3 para. 1 lit. s |
| Shipping origin | State the country of dispatch on the product page and the shipping page ("ships from China / from a warehouse in Germany"). A Swiss address, .ch domain or Swiss-sounding brand used for foreign goods is unlawful where it creates a risk of deception: it is forbidden to use "eines Namens, einer Firma, einer Adresse oder einer Marke im Zusammenhang mit Waren … fremder Herkunft, wenn sich daraus eine Täuschungsgefahr ergibt". No Swiss flags, crosses, "Swiss made" or "Swiss quality" for foreign goods. | [MSchG Art. 47 para. 3 lit. c](https://www.fedlex.admin.ch/eli/cc/1993/274_274_274/de#art_47); UWG Art. 3 para. 1 lit. b |
| Delivery time | Show a realistic range based on measured supplier and carrier data (for example "10 to 18 business days"), not a best case. Say what happens if it is exceeded (the customer may cancel and get a refund). ARCHITECTURE hard constraint 4 already forbids invented delivery promises. | UWG Art. 3 para. 1 lit. b |
| Separate parcels | If items in one order ship separately, say so. | UWG Art. 3 para. 1 lit. b |
| Import VAT and clearance fees | Say whether the price includes them; see A9. | UWG Art. 3 para. 1 lit. b; PBV Art. 3 and 4 |
| Returns abroad | If returns must go to an address abroad, say so before purchase, together with the expected cost. | UWG Art. 3 para. 1 lit. b; UWG Art. 8 |
| Product images and descriptions | Images must show the item actually sold (already in ARCHITECTURE). Do not copy brand names or logos (counterfeits; MSchG, UWG). | UWG Art. 3 para. 1 lit. b, i |
| Stock and scarcity | No "only 3 left", countdown timers or fake visitor counters ("die vorrätige Menge" is named in lit. b). | UWG Art. 3 para. 1 lit. b |
| Reviews | No invented reviews or testimonials. | UWG Art. 3 para. 1 lit. b |
| Climate claims | "Climate neutral" or similar only with objective, verifiable evidence. | [UWG Art. 3 para. 1 lit. x](https://www.fedlex.admin.ch/eli/cc/1988/223_223_223/de#art_3) |

## A9. VAT and import charges

### Swiss VAT registration
- **Who is taxable.** Anyone running a business with a seat or domicile in Switzerland is in principle taxable ([MWSTG Art. 10 para. 1](https://www.fedlex.admin.ch/eli/cc/2009/615/de#art_10)).
- **Exemption.** Exempt is whoever "innerhalb eines Jahres im In- und Ausland weniger als 100 000 Franken Umsatz aus Leistungen erzielt" (less than CHF 100,000 turnover in a year, Switzerland and abroad combined) (MWSTG Art. 10 para. 2 lit. a). Turnover is measured as agreed consideration excluding tax (Art. 10 para. 2bis).
- **New businesses.** Liability starts with the activity if it is expected "dass die massgebende Umsatzgrenze innerhalb der folgenden zwölf Monate erreicht wird" (that the threshold will be reached within the next twelve months). [ESTV, MWST-Steuerpflicht](https://www.estv.admin.ch/de/mwst-steuerpflicht)
- **Voluntary registration.** Possible ([MWSTG Art. 11](https://www.fedlex.admin.ch/eli/cc/2009/615/de#art_11)) but pointless here; see below.
- **Rates since 1.1.2024:** 8.1 % standard, 2.6 % reduced, 3.8 % accommodation ([ESTV, Steuersätze](https://www.estv.admin.ch/de/mwst-steuersaetze-schweiz)). The VAT agent reported that a proposed increase was rejected in the vote of 29.11.2026; that result is not verified from an official source.
- **Not registered means no VAT on documents:** a non-registered seller "darf in Rechnungen nicht auf die Steuer hinweisen" (must not refer to VAT on invoices). Anyone who shows VAT anyway owes it ([MWSTG Art. 27](https://www.fedlex.admin.ch/eli/cc/2009/615/de#art_27)). So prices, receipts and order confirmations must show no "inkl. MWST" and no VAT amount. A neutral note such as "Nicht MWST-pflichtig" is common practice; it is not quoted from ESTV.

### Where the sale takes place, and the mail-order rule
- **Place of supply.** A supply that is shipped takes place where the shipment begins ([MWSTG Art. 7 para. 1 lit. b](https://www.fedlex.admin.ch/eli/cc/2009/615/de#art_7)). Goods shipped from China or the EU to a Swiss customer are therefore a supply made abroad, and the Swiss seller's sale is not subject to Swiss domestic VAT.
- **Chain transactions.** BAZG applies this to dropshipping explicitly: the intermediary's sale "unterliegt nicht der Inlandsteuer". The end customer is listed as importer on the customs declaration, and import VAT is levied on what the customer paid the intermediary. [BAZG Publ. 52.25, Ziff. 3.2.2](https://www.bazg.admin.ch/dam/de/sd-web/nZybxbkQBM15/52_25_ort_der_lieferungundimporteurbeieinfuhren.pdf) (per the VAT agent's reading of the PDF)
- **Mail-order rule.** A supply from abroad counts as domestic if the supplier makes supplies of goods that are tax-free because of the small tax amount, "und daraus mindestens einen Umsatz von 100 000 Franken pro Jahr erzielt" (MWSTG Art. 7 para. 3 lit. b, in force since 1.1.2019). [ESTV, Versandhandel](https://www.estv.admin.ch/de/mwst-versandhandel-und-plattformbesteuerung) Whether it reaches a non-platform dropship intermediary is **unclear**. Ask ESTV before turnover approaches CHF 100,000.
- **Platforms.** Since 1.1.2025, electronic platforms are deemed suppliers (MWSTG Art. 20a). This matters only if the stores sell through a marketplace.

### Import VAT on goods shipped to a Swiss customer
- **Who pays.** The recipient (the customer) as importer, unless the seller imports in its own name ([MWSTG Art. 51](https://www.fedlex.admin.ch/eli/cc/2009/615/de#art_51)). Swiss Post: "Als Empfänger einer Sendung aus dem Ausland zahlen Sie allenfalls MWST auf den Warenwert". [post.ch, Verzollung](https://www.post.ch/hilfe-und-kontakt/verzollung-import-export)
- **De minimis.** Exempt are goods "bei denen der Steuerbetrag je Veranlagungsverfügung nicht mehr als 5 Franken beträgt" (where the tax per assessment is CHF 5 or less) ([EFD ordinance SR 641.204 Art. 1 lit. d](https://www.fedlex.admin.ch/eli/cc/2014/221/de#art_1); legal basis [MWSTG Art. 53 para. 1 lit. a](https://www.fedlex.admin.ch/eli/cc/2009/615/de#art_53)).
- **The CHF 62 line.** BAZG: "Dieser Steuerbetrag entspricht einer Bemessungsgrundlage von 62 Schweizerfranken beim MWST-Satz von 8,1 %" (CHF 193 at 2.6 %). Shipping counts: "Ebenfalls zur Bemessungsgrundlage gehören alle Kosten bis zum Bestimmungsort in der Schweiz". [BAZG, Postversand/Interneteinkauf](https://www.bazg.admin.ch/de/postversand-interneteinkauf-kurierverkehr-einfuhr-firmen) Swiss Post states CHF 63.00 because of rounding.
- **Customs duties.** Duties on industrial goods (tariff chapters 25 to 97, with minor exceptions) were abolished on 1.1.2024. [BAZG](https://www.bazg.admin.ch/de/aufhebung-industriezolle-januar-2024)
- **Carrier fees.** BAZG says carriers set their own clearance fees and it has no influence on them. Reported by the VAT agent from the carriers' pages:
  - **Swiss Post:** CHF 16.00 base fee for non-EU origin (CHF 13.00 for EU origin), plus 3 % of the goods value including shipping, capped at CHF 70, excluding VAT. "Wenn die Abgaben unter 5.– Franken liegen, werden Ihnen keine Kosten verrechnet." [post.ch, Importverzollung](https://www.post.ch/de/empfangen/importverzollung)
  - **DHL Express:** for recipients without an account, CHF 3 or 2 % of the advanced import charges, whichever is higher. [mydhl.express.dhl/ch](https://mydhl.express.dhl/ch/de/ship/customs-services.html)
  - **UPS:** not verified.

**Worked example** (VAT agent's calculation): a CHF 70 order (including shipping) from China costs the customer at the door about CHF 5.67 import VAT plus about CHF 19.57 Post fee (incl. VAT), about CHF 25 in total. At CHF 62 or less, nothing is charged.

**Consequences for the stores (CH):**
1. **Design for orders of CHF 62 or less including shipping.** Then no import VAT and no Post fee arise, and the displayed price is the full price. This fits the CHF 10 to 60 price range.
2. If an order may exceed CHF 62 (multi-item carts), the cart and checkout must say clearly, before payment: "Orders above CHF 62 incl. shipping that ship from abroad may incur Swiss import VAT (8.1 %) and a carrier clearance fee (Swiss Post: CHF 16 + 3 %), payable by you on delivery." The order confirmation and the shipping page must repeat it. Alternatively, cap the cart value, or have the supplier split shipments only where that is lawful and truthful.
3. **Declared customs values must be the real price.** BAZG: "Der Absender hat den Inhalt seiner Sendung vollständig und wahrheitsgetreu anzugeben." Under-declaring is customs fraud. Tell suppliers not to under-declare.
4. **Shipping duty-paid (DDP) to Swiss consumers** would require the seller to import in its own name (VAT registration plus ESTV permit, MWSTG Art. 7 para. 3 lit. a), which would put 8.1 % VAT on every sale. This is unattractive at this size.
5. **Track worldwide turnover monthly.** CHF 100,000 triggers VAT registration (Art. 10), commercial-register registration (OR Art. 931), and possibly the mail-order rule.

### EU VAT and customs (only if a store targets the EU)
- **No EUR 10,000 threshold.** The threshold in Directive 2006/112/EC Art. 59c applies only to a supplier "established … only in one Member State". A Swiss seller owes destination VAT from the first euro on intra-EU distance sales. (Text as inserted by Directive (EU) 2017/2455; interpretation by the VAT agent.)
- **IOSS (consignments of EUR 150 or less imported from outside the EU).** A non-EU seller "needs to appoint an intermediary to be able to use the import scheme" unless it is established in a country with an EU VAT recovery assistance agreement. Implementing Decision (EU) 2021/942 lists only **Norway**, not Switzerland. [EU OSS portal, registration](https://vat-one-stop-shop.ec.europa.eu/one-stop-shop/register-oss_en) An intermediary is a paid service.
- **Without IOSS** (special arrangements, Art. 369y ff.), the customer pays import VAT plus carrier fees at the door. That is a poor customer experience, and it must be disclosed before purchase (CRD Art. 6(1)(e)).
- **EU warehouse stock.** The Union OSS is open to non-EU sellers for intra-EU distance sales of goods dispatched from the EU, but the warehouse country usually also requires a local VAT registration (VAT agent's interpretation; get advice).
- **Customs duty on small parcels (new).**
  - Council Regulation (EU) 2026/382 abolished the EUR 150 duty relief and introduced "a temporary customs duty of EUR 3 per item in consignments with intrinsic value up to EUR 150", applicable from 1 July 2026 until 1 July 2028. "Item" means per customs declaration line (tariff number), "irrespective of the quantity". [European Commission, Customs Guidance on EUR 3 customs duty, 5 Oct 2026](https://taxation-customs.ec.europa.eu/document/download/053e5b4e-f0be-4f20-9a23-3e3b659a6676_en?filename=Customs+Guidance+on+EUR+3+customs+duty.pdf); [Commission news, 8 June 2026](https://taxation-customs.ec.europa.eu/news/guidance-and-legal-text-temporary-flat-fee-low-value-imports-which-will-apply-until-1-july-2028-2026-06-08_en)
  - In addition, a **Union handling fee of EUR 2** per item line applies from 1 November 2026, regardless of value. [Irish Revenue, Union Handling Fee](https://www.revenue.ie/en/customs/individuals/union-handling-fee/index.aspx); [Swiss Post, EU customs reform 2026](https://www.post.ch/en/pages/eu-customs-reform-2026)
  - The Official Journal texts could not be fetched (EUR-Lex blocked automated access), so the delegated act's details remain unverified.
  - Effect: at least EUR 5 per tariff line on every China-to-EU parcel, plus VAT. That is large relative to EUR 10 to 60 orders.

## A10. Product compliance and the red list (CH)

**Baseline (PrSG, SR 930.11).**
- The PrSG applies to the commercial placing on the market of products ([PrSG Art. 1](https://www.fedlex.admin.ch/eli/cc/2010/347/de#art_1)). **Offering a product counts as placing it on the market** ("Dem Inverkehrbringen gleichgestellt sind: … d. das Anbieten eines Produkts") ([PrSG Art. 2 para. 3](https://www.fedlex.admin.ch/eli/cc/2010/347/de#art_2)). The store is responsible from the moment a product is listed, not only when it ships.
- Products must not endanger users when used normally or foreseeably, and must meet the essential requirements or else the state of the art ([PrSG Art. 3](https://www.fedlex.admin.ch/eli/cc/2010/347/de#art_3)). Whoever places a product on the market "muss nachweisen können" (must be able to prove) that it meets them ([PrSG Art. 5](https://www.fedlex.admin.ch/eli/cc/2010/347/de#art_5)). In practice that means having the supplier's declaration of conformity and test reports before listing.
- Anyone who puts their own name or brand on the product counts as the manufacturer ([PrSG Art. 2 para. 4 lit. a](https://www.fedlex.admin.ch/eli/cc/2010/347/de#art_2)).
- **Language:** warnings and safety notices in text form must be "in allen schweizerischen Amtssprachen" (in all official Swiss languages: German, French and Italian), unless symbols suffice. Instructions must be in the official language of the region where the product will be used ([PrSV Art. 8](https://www.fedlex.admin.ch/eli/cc/2010/348/de#art_8)). Many China-sourced products come with English or Chinese leaflets only, so this rules out many products that need warnings.
- If a seller learns that a product is dangerous, it must inform the authority without delay ([PrSG Art. 8 para. 5](https://www.fedlex.admin.ch/eli/cc/2010/347/de#art_8)).
- **Electrical and electronic devices:** dealers must take back, free of charge, devices of the kind they sell ([VREG Art. 6 para. 2](https://www.fedlex.admin.ch/eli/cc/2021/633/de#art_6)).

**Red list: do not list these without documented certification and expert review.**

| # | Category | Why | Legal basis |
|---|---|---|---|
| 1 | Mains-powered electrical devices (chargers, lamps, heaters, kitchen appliances, hair tools) | Fire and shock risk; must meet recognised technical rules; Swiss socket compatibility | [NEV Art. 3](https://www.fedlex.admin.ch/eli/cc/2016/17/de#art_3) (SR 734.26) |
| 2 | Devices with lithium batteries (power banks, e-gadgets, vapes) | Fire risk; transport rules; battery take-back and fee schemes | PrSG Art. 3; ChemRRV (SR 814.81) battery rules, not analysed here |
| 3 | Radio equipment (Bluetooth, Wi-Fi, RF remotes, trackers, drones) | Conformity assessment and declaration required | [FAV (SR 784.101.2)](https://www.fedlex.admin.ch/eli/cc/2016/24/de) |
| 4 | Toys and anything attractive to children under 14 (including magnets, slime, button batteries) | Strict chemical and mechanical rules; high enforcement focus | [Spielzeugverordnung VSS (SR 817.023.11)](https://www.fedlex.admin.ch/eli/cc/2012/573/de) |
| 5 | Cosmetics and skin, hair or nail products | Safety documentation and labelling duties | [VKos (SR 817.023.31)](https://www.fedlex.admin.ch/eli/cc/2017/165/de) |
| 6 | Food, supplements, teas, anything ingestible | Food law; health claims | Lebensmittelgesetz and LGV (SR 817.02) |
| 7 | Food-contact items (bottles, cups, kitchen utensils, lunch boxes) | Migration limits; declaration of conformity | [EDI ordinance on food-contact materials (SR 817.023.21)](https://www.fedlex.admin.ch/eli/cc/2017/164/de) |
| 8 | Chemical products (cleaners, glues, sprays, scented liquids) | Classification and labelling in official languages | [ChemV (SR 813.11)](https://www.fedlex.admin.ch/eli/cc/2015/366/de) |
| 9 | Laser pointers | **Banned**: "Verboten sind die Ein- und Durchfuhr, das Anbieten und die Abgabe … von Laserpointern der Klassen 1M, 2, 2M, 3R, 3B und 4" and of unclassified ones | [V-NISSG Art. 23](https://www.fedlex.admin.ch/eli/cc/2019/183/de#art_23) |
| 10 | Knives with one-hand automatic opening, butterfly knives, throwing knives, symmetric daggers, knuckle dusters, batons, stun guns, realistic replica guns | Weapons law; transfer to recipients in CH prohibited or permit-bound | [WG Art. 4, 5](https://www.fedlex.admin.ch/eli/cc/1998/2535_2535_2535/de#art_5) (SR 514.54) |
| 11 | Products with medical or therapeutic claims (posture correctors "for back pain", massage devices "relieve arthritis", masks, test kits) | Become medical devices | [MepV (SR 812.213)](https://www.fedlex.admin.ch/eli/cc/2020/552/de) |
| 12 | Personal protective equipment (helmets, protective gloves, safety glasses, high-visibility vests) | Certification categories | [PSAV (SR 930.115)](https://www.fedlex.admin.ch/eli/cc/2017/635/de) |
| 13 | Brand look-alikes, logos, "inspired by" goods | Trademark infringement and seizure; UWG | MSchG; UWG Art. 3 para. 1 lit. d |
| 14 | Tobacco and nicotine products | Separate product law | not analysed here; avoid |

**Lower-risk categories** (still subject to PrSG Art. 3 and honest descriptions): non-electric home organisation, textiles without children's cords, phone cases without batteries, stationery, non-food-contact décor, pet accessories without electronics. The market-research agent should score `risk` with this list in mind.

## A11. Other Swiss rules that touch the stores

- **Email marketing:** mass advertising by email without prior consent, a correct sender and an easy free opt-out is unfair. Existing customers may receive ads for the seller's own similar products if they were told they could refuse. [UWG Art. 3 para. 1 lit. o](https://www.fedlex.admin.ch/eli/cc/1988/223_223_223/de#art_3)
- **Prize games:** a win may not be tied to a purchase. [UWG Art. 3 para. 1 lit. t](https://www.fedlex.admin.ch/eli/cc/1988/223_223_223/de#art_3)
- **Geo-discrimination of Swiss customers:** foreign shops must not discriminate customers in Switzerland ([UWG Art. 3a](https://www.fedlex.admin.ch/eli/cc/1988/223_223_223/de#art_3_a)). This is irrelevant for a Swiss store, but it is the mirror image of the EU geo-blocking rule (B7).
- **Applicable law for Swiss consumers:** consumer contracts are governed by the law of the consumer's habitual residence when the seller advertised or took the order there, and **"Eine Rechtswahl ist ausgeschlossen"** (a choice of law is excluded) ([IPRG Art. 120](https://www.fedlex.admin.ch/eli/cc/1988/1776_1776_1776/de#art_120)). For CH customers this is Swiss law anyway. A "Swiss law applies" clause is fine for them, but it cannot take away an EU consumer's home-law protection (B1).

---

## B. Selling to EU consumers: what is added

### B1. When EU law applies
- **Consumer contract law:** if the trader "by any means, directs such activities to that country", the law of the consumer's habitual residence applies, and a chosen law cannot remove its mandatory protections ([Rome I Regulation 593/2008 Art. 6](https://eur-lex.europa.eu/eli/reg/2008/593/oj)). Shipping to EU addresses, pricing in EUR, or EU-targeted ads all point to "directing activities".
- **Product safety:** "Products offered for sale online … shall be deemed to be made available on the market if the offer is targeted at consumers in the Union" ([GPSR (EU) 2023/988 Art. 4](https://eur-lex.europa.eu/eli/reg/2023/988/oj), applicable since 13 December 2024 per Art. 52).

### B2. GPSR: an EU responsible person is required
- "A product covered by this Regulation shall not be placed on the market unless there is an economic operator established in the Union who is responsible for the tasks set out in Article 4(3) of Regulation (EU) 2019/1020" ([GPSR Art. 16(1)](https://eur-lex.europa.eu/eli/reg/2023/988/oj)). A Swiss sole proprietor is not established in the Union. Each product needs an EU manufacturer, EU importer, EU authorised representative or EU fulfilment service provider in that role. Commercial authorised-representative services charge fees, which conflicts with CHF 0.
- Distance-sales offers must show clearly and visibly ([GPSR Art. 19](https://eur-lex.europa.eu/eli/reg/2023/988/oj)):
  - (a) the manufacturer's name and postal and electronic address;
  - (b) if the manufacturer is not in the EU, the name and postal and electronic address of the responsible person;
  - (c) product identification, including a picture, the type and any other identifier;
  - (d) warnings and safety information in a language consumers in the member state can easily understand.
- In practice this needs supplier cooperation (the real manufacturer's identity), which many AliExpress-type listings cannot give.

### B3. EU VAT and customs
See A9 (EU part): IOSS/OSS, the EUR 3 customs duty per item line on low-value parcels (from 1 July 2026) and the EUR 2 Union handling fee (from 1 November 2026).

### B4. EU consumer rights (Directive 2011/83/EU, as amended)
- **Pre-contract information** ([Art. 6(1)](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32011L0083)), including:
  - (b) the trader's identity;
  - (c) the geographical address, telephone number and email;
  - (e) the total price including taxes and all delivery charges;
  - (g) payment and delivery arrangements, delivery time and complaint handling;
  - (h) the withdrawal conditions plus the model withdrawal form, and since the 2023 amendment also the existence and placement of the withdrawal function;
  - (i) who bears return costs;
  - (l) a reminder of the legal guarantee.
- **14-day withdrawal right** without giving reasons, running from the day the consumer receives the goods ([Art. 9](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32011L0083)). If the trader fails to inform the consumer about it, the period is extended by 12 months ([Art. 10](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32011L0083)).
- **Refunds** within 14 days, including standard delivery costs, by the same means of payment. The trader may withhold the refund until the goods, or proof of their dispatch, are received ([Art. 13](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32011L0083)).
- The consumer bears direct return costs only if told so in advance ([Art. 14(1)](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32011L0083)). Returns to China cost far more than the item, so a store would in practice absorb the cost or refund without a return.
- **Exceptions** include goods made to the consumer's specifications and unsealed hygiene goods ([Art. 16](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32011L0083)).
- **Withdrawal button (new):** for contracts concluded through an online interface, "the trader shall ensure that the consumer can also withdraw from the contract by using a withdrawal function", labelled "withdraw from contract here" or similar, continuously available during the withdrawal period. A confirmation step labelled "confirm withdrawal" must follow, and the trader must acknowledge receipt on a durable medium without undue delay (Art. 11a, inserted by [Directive (EU) 2023/2673](https://eur-lex.europa.eu/eli/dir/2023/2673/oj); member states apply it **from 19 June 2026**, Art. 3). For a static site this needs a form and an email acknowledgement, which means a form backend or a Worker.

### B5. Legal guarantee (Directive (EU) 2019/771)
- The seller is liable for lack of conformity that becomes apparent within **two years** of delivery ([Art. 10](https://eur-lex.europa.eu/eli/dir/2019/771/oj)). Defects appearing within **one year** are presumed to have existed at delivery; member states may extend this to two years ([Art. 11](https://eur-lex.europa.eu/eli/dir/2019/771/oj)). This is stricter in practice than the Swiss OR, which has no reversal of the burden of proof and allows the warranty to be excluded.

### B6. GDPR
- The GDPR applies to a non-EU controller whose processing relates to "the offering of goods or services … to such data subjects in the Union" ([GDPR Art. 3(2)](https://eur-lex.europa.eu/eli/reg/2016/679/oj)).
- Such a controller "shall designate in writing a representative in the Union" ([Art. 27(1)](https://eur-lex.europa.eu/eli/reg/2016/679/oj)). The exception covers only processing that is "occasional" and low-risk (Art. 27(2)(a)); a store selling regularly to the EU is not occasional. Representative services charge fees, which conflicts with CHF 0.
- The privacy notice must meet GDPR Art. 13: legal bases, retention, rights, the right to complain to a supervisory authority, and the representative's identity.

### B7. Geo-blocking Regulation (EU) 2018/302
- It applies to traders in third countries too: discrimination has the same effects "regardless of whether a trader is established in a Member State or in a third country", and the Regulation "should apply equally to all traders … operating within the Union" ([recital 17](https://eur-lex.europa.eu/eli/reg/2018/302/oj)).
- The core duty: no different general conditions of access based on nationality or residence where the customer wants to buy goods delivered to a location in a member state "to which the trader offers delivery in the general conditions of access" ([Art. 4(1)(a)](https://eur-lex.europa.eu/eli/reg/2018/302/oj)). Different conditions per territory remain allowed if applied without discrimination (Art. 4(2)).
- **Consequence for a CH-only store:** there is no duty to deliver to the EU. Do not block EU visitors or redirect them. If an EU resident wants delivery to a Swiss address, sell on the same terms. Compliance with the Regulation alone does not mean the trader "directs activities" to the EU (Art. 1(6)).

### B8. Packaging and other producer-responsibility registrations
- Germany, for example: foreign online shops delivering packaged goods directly to German consumers must register in the LUCID packaging register and join a take-back scheme, "whether your company is located in another EU Member State or in a third country". Since 12 August 2026, companies abroad without a German branch must also appoint a German authorised representative. The register has a dedicated page for drop shipping. [verpackungsregister.org, online retailers](https://www.verpackungsregister.org/en/knowledge-bases/mail-order-companies-and-online-retailers); [drop shipping](https://www.verpackungsregister.org/en/knowledge-bases/drop-shipping); [authorised representative](https://www.verpackungsregister.org/en/knowledge-bases/authorising-a-representative)
- Each EU member state has its own register (packaging, and for electrical goods WEEE and batteries). Scheme fees apply.

### B9. Things that no longer apply
- The EU ODR platform link: Regulation (EU) No 524/2013 "is repealed with effect from 20 July 2025" and the platform was discontinued ([Regulation (EU) 2024/3228 Art. 1, 2](https://eur-lex.europa.eu/eli/reg/2024/3228/oj)). EU legal pages no longer need the ODR link.

---

## C. Recommendation: CH only first

**Start CH only. Add the EU later, per store, only once the store is profitable in CH and the costs below are covered.**

| Factor | CH only | CH + EU |
|---|---|---|
| Fixed costs | CHF 0 | EU responsible person under GPSR (per product), GDPR Art. 27 representative, IOSS intermediary (A9), packaging EPR registration and German authorised representative: all paid services |
| Withdrawal | Voluntary policy, our own terms | Statutory 14 days plus withdrawal button and email acknowledgement (needs a backend); return costs from China |
| Warranty | 2 years, defined remedies | 2 years plus a 1-year reversed burden of proof |
| Product information | PrSG; warnings in DE/FR/IT | GPSR Art. 19 data per product, including a manufacturer address the supplier often cannot give |
| Analytics | Cookieless with notice and opt-out | Consent mechanism |
| Customs and taxes | Import VAT of CHF 5 or less is not collected, so orders of CHF 62 or less arrive charge-free (A9) | EUR 3 duty plus EUR 2 handling fee per item line on every parcel from China, and VAT from the first euro |
| Law and courts | Swiss law | 27 national consumer laws (Rome I Art. 6) |

What a CH-only store does:
- Ships only to Swiss addresses. Liechtenstein, although in the Swiss customs area, is an EEA state with its own consumer law; this research did not examine it, so exclude it until checked.
- Prices in CHF only.
- Does not geo-block EU visitors.
- Runs no EU-targeted ads.
- States in the terms: "We deliver only to addresses in Switzerland."

**Revisit when** a store has a stable CH order flow and a supplier with an EU warehouse that also acts as the EU responsible person (some dropshipping platforms offer this; the supplier agent should check).

## Sources

All accessed 2026-12-08. Swiss texts: consolidated versions on fedlex.admin.ch (links inline). EU texts: Official Journal / EUR-Lex (links inline); the text used was retrieved from the Publications Office (publications.europa.eu, CELEX 32023R0988, 32018R0302, 32016R0679, 32011L0083, 32023L2673, 32019L0771, 32008R0593, 32024R3228, 02002L0058-20091219).
- SECO, Onlinehandel: https://www.seco.admin.ch/de/onlinehandel
- SECO, PBV Wegleitung für die Praxis 2025 (copy hosted by Canton Aargau): https://www.ag.ch/media/kanton-aargau/dgs/dokumente/verbraucherschutz/lebensmittelkontrolle/lebensmittelinspektorat/merkblaetter/preisbekanntgabeverordnung-wegleitung-fuer-die-praxis-2025.pdf
- SECO KMU portal, Allgemeine Geschäftsbedingungen: https://www.kmu.admin.ch/de/allgemeine-geschaeftsbedingungen
- EDÖB, Merkblatt Cookies (31.03.2026): https://www.edoeb.admin.ch/dam/de/sd-web/ByXs53ExpIEy/20260327%20Merkblatt%20Cookies_DE.pdf
- EDPB, Guidelines 2/2023 on the technical scope of Art. 5(3) ePrivacy Directive, v2.0 (7.10.2024): https://www.edpb.europa.eu/system/files/2025-02/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_de.pdf
- Zentrale Stelle Verpackungsregister (LUCID): links in B8
- Beobachter, 24.07.2025 (secondary): https://www.beobachter.ch/konsum/konsumentenschutz-zeigt-dropshipping-shops-an-845302
- VAT and customs (A9):
  - ESTV: https://www.estv.admin.ch/de/mwst-steuerpflicht, https://www.estv.admin.ch/de/mwst-steuersaetze-schweiz, https://www.estv.admin.ch/de/mwst-versandhandel-und-plattformbesteuerung
  - BAZG: https://www.bazg.admin.ch/de/postversand-interneteinkauf-kurierverkehr-einfuhr-firmen, https://www.bazg.admin.ch/de/aufhebung-industriezolle-januar-2024, Publ. 52.25 (2025)
  - Carriers: Swiss Post https://www.post.ch/de/empfangen/importverzollung and https://www.post.ch/en/pages/eu-customs-reform-2026; DHL Express https://mydhl.express.dhl/ch/de/ship/customs-services.html
  - EU: OSS portal https://vat-one-stop-shop.ec.europa.eu/one-stop-shop/register-oss_en; Commission customs guidance on the EUR 3 duty (5 Oct 2026); Irish Revenue on the Union handling fee
  - The MWSTG articles and SR 641.204 Art. 1 lit. d were re-checked on Fedlex by this agent. The BAZG CHF 62 statement was re-checked on bazg.admin.ch. The EU customs points rest on Commission and national-authority pages, because EUR-Lex refused automated access to the 2026 Official Journal texts.
