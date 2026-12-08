# QA report, wave 3: Niton and Fadenabend

Date: 2026-12-08. Scope: test and report only. No store, package, data or script files were changed.

**Tested state.** I ran the full test set on commit `630ea19` (store sources unchanged since `b583634`), with other agents committing while I worked. I then repeated the build, links, audit, image and browser checks on commit `95262db` ("Checkout and cart hardening") with a clean working tree; see "Re-check" at the end. The results are identical. Both stores have status `building`, so they build in preview mode.

**Policy changed during the run.** The brief says Niton's `policies.shipping_fee` is `null` ("zzgl. Versand"). At about 21:07, commit `d1b9bbf`/`b583634` set it to `{amount: 0}` (shipping included). The first build (20:59) showed "zzgl. Versand" on every Niton page and "Wird vor der Zahlung angezeigt" in the cart. The final build shows "Versand inklusive" and "inklusive". Both states match the policy that applied when each was built, so the single source of truth works. The findings below refer to the final state.

**Tools.** Lighthouse, axe, Playwright and pa11y are not installed (`npx --no-install <tool> --version` fails for each). Instead, I wrote small dependency-free scripts under [`tools/`](tools/). The browser checks drive the installed Chrome 158 in headless mode through the DevTools protocol (Node 26's built-in WebSocket). `sharp`, which is already in the root `node_modules`, reads image sizes. How to re-run them is at the end.

## Summary

| ID | Severity | Store | Page or file:line | Finding | Suggested fix |
|---|---|---|---|---|---|
| QA-01 | **Major** | Fadenabend | `stores/fadenabend/src/pages/index.astro:459-470` and `src/components/Level.astro:23` | On phones the home page is wider than the screen: the document is 462 px wide at a 375 px viewport (385 px at 320 px), so you can scroll sideways or Chrome zooms the page out. The cause is the `.visually-hidden` "Niveau:" span (`position: absolute`, `global.css:233`) inside the card carousel `.grid-three`. That span has no positioned ancestor inside the scroller, so `overflow-x: auto` does not clip it. | Add `position: relative;` to `.grid-three` in `index.astro:459` (or to `.card` in `ProductCard.astro:42`). |
| QA-02 | Minor | Niton | `stores/niton/src/pages/products/[id].astro:116`, `src/pages/index.astro:86` | The image `sizes` ignore the poster scale (66 % / 60 % of the wall), so phones download the 857w poster (210–255 KB) instead of the 560w version (~65 KB). With Lighthouse-like throttling, the LCP on the four contour/relief product pages is 3.27 s, against 1.0 s on the lake posters (whose files are small). This is the only page type with an LCP over 2.5 s, and it puts the "Lighthouse ≥ 90 mobile" target at risk. | `sizes="(min-width: 64rem) 34vw, 62vw"` on the product stage and `"(min-width: 64rem) 28vw, 56vw"` on the home hero (or measure the real width). Re-run `tools/perf.mjs`. |
| QA-03 | Minor | both | `stores/*/src/scripts/cart-ui.js:149-155` | The cart drawer and badge on every page show the prices stored in localStorage. Only the cart page re-prices against the catalog (`cart-page.js:45`). Test: price 0.01 in storage, and the drawer shows "CHF 0.02" for 2 posters. After a real price change, returning visitors see the old price in the drawer until they open the cart page. Checkout is not affected, because the cart page and the Worker re-price. | In `cart-ui.js`, re-price once on load from a small id/variant → price map: inline it in every page, or fetch `search-index.json` / `checkout-catalog.json`. |
| QA-04 | Minor | Fadenabend | `stores/fadenabend/src/styles/global.css:42-56` (h1), seen on `/terms/` | At 375 px, the h1 "Allgemeine Geschäftsbedingungen (AGB)" is 3 px wider than the viewport (a long German compound in the display font with no hyphenation), so the page scrolls sideways. | Add `hyphens: auto; overflow-wrap: break-word;` to `h1–h4` (`lang="de"` is set, so browsers hyphenate correctly). |
| QA-05 | Minor | Fadenabend | `data/catalog/fadenabend.json` (specs "Anleitung", description_md), `stores/fadenabend/src/pages/index.astro` (hero facts, step 3), about, FAQ | Every set promises an "Anleitung auf Deutsch, als PDF und als Video". The catalog says the store writes this itself, but there is no task in `data/tasks.json` to produce the PDFs and videos. Until they exist, the claim describes something that does not exist. | Add a pre-launch task (instructions per set). Or qualify the claim ("folgt vor dem Verkaufsstart") the way paper and time already are. |
| QA-06 | Minor (latent) | Niton | `stores/niton/src/lib/site.js:146`, `src/lib/i18n.js:212` | `priceNote` puts the VAT branch first: once `OPERATOR_JSON` has a `vat_id`, every product page would say "inkl. MWST, zzgl. Versand", although shipping is included. This wrong price indication would appear on the day of VAT registration. | Combine the two flags: "inkl. MWST, Versand inklusive" when both apply. |
| QA-07 | Minor (live mode) | Fadenabend | `stores/fadenabend/src/pages/sitemap.xml.js:6` | The live sitemap leaves out the three collection pages (`shop/punch-needle/`, `shop/sticken/`, `shop/leseabend/`). Niton includes its collections. | Add `...collections.map((c) => \`shop/${c.slug}/\`)` to `paths`. |
| QA-08 | Minor (live mode) | Niton | `stores/niton/src/pages/index.astro:48` | The home page has no `og:image` (Fadenabend's home has one), so shares of the main URL have no picture. | Pass `image={assetPath(heroImage.src)}` to `<Base>`; a landscape 1200×630 crop would be better. |
| QA-09 | Nit | Niton | `stores/niton/src/components/ProductCard.astro:100-105` | At 320 px, the card price rows ("30 × 40 cm" + "CHF 34.90" in DM Mono, flex without wrap) are 2 px too wide on home, shop and the "more" grid. At 375 px everything fits. | Add `flex-wrap: wrap` (or `gap: var(--space-1)`) to `.card-prices div`. |
| QA-10 | Nit | Niton | `packages/commerce/src/search.js:51` | Search results show "CHF 54.90" (the 50×70 price) for every poster, with no "ab". Cards and product pages show both formats. | Use the lowest variant price with "ab" (the core already has `priceRange` in the stores). |
| QA-11 | Nit | both | `stores/*/src/pages/cart.astro:72` (Niton), `:77` (Fadenabend) | The import-charges notice appears and disappears live when quantities change, but screen readers are not told (no `role="status"`). The add-on notice next to it has one. | Add `role="status"` to `[data-import-notice]`. |
| QA-12 | Nit | both | `stores/*/src/components/Header.astro:22` | On a product page, the nav link of its collection gets `aria-current="page"`, but that link is not the current page. | Use `aria-current="true"` for "section" highlighting and keep `"page"` for exact matches. |
| QA-13 | Nit | both | `stores/*/src/pages/{cart,contact,faq,search,404}.astro`, legal pages | The meta descriptions of cart, contact, FAQ, search and 404 repeat the tagline ("Faden statt Feed.", 17 chars; "Dein Berg, gezeichnet aus Höhendaten.", 37 chars). The legal pages use their title ("Versand · Niton"). | Give FAQ, contact and shipping their own 70–155 character descriptions. The rest do not matter for SEO. |
| QA-14 | Nit | both | Niton `[id].astro:262`, Fadenabend `src/components/ProductImage.astro` | `sizes` without `srcset` (Niton detail crops; Fadenabend SVGs) has no effect. | Remove it, or add a 600w detail rendition for Niton (the 1200² crops are 290–345 KB each). |
| QA-15 | Nit | Niton | `src/components/PosterView.astro:25,33`, `index.astro:86,157` | Eager cards use the 857w file as `src`. On `/shop/` Chrome starts and then aborts the two 857w requests (the srcset choice is the 560w file). The home page marks 3 images `fetchpriority="high"`. | Use the card file as `src` for cards too, and mark only the one LCP image high. |
| QA-16 | Nit | Fadenabend | `stores/fadenabend/src/lib/site.js:173`, `src/lib/i18n.js` (`cart_shipping_later: 'inklusive'`) | "Versand inklusive" is hard-coded. The guard only fails when the fee is > 0, so if `shipping_fee` became `null` the store would still promise free shipping while the legal pages said otherwise. Niton derives it from the policy. | Derive it the way Niton does (`shipping_fee.amount === 0`), and make the guard also fail on `null`. |
| QA-17 | Nit | both | `packages/commerce/src/cart-math.js:238` (`reconcileLines`) | `changed` ignores `variant_label` and `image`, so a stored line without a label (or with an old label) keeps it. On the cart page, a line seeded without a label rendered without "50 × 70 cm · Nachtblau". Normal add-to-cart always stores the label. | Include `variant_label` (and `image`) in the `changed` comparison. |
| QA-18 | Nit | both | `scripts/build-all.mjs` `root404()` | On GitHub Pages every unknown URL gets the root 404, which is in English ("Page not found"). The stores' German `404.html` is only used on Cloudflare. | Make the root 404 bilingual, or pick the language per slug. |
| QA-19 | Nit | Fadenabend | `stores/fadenabend/src/lib/i18n.js:163` | The drawer's close button says "Warenkorb schliessen", while the store says "Korb" everywhere else. | "Korb schliessen". |
| QA-20 | Nit (decision) | both | `packages/commerce/src/seo.js` `productJsonLd` | In live mode, Product JSON-LD has no `image`, because only `kind: "product"` images count, so products are not eligible for Google product rich results or merchant listings. For Fadenabend this is right (illustrations). For Niton, the image is a flat render of the actual print file. | Coordinator decision: whether a Niton print-file render may count as a product image. |
| QA-21 | Nit | both | `packages/commerce/src/legal/de.js` | The legal texts address the reader as "Sie"; all store copy uses "du". | Optional: switch to "du", or keep it as a deliberate choice. |

Blocker: none. Major: QA-01.

### Status after the fix round (2026-12-08)

| | Status |
|---|---|
| QA-01 to QA-19 | fixed |
| QA-20 | decided: Niton's poster renders carry `depicts_product: true` and appear in Product JSON-LD; detail crops and Fadenabend's illustrations do not |
| QA-21 | decided: the legal texts keep the formal "Sie" (a deliberate register for contract text) |
| QA-05 | the claim is qualified ("folgt vor dem Verkaufsstart"); producing the instructions is the task `kit-instructions` |

Re-run results:

| Check | Before | After |
|---|---|---|
| Browser tests, with the CSP active | 108 of 115 passed | 115 of 115 passed |
| Overflow at 375 and 320 px (all pages) | 17 pages | 0 pages |
| CSP violations (166 page loads and interactions) | not measured | 0 |
| LCP, Niton contour and relief product pages | 2.8–3.3 s | 1.4–1.5 s |
| `audit-html.mjs`, both stores | | no Blocker, Major or Minor findings |

The 404 and legal pages got proper meta descriptions in a follow-up (7d04b69). `audit-html.mjs` now reports no description findings.

In Git Bash, set `MSYS_NO_PATHCONV=1` before running the tools with `--base /…/`. Otherwise Git Bash rewrites the base into a Windows path, and every asset is reported as missing.

## Details

### QA-01 (Major): Fadenabend home page scrolls sideways on phones

- **Evidence:** in headless Chrome with mobile emulation at 375×812 (DPR 3), `document.documentElement.scrollWidth` is 462 while `clientWidth` (the layout viewport) is 375, and `window.innerWidth` grows to 462. At 320 px the figures are 385 and 320. To find the cause, I hid elements one by one: the width only drops back to 375 when one of the last two `li.card` in `ul.grid-products.grid-three` is hidden, then `a.card-link > div.card-body > div.card-foot`. In those two cards, the absolutely positioned `span.visually-hidden` ("Niveau:") has `offsetParent = BODY`, `left` 200 and 461. Its containing block is outside the scroller, so the scroller does not clip it.
- **Scope:** only the home page, because only it has the `.grid-three` carousel (`overflow-x: auto` below 40rem). Shop and collection pages, which have the same cards in a normal grid, are not affected.
- **Verified with:** `tools/browser-test.mjs` (check "375px no horizontal overflow: /", now FAIL) and a manual isolation script. A screenshot of the full page is 462 CSS px wide.
- **Note on my own test:** the first version of my check compared `scrollWidth` with `innerWidth`. In mobile emulation `innerWidth` grows with overflowing content, so the bug was hidden. The check now compares with `clientWidth`.

### QA-02 (Minor): oversized LCP image on the Niton product pages

`tools/perf.mjs` emulates Lighthouse's mobile profile with applied throttling: 412×823 at DPR 1.75, 150 ms RTT, 1.6 Mbit/s, CPU 4×, cold cache. Median of 3 runs:

| Page | FCP | LCP (element) | CLS | Long tasks | Bytes |
|---|---|---|---|---|---|
| niton / | 1.10 s | 1.10 s (h1) | 0 | 0 ms | 523 KB |
| niton /shop/ | 0.98 s | 1.02 s (card image) | 0 | 0 ms | 427 KB |
| niton /motive/gipfel/ | 1.01 s | 1.01 s (text) | 0 | 0 ms | 344 KB |
| niton /products/hoehenlinien-eiger-moench-jungfrau/ | 1.05 s | **3.27 s** (poster, 857w, 252 KB) | 0 | 0 ms | 754 KB |
| niton /products/seetiefen-thunersee/ | 1.03 s | 1.03 s (poster, 25 KB) | 0 | 0 ms | 292 KB |
| niton /cart/ | 0.87 s | 0.87 s | 0 | 0 ms | 136 KB |
| niton /privacy/ | 0.86 s | 0.86 s | 0 | 0 ms | 128 KB |
| fadenabend / | 1.00 s | 1.00 s (hero SVG) | 0 | 0 ms | 184 KB |
| fadenabend /shop/ | 0.93 s | 0.93 s | 0 | 0 ms | 172 KB |
| fadenabend /shop/punch-needle/ | 0.96 s | 0.96 s | 0 | 0 ms | 127 KB |
| fadenabend /products/punch-needle-starter-kit/ | 0.98 s | 0.98 s (SVG) | 0 | 0 ms | 126 KB |
| fadenabend /products/cozy-reading-set-bundle/ | 0.95 s | 0.95 s (SVG) | 0 | 0 ms | 122 KB |
| fadenabend /cart/ | 0.80 s | 0.80 s | 0 | 4 ms | 105 KB |
| fadenabend /privacy/ | 0.81 s | 0.81 s | 0 | 0 ms | 97 KB |

The local server does not gzip, but GitHub Pages does, so text bytes are an upper bound. This is not a Lighthouse score. Applied throttling usually comes out slightly better than Lighthouse's simulated mode. With these values I estimate a score of about 92 for the Eiger page (LCP is the only weak metric), which is too close to the target of 90. The poster is shown at about 62 % of the viewport width (0.66 × the stage), so the 560w file is enough up to DPR 2.

### QA-03 (Minor): the drawer trusts stored prices

`cart-ui.js` renders the drawer from `cart.items()` and `cart.subtotal()`. `reconcileLines` runs only in `cart-page.js`. Test in the browser: I stored `{price: 0.01, qty: 2}` for a 30×40 variant and opened the drawer on a product page, which showed "CHF 0.02". On the cart page the same line became "CHF 69.80" (correct). Customers cannot pay the wrong amount, because checkout starts from the cart page and the Worker prices the lines on the server. The drawer can still show a stale price after a catalog change.

### QA-04 to QA-21

The evidence for each is in the summary table. Each was checked in the built HTML (`tools/audit-html.mjs`), in the browser (`tools/browser-test.mjs`) or by reading the source at the cited line.

## Passed checks

**1. Build and site checks**
- Root `npm run build` passes in three ways: with `SITE_ORIGIN=https://numaborelli.github.io BASE_PREFIX=/Claude-Cloud`, without any environment, and again after the in-flight security changes. The post-build checks pass for both stores (preview banner and `noindex` on every page, no legal placeholder problem, no ratings in JSON-LD, no foreign scripts, `data-import-notice` on the cart page).
- `npm test` (76/76 at `630ea19`, 90/90 at `95262db`) and `npm run validate` (0 errors, 0 warnings) pass.
- Cloudflare-style build per store (`STORE_BASE=/`, `SITE_ORIGIN=https://<slug>.pages.dev`, `HOSTING_PROVIDER=cloudflare-pages`) and an empty-prefix build: both pass. Note: `build-all.mjs --target cloudflare` refuses stores with status `building`, so I ran `astro build` with the same environment.
- My audit found the preview banner and `<meta name="robots" content="noindex, nofollow">` on all 25 Niton and 22 Fadenabend pages, and no canonical tag in preview (as designed). The browser sweep found no request to any other origin on any page.

**2. Links** (`tools/check-links.mjs`; besides normal links it also follows `data-item`, `data-image`, inline JSON, JSON-LD, CSS `url()`, `sitemap.xml` and `search-index.json`, and scans the JS bundles for root-relative literals)
- With base `/Claude-Cloud/<slug>/`, `/` (Cloudflare) and `/<slug>/`: 0 problems for both stores (Niton 1,232–1,268 URLs, Fadenabend 968–1,016). Nothing points outside the base. The `/Claude-Cloud` string does not appear in builds that do not use it, and the bundles contain no hard-coded root path. The only literal is the harmless fallback `dataset.base || '/'`.
- The platform `npm run check-links` reports 0 broken links, both with the prefix and without one.
- Font `url('/fonts/…')` in `tokens.css` is rewritten by Vite to the base in every variant. The font preload URLs are identical to the CSS URLs (no double download).

**3. Cart and checkout** (headless Chrome, `tools/browser-test.mjs`, 108 passing checks)
- Niton variants: Format × Farbe radios select the right hidden variant, and the price updates (54.90 → 34.90). The gallery switches to Nachtblau, and the size diagram and frame hint follow the format. Arrow keys inside the radio group do the same.
- Add: the line key is `id::variant`, with the variant price and the colourway thumbnail. The drawer opens with focus inside it, Escape closes it, and the badge updates. Adding the same variant again merges lines (qty 1 + 2 = 3). A different variant gets its own line and price. The quantity per line is capped at 99 (60 + 60 + 1 → 99).
- Native validation of the quantity field rejects 500, 1.5, 0 and −3, and nothing is added.
- Cart page: 3 × 34.90 + 54.90 = 159.60 matches the catalog. "+" gives 194.50, "Entfernen" gives 139.60, and "−" down to 0 removes the line and shows the empty state (summary and badge hidden).
- Persistence across reload (localStorage key `portfolio-cart:<slug>`).
- Corrupted storage (`{not json`, `null`, `{"a":1}`, `"string"`, `[1,2,3]`, `[{"id":"x"}]`, price `"abc"`, qty −4, qty 1e9): no JavaScript error and the page stays usable. Invalid lines are dropped and qty 1e9 is clamped to 99. Add-to-cart then overwrites the broken entry.
- Unknown items or variants are dropped, with the notice "Einige Poster gibt es nicht mehr…". A tampered price is re-priced on the cart page.
- Fadenabend add-on: the Daumen-Seitenhalter can be added alone. The cart then explains that a set is needed, and the notice disappears once a set is in the cart and comes back when the set is removed. A tampered `addon_only: false` is corrected from the catalog.
- Import notice: hidden at 54.80, shown at 64.70, toggled live without a reload. Hidden at 34.90 and shown at 139.60 and 159.60 (Niton). No basket total possible with the current prices falls between the VAT break-even (CHF 61.73) and CHF 62.00, so the `> 62.00` rule is never wrong today.
- Checkout in preview: no checkout button. The disabled panel is shown ("Bestellen ist noch nicht möglich…" / "Noch keine Bestellungen möglich…"), and `cart-config` has `checkout.enabled: false`, `provider: "none"`.
- Shipping line in the cart: "inklusive" for both stores (`shipping_fee` 0). Before the policy change, Niton showed "Wird vor der Zahlung angezeigt" (`null`).
- `checkout-catalog.json`: `price_minor` for every item and variant matches the catalog.

**4. Content**
- Prices are consistent across the product page (displayed price, `data-item`, every `option[data-price]`), the cards (all formats), the cart, `search-index.json`, `checkout-catalog.json`, and the live-mode JSON-LD. For the JSON-LD I ran `productJsonLd` with `preview: false` plus Niton's AggregateOffer logic: Niton 34.90–54.90, Fadenabend equal to the item price. No CHF amount on any page is missing from the catalog, apart from the legal figures 62, 5 and 16.
- `compare_at` is `null` everywhere, and there are no `<s>` or `<del>` elements. No ratings, stock counts or urgency appear. The only matches were negations ("keine erfundenen Bewertungen, keine Countdowns") and "Nichts liegt auf Lager" (made to order).
- Shipping wording matches `data/stores.json`. Final state: "Versand inklusive" on every product page, the footer, the drawer, the cart, the shipping page ("Der Versand ist in den Produktpreisen inbegriffen") and the terms, and 0 occurrences of "zzgl. Versand" in either store.
- Language: no English UI text in visible text, `aria-label`, `alt`, `title`, placeholders or `ui-strings`. The German and English dictionaries have the same keys, so there is no fallback to English. Strings that are identical in both ("Total", "Name", "Version", "Relief") are correct German. The only English words are source names (the Italian DEM credit, "GitHub General Privacy Statement", "Swiss-U.S. Data Privacy Framework").
- Legal pages exist for both stores: Impressum, Datenschutz, AGB, Rückgabe, Versand. Each has a "Vorschau: Dieser Text ist eine Vorlage … noch nicht anwaltlich geprüft" note and 3–7 placeholders, `<mark class="legal-placeholder">[Fehlt: …]</mark>`, on a yellow background (contrast 14.3:1 light, 7.4:1 dark). The contact form is disabled with an honest notice.
- Image honesty: every Fadenabend image is `kind: illustration`, with the alt text "Illustration, kein Produktfoto" and a visible caption. Niton marks its renders "Digitale Ansicht der Druckdatei, kein Foto".

**5. Accessibility** (static audit of all 47 pages plus browser checks)
- Exactly one `<h1>` per page, no skipped heading levels, `lang="de"` on every page.
- Every `<img>` has an `alt`. Card thumbnails use `alt=""` on purpose, because the card heading names the link. Every input, select and textarea has a label. Every button and link has an accessible name, there are no duplicate ids, no `aria-labelledby` pointing at a missing id, and no positive `tabindex`.
- Buttons are `<button>`, navigation uses `<a>`. The header cart link opens the drawer with JavaScript and is a normal link without it. The drawer is a native `<dialog>` with `showModal()`, `aria-labelledby` and labelled close buttons. Cart updates are announced through an `aria-live` region.
- Focus: `:focus-visible { outline: 3px solid var(--color-focus); outline-offset: 2px }` in both `global.css` files. In a Tab walk through the product, shop and home pages, every stop had a visible indicator. The Niton option radios are `opacity: 0` and their ring is drawn on `.option-body` (`[id].astro:496`). The skip link is the first Tab stop.
- Keyboard: radios, quantity, the add button (Enter adds and opens the drawer), FAQ `<summary>`, and the shop filter `<select>`s are all reachable.
- Contrast (`tools/contrast.mjs`, light and dark): Niton passes 73 of 74 checked pairs (body text 15.9:1, muted 6.4:1, links 8.4:1, button 9.2:1, focus ring 3.8–4.5:1). The exception, the dark-mode input border on `surface-2` (2.87:1), is a pair the UI does not use: inputs sit on `surface` (3.25:1). Fadenabend passes all 102 (lowest: accent text on `surface-3` 4.94:1, and accent on `accent-soft` 4.87:1).
- Touch targets: the only control under 24 px is the Niton logo link (79×18), which has enough space around it (the WCAG 2.5.8 spacing exception).

**6. Mobile and performance**
- Viewport meta is on every page. At 375 px, every page of both stores fits, except QA-01 and QA-04. At 320 px, see QA-01 and QA-09.
- Every `<img>` has `width` and `height`, and their aspect ratio matches the file (0 mismatches). Every `srcset` `w` descriptor matches the file width. CLS was 0 on every measured page.
- Image bytes: Niton posters 857×1200 are 210–255 KB (contour/relief) and 25–32 KB (lakes), cards 560w 13–69 KB, detail crops 1200² 100–346 KB (lazy-loaded). Fadenabend uses SVG on the pages (5–22 KB). The 300–780 KB PNGs are only referenced as `og:image`.
- Page weight at 375×812 DPR 3, real srcset choices, uncompressed: Niton home 522 KB, shop 441 KB, Eiger product 754 KB, Thunersee product 292 KB, cart 218 KB, text pages 135–145 KB. Fadenabend home 161 KB, shop 172 KB, products 117–135 KB, text pages 90–97 KB. Gzipped first-load text (HTML + CSS + JS) is about 15–18 KB per page.
- Fonts: self-hosted woff2 with `font-display: swap`. Two preloads per store (Niton 44 KB, Fadenabend 33 KB), with OFL licence files in `public/fonts/`. No third-party origins, and no long tasks under 4× CPU throttling.

**7. SEO (for live mode)**
- Every page has a `<title>`, at most 65 characters. Product titles look like "Höhenlinien-Poster: Pilatus · Niton".
- With `SITE_ORIGIN` set, `og:url` is the absolute URL with a trailing slash (`https://niton.pages.dev/products/hoehenlinien-pilatus/`). The canonical tag uses the same value (`buildSeo`) and is emitted only outside preview (`Base.astro:66`). `og:title`, `og:description`, `og:type` (product/website), `og:locale de_CH`, `og:site_name` and `twitter:card` are present. Product pages have `og:image`.
- `sitemap.xml` is empty in preview (by design). The paths it lists in live mode were compared with the built pages: all exist for both stores. Fadenabend leaves out its collections (QA-07). Neither store has a `robots.txt`, which only matters at the Cloudflare root once a store is live.
- JSON-LD Product has no ratings and no offers in preview. Live offers are correct (see section 4).

## Not tested / limitations

- No real Lighthouse or axe run (not installed). The perf numbers are an approximation with applied throttling. The accessibility checks are my own static rules plus a keyboard walk, with no screen reader.
- Cross-tab sync (`storage` event), the in-memory fallback when localStorage is blocked, and the provider checkout paths (Stripe/PayPal) were not exercised. Preview has no checkout.
- The Niton poster images were being regenerated while I worked. I checked dimensions, alt text and loading only, not what they show.
- Screenshots are in my scratchpad only (not committed). Both stores were rendered in the dark colour scheme there, because headless Chrome followed the system setting. The light scheme was checked through contrast math.

## Re-check at `95262db` (security hardening S1, S2, S9 and others)

The security commit changed `cart-math.js` (it now sanitises stored `url`/`image` and looks up only the catalog's own properties), `checkout-catalog.js`, `checkout/index.js`, `markdown.js`, the legal texts and Niton's `cart-page.js`. I rebuilt the site (Pages prefix) with a clean working tree at `95262db` and re-ran the checks:

- Build and post-build checks: pass for both stores. `npm test` 90/90. `npm run validate`: 0 errors.
- `tools/check-links.mjs`: 0 problems (Niton 1,268 URLs, Fadenabend 1,016).
- `tools/audit-html.mjs`: the same findings as before (only Nits and the known false-positive "Check" hits).
- `tools/image-check.mjs`: 0 problems.
- `tools/browser-test.mjs`: 108 passed, 7 failed. These are the same 7 failures (QA-01, QA-03, QA-04, QA-09), so the hardening introduced no regression in the cart flows, and none of the findings was fixed by it.
- The cited line numbers were re-checked against `95262db`.

## Re-running the tools

```sh
cd Dropshipping
SITE_ORIGIN=https://numaborelli.github.io BASE_PREFIX=/Claude-Cloud npm run build   # Git Bash: prefix MSYS_NO_PATHCONV=1
cp -r _site /tmp/qa-site                         # private copy: other agents rebuild _site/
node research/qa/tools/check-links.mjs /tmp/qa-site/niton --base /Claude-Cloud/niton/ --origin https://numaborelli.github.io
node research/qa/tools/audit-html.mjs  /tmp/qa-site/niton --slug niton --base /Claude-Cloud/niton/
node research/qa/tools/image-check.mjs /tmp/qa-site/niton --base /Claude-Cloud/niton/
node research/qa/tools/contrast.mjs    stores/niton
node research/qa/tools/browser-test.mjs --site /tmp/qa-site [--shots dir] [--json out.json]
node research/qa/tools/perf.mjs        --site /tmp/qa-site --runs 3
```

| Tool | What it does |
|---|---|
| `tools/html.mjs` | Minimal HTML parser (no dependencies) used by the static tools |
| `tools/check-links.mjs` | Links and assets of one built store at any base, including JSON, CSS, sitemap and bundle literals |
| `tools/audit-html.mjs` | SEO, headings, alt text, labels, names, prices against the catalog, forbidden claims, English leftovers, page weight |
| `tools/image-check.mjs` | Image pixel size, bytes, aspect ratio of `width`/`height`, `srcset` descriptors (uses `sharp`) |
| `tools/contrast.mjs` | WCAG ratios of the token pairs, light and dark, plus rules that set both colour and background |
| `tools/cdp.mjs` | Tiny DevTools-protocol driver for the installed Chrome or Edge (headless, throw-away profile) |
| `tools/static-server.mjs` | Serves a copy of `_site/` under its base prefix |
| `tools/browser-test.mjs` | Cart, variants, add-ons, storage, import notice, checkout gate, keyboard, overflow at 375 and 320 px, page weight |
| `tools/perf.mjs` | FCP, LCP, CLS and long tasks under Lighthouse-like mobile throttling |
