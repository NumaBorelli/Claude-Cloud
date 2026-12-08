# Fadenabend (stores/fadenabend)

Store for the niche `adult-slow-craft-kits`: punch-needle and embroidery kits for
adults plus the "Leseabend" reading collection. Forked from `stores/_template`,
built on `@portfolio/commerce`. Brand kit: `brands/adult-slow-craft-kits/`
(BRAND.md is the source for voice, colours, type and the running-stitch device).
Catalog: `data/catalog/fadenabend.json`. Store entry and policies: `data/stores.json`.

## What this fork changes

| Area | Change |
|---|---|
| Tokens and fonts | `src/styles/tokens.css` = the brand tokens (Leinen light, Abend dark); Bricolage Grotesque 800 and Atkinson Hyperlegible Next, self-hosted in `public/fonts/` with their OFL licences |
| Logo and favicon | `src/components/Logo.astro` (inline wordmark, follows the colour scheme); `public/favicon.svg` = hoop mark |
| Copy | German in "Du" (`src/lib/i18n.js`, page copy in the pages). Legal pages stay in "Sie" (core) |
| Prices | "Versand inklusive" everywhere, never a VAT note. `site.js` fails the build if `policies.shipping_fee` is above 0 |
| Collections | Catalog tags "Punch Needle", "Sticken", "Leseabend" = `collections` in `site.js`; pages `shop/<slug>/`; `shop/` groups all items by collection |
| Product page | skill level from `specs.Niveau` (hoops), "Auf einen Blick" from `specs`, safety box from `specs.Sicherheit`, delivery line from `shipping.basis` while no measured `estimate_days` exists |
| Images | own illustrations (`kind: "illustration"`). The catalog lists 1080x1350 PNGs (video renderer, Open Graph); the site shows the SVG next to each PNG (`vectorTwin` in `site.js`) |

## Illustrations

```sh
node stores/fadenabend/tools/illustrations.mjs   # draws public/images/illustrations/*.svg
node stores/fadenabend/tools/export-png.mjs      # 1080x1350 PNG next to each SVG (headless Chrome)
```

They show what a set is planned to contain. Replace them with real photos of the
sampled kits (`kind: "product"`) once samples exist; keep the alt texts honest.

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

Local development: `npm run dev --workspace stores/fadenabend` from the project root (Node >= 22.23.4, as required by Astro 7.4).
