# Niton (stores/niton)

Store for the niche `swiss-map-art-pod`: original contour, lake-depth and relief posters
made from swisstopo open data, printed on demand. It is launch store #1 (decision D8). Forked from
`stores/_template`, built on `@portfolio/commerce`. Brand kit: `brands/swiss-map-art-pod/`
(BRAND.md is the source for voice, colours, type and the poster rules). Posters:
`products/map-art/`. Catalog: `data/catalog/niton.json`. Store entry and policies: `data/stores.json`.

## What this fork changes

| Area | Change |
|---|---|
| Tokens and fonts | `src/styles/tokens.css` holds the brand tokens (light and dark). Barlow and DM Mono are self-hosted in `public/fonts/` with their OFL licences |
| Logo and favicon | `src/components/Logo.astro`: the brand kit's SVG wordmark (`public/brand/`), inverse in dark mode. `public/favicon.svg` |
| Copy | German, addressed as "Du" (`src/lib/i18n.js`, plus copy in the pages). Legal pages use "Sie" (core) |
| Prices | `policies.shipping_fee` is 0, so "Versand inklusive" appears everywhere. There is never a VAT note (the operator is not VAT-registered). Formats 50 × 70 cm (lead) and 30 × 40 cm |
| Collections | By style: `motive/gipfel`, `motive/seen`, `motive/relief`. By region: `regionen/<slug>`. Membership comes from catalog tags (`src/lib/collections.js`). A region page exists only when it has a listed poster |
| Product page | Format and colour radio groups choose one flat catalog variant (`src/scripts/product.js`). The gallery switches per colourway. Then come the poster on its wall (`PosterView`), a 1:1 detail crop, a true-scale size comparison with A4 (`SizeDiagram`), the measured motif facts (`motif`), print specs, and the data credit |
| Images | Digital views of the real print file (`kind: "illustration"`, captioned as such), never room mockups |

## Poster images

`public/images/posters/<id>.webp`, `<id>-card.webp` and `<id>-detail.webp` are written by the map-art generator:

```sh
cd products/map-art
.venv/Scripts/python generate.py all --only <design-id>          # print files + sidecars
.venv/Scripts/python generate.py hints                           # catalog-hints.json
.venv/Scripts/python generate.py export-web --dest ../../stores/niton/public/images/posters --only <design-id>
```

After a re-render, take the motif facts in the catalog (frame, scale, coordinates, depth, contour interval) from
`products/map-art/catalog-hints.json`. Every number on the page must match the print file.

**Trademark rule (brand kit, task `trademark-check`).**
- Until a place name passes the Swissreg check, the poster face shows coordinates instead of the name.
- Catalog titles use the name descriptively, generic noun first ("Höhenlinien-Poster: Pilatus").
- The store stays in preview until the check is done.

## Where things are

| What | Where |
|---|---|
| Slug | `store.config.mjs` (the only place) |
| Design tokens (colours, type, spacing, radii, shadows) | `src/styles/tokens.css`: the ONE file to re-brand |
| Base styles and shared UI classes | `src/styles/global.css` (tokens only) |
| Build-time context (store, catalog, preview gate, URLs, i18n) | `src/lib/site.js` |
| UI strings (de, en) | `src/lib/i18n.js` |
| Components (each with its own scoped styles) | `src/components/` |
| Browser islands (vanilla JS) | `src/scripts/` |
| Pages | `src/pages/` |

## Rules a fork must keep

- `PreviewBanner` and the `robots` meta stay. Preview mode is decided by the core (`previewGate`), not by the store.
- Every internal link and asset goes through `url()` / `assetPath()` from `src/lib/site.js`. Never hard-code `/Claude-Cloud` or `/`.
- Images are local files under `public/` (no hotlinking). Use `kind: "product"` only for real photos of the item sold.
- No invented reviews, ratings, stock levels, countdowns or "was" prices (`compare_at` stays `null`).
- Fonts are self-hosted under `public/fonts/` with their licence file. No font CDNs.
- No UI framework. Interactive parts are small vanilla islands in `src/scripts/`.
- No third-party scripts except the configured analytics provider. The cart page keeps the import-charges notice (`data-import-notice`).
- `npm run build` in the root runs post-build checks (`scripts/lib/site-checks.mjs`) that fail the build if these rules are broken: banner and noindex on every preview page, no legal placeholder or banner on a live store, no ratings in JSON-LD, no foreign scripts, import notice present.

## Checkout

Card data is never entered on our pages: every provider redirects to a page hosted by the payment provider. Set `checkout` in `data/stores.json`; details in `packages/commerce/src/checkout/types.js`.

| Provider | Use | Status |
|---|---|---|
| `none` | default; cart works, ordering is off | done |
| `stripe-checkout` | primary: multi-item cart; the Worker in `workers/checkout/` prices the lines server-side from `<base>checkout-catalog.json` | implemented, untested |
| `stripe-payment-links` | fallback: one product per order | implemented, untested |
| `paypal-standard-cart` | **deprecated**, blocked for live stores (browser-set amounts) | deprecated |

A store goes live only with `checkout.status: "tested"` (a real end-to-end test purchase by the owner). `test_mode: true` enables checkout in a preview build for sandbox tests.

## Environment

`SITE_ORIGIN`, `BASE_PREFIX` (base = `BASE_PREFIX/<slug>/`), `STORE_BASE` (override, e.g. `/` on Cloudflare Pages),
`OPERATOR_JSON` (secret; without it the legal pages show placeholders and the store stays in preview),
`FORCE_PREVIEW=1`.

Local development: `npm run dev --workspace stores/niton` from the project root (Node >= 22.23.4, as required by Astro 7.4).
