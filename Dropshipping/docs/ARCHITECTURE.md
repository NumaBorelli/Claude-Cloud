# Architecture — the contract every agent builds against

This file is authoritative. If you need to deviate, say so in your final report; do not silently diverge.

## Hard constraints (apply to every file, every agent)

1. **CHF 0.** No paid service, trial, API credit, domain, plugin or ad spend. Free tiers only after checking that they need no card and never auto-upgrade.
2. **The repository is public** (`github.com/NumaBorelli/Claude-Cloud`). Never commit secrets, tokens, personal names, addresses, emails or phone numbers. Operator identity is injected at build time from a GitHub secret (`OPERATOR_JSON`) and is never stored in the repo.
3. **Commitments need the owner's explicit authorization.** No agent creates accounts, accepts terms, signs up for anything, buys anything, contacts suppliers or customers, or makes any commitment on its own. Such steps are written to `data/tasks.json` with `requires_authorization: true`, and the owner either does them or approves them.
4. **No fabrication.** No invented reviews, testimonials, customer counts, sales, "was" prices, scarcity timers, stock levels, delivery promises or research numbers. Every market claim in `data/` or `research/` carries a source URL and access date. Estimates are labelled as estimates.
5. **Preview mode by default.** A store is `preview` until a real operator identity, a configured checkout and legal pages exist. Preview stores show a visible "Preview: not accepting orders yet" banner, emit `<meta name="robots" content="noindex">`, and disable checkout. The build fails if a store is marked `live` without these.

## Repository layout (all paths relative to `Dropshipping/`)

| Path | What | Owner |
|---|---|---|
| `package.json` | npm workspaces root (`packages/*`, `stores/*`, `apps/*`) | platform |
| `data/niches.json` | niche research database | market-research |
| `data/products.json` | product research database (candidates, scores, evidence, supplier offers) | market-research, then supplier agent |
| `data/suppliers.json` | supplier platforms and their terms | supplier-research |
| `data/stores.json` | store registry | coordinator |
| `data/tasks.json` | pending actions, including steps that need the owner | coordinator |
| `data/catalog/<slug>.json` | the live catalog of one store (listings, prices, copy, images) | that store's agent |
| `data/content/<slug>.json` | marketing concepts, scripts and the posting queue of one store | creative |
| `data/metrics/*.json` | measured data only (health checks, analytics exports) | automation scripts |
| `schemas/*.schema.json` | JSON Schemas for everything in `data/` | platform |
| `packages/commerce/` | shared commerce core, `@portfolio/commerce` | platform |
| `stores/_template/` | complete reference store | platform |
| `stores/<slug>/` | one Astro site per store, its own design | that store's agent |
| `apps/dashboard/` | management dashboard | dashboard |
| `marketing/` | video and image pipeline; rendered output in `marketing/out/` (git-ignored) | creative |
| `brands/<niche-id>/` | brand identity kit of one store: BRAND.md, tokens, logo SVGs, self-hosted fonts and their licenses | that store's brand agent |
| `products/map-art/` | generator for original map-art poster designs from open geodata; print files in `products/map-art/out/` (git-ignored) | map-art agent |
| `research/reviews/` | independent cross-reviews of decisions | reviewer agents |
| `scripts/` | build, validate, new-store, health-check | platform |
| `research/` | research reports in Markdown, with sources | per report |
| `docs/` | architecture, coordination, decisions, status | coordinator |
| `../.github/workflows/` | CI/CD at the repository root (one level above `Dropshipping/`) | platform |

## Stack

- **Static sites:** Astro 7 (MIT), one Astro project per store plus one for the dashboard. All sites share the hoisted root `node_modules`. No server is needed for browsing or for the cart.
- **Hosting:** GitHub Pages, deployed by GitHub Actions (free and unlimited for public repositories).
  - Origin: `https://numaborelli.github.io`, base prefix `/Claude-Cloud`
  - Store URL: `/Claude-Cloud/<slug>/`
  - Dashboard: `/Claude-Cloud/dashboard/`
  - Root `/Claude-Cloud/`: a minimal page with `noindex`
- **Base paths:** every site reads `SITE_ORIGIN` and `BASE_PREFIX` from the environment (both default to empty for local dev). Never hard-code `/Claude-Cloud`. Every internal link and asset goes through the base path.
- **Database:** JSON files in `data/`, versioned in git and validated against `schemas/` in CI. This can move to Cloudflare D1 later if write-heavy workloads appear.
- **Automation:** GitHub Actions (`deploy`, `monitor` on cron, `validate` on PR). Predictable recurring work is plain scripts. Reasoning work (research refresh, content ideas) runs Claude through the existing subscription only, never through a billed API key.
- **Orders (D9):** `workers/checkout` creates the Stripe Checkout Session, with prices from the server-side catalog and the order lines in its metadata. `workers/orders` receives the Stripe webhook, keeps the order state in D1 without customer contact data, and creates a Gelato draft order. The owner confirms each draft in Gelato. Print files are served to Gelato through signed, expiring links. Catalog items map to supplier products through their `fulfilment` block, which generates `workers/orders/src/fulfilment-map.js`.
- **Video:** ffmpeg (installed locally, and present on GitHub `ubuntu-latest` runners). Render in CI and do not commit large binaries (keep files under 5 MB in git).

## Data shapes

The `schemas/` folder becomes authoritative once the platform agent writes it. Until then, use these shapes. Every top-level file has `"updated": "YYYY-MM-DD"`.

### `data/niches.json`
```json
{ "updated": "2026-12-08",
  "niches": [{
    "id": "kebab-case", "name": "", "status": "candidate|watch|selected|rejected",
    "summary": "", "target_markets": ["CH","DE","AT"], "audience": "",
    "scores": { "demand": 1, "competition": 1, "margin": 1, "organic_marketing": 1,
                "shipping_feasibility": 1, "risk": 1, "longevity": 1 },
    "score_total": 0,
    "evidence": [{ "claim": "", "source": "https://…", "accessed": "2026-12-08" }],
    "risks": [""], "decision_notes": "" }] }
```
Every score is 1–5 where 5 is best. For `competition`, 5 means low competition; for `risk`, 5 means low risk.

### `data/products.json`
```json
{ "updated": "2026-12-08",
  "products": [{
    "id": "kebab-case", "name": "", "niche": "<niche id>", "store": null,
    "status": "candidate|shortlisted|selected|listed|rejected|retired",
    "summary": "", "why": "",
    "target_price": { "amount": 0, "currency": "CHF" },
    "est_unit_cost": { "product": 0, "shipping": 0, "currency": "USD", "basis": "where the number came from" },
    "est_gross_margin_pct": 0,
    "scores": { "demand": 1, "competition": 1, "margin": 1, "organic_marketing": 1,
                "shipping_feasibility": 1, "risk": 1, "longevity": 1 },
    "evidence": [{ "claim": "", "source": "https://…", "accessed": "2026-12-08" }],
    "risks": [""],
    "supplier_offers": [{ "supplier": "<supplier id>", "url": "", "price": 0, "currency": "USD",
                          "shipping_cost": 0, "shipping_days": "10-18", "ships_to": ["CH"],
                          "rating": null, "orders": null, "checked": "2026-12-08", "notes": "" }],
    "rejection_reason": null }] }
```

### `data/suppliers.json`
```json
{ "updated": "2026-12-08",
  "suppliers": [{
    "id": "kebab-case", "name": "", "type": "marketplace|dropship-agent|wholesale|print-on-demand",
    "url": "", "cost_model": "", "free_to_use": true, "card_required": false,
    "min_age": null, "account_needed_for": [""], "api": { "available": false, "free": false, "notes": "" },
    "ships_to_ch": true, "typical_days_to_ch": "", "tracking": "", "returns": "",
    "reliability_notes": "", "risks": [""], "verdict": "recommended|usable|avoid",
    "evidence": [{ "claim": "", "source": "", "accessed": "" }] }] }
```

### `data/stores.json`
```json
{ "updated": "2026-12-08",
  "stores": [{
    "slug": "kebab-case", "name": "", "niche": "<niche id>",
    "status": "planned|building|preview|live|paused|retired",
    "tagline": "", "markets": ["CH"], "currency": "CHF", "languages": ["en"],
    "path": "stores/<slug>", "url": null,
    "checkout": { "provider": "none", "status": "awaiting-configuration" },
    "analytics": { "provider": "none" },
    "created": "2026-12-08", "notes": "" }] }
```

### `data/catalog/<slug>.json`
```json
{ "updated": "2026-12-08", "store": "<slug>",
  "items": [{
    "id": "kebab-case", "research_id": "<products.json id>", "status": "draft|listed|hidden",
    "title": "", "subtitle": "", "price": { "amount": 0, "currency": "CHF" },
    "compare_at": null,
    "summary": "", "description_md": "", "benefits": [""], "specs": { "Material": "" },
    "variants": [{ "id": "", "label": "", "price": null }],
    "images": [{ "src": "", "alt": "", "kind": "product|lifestyle|illustration",
                 "depicts_product": false,
                 "credit": "", "license": "", "source": "" }],
    "shipping": { "estimate_days": "", "ships_from": "", "basis": "" },
    "fulfilment": { "supplier": "gelato|manual", "product_uid": null, "print_file": "",
                    "variants": { "<variant-id>": { "product_uid": null, "print_file": "" } } },
    "faq": [{ "q": "", "a": "" }], "tags": [""] }] }
```
`compare_at` stays `null` unless the item really sold at that price for a meaningful period. Fake reference prices are illegal under the Swiss Price Indication Ordinance (PBV). An image of `kind: "product"` must show the actual item sold, normally a supplier image used with permission. Until such images exist, use `illustration` or `lifestyle` and say so honestly. The optional `depicts_product: true` marks an image that is an exact digital view of the item sold, for example the flat render of the actual print file of a print-on-demand poster. It is never used for mockups or kit illustrations. Product JSON-LD includes only images with `kind: "product"` or `depicts_product: true`.

### `data/content/<slug>.json`
```json
{ "updated": "2026-12-08", "store": "<slug>",
  "concepts": [{
    "id": "", "catalog_item": "<catalog id>", "platform": "tiktok", "format": "",
    "hook": "", "angle": "", "script": [{ "t": 0.0, "dur": 2.0, "text": "", "visual": "" }],
    "caption": "", "hashtags": [""], "cta_url": "", "sound_note": "",
    "status": "idea|scripted|rendered|ready-to-post|posted|retired",
    "asset": null, "posted": null, "metrics": null, "variant_of": null }] }
```

### `data/tasks.json`
```json
{ "updated": "2026-12-08",
  "tasks": [{
    "id": "kebab-case", "title": "", "area": "infra|legal|payments|supplier|marketing|store|research",
    "status": "open|in-progress|blocked|done", "requires_human": true, "requires_authorization": false,
    "why": "", "how": "", "blocks": [""] }] }
```

### `data/metrics/health.json`
```json
{ "checked_at": "ISO-8601", "results": [{ "target": "<slug|dashboard>", "url": "", "status": 200,
  "ok": true, "ms": 0, "checks": [{ "name": "", "ok": true }] }] }
```

## Commerce core (`@portfolio/commerce`)

| Module | Runs where | Contract |
|---|---|---|
| `data` | build time | `loadStore(slug)`, `loadCatalog(slug)`, `loadProducts()`, `formatPrice(amount, currency, locale)`, `isPreview(store)` |
| `cart` | browser | per-store `localStorage` cart: `add`, `remove`, `setQty`, `items`, `count`, `subtotal`, `clear`, plus a `cart:change` event. No cookies. |
| `checkout` | browser | provider adapters selected by `stores.json → checkout.provider`. `none` (default) shows an honest "not accepting orders yet" panel. Other providers need only public identifiers (no secrets in the browser). Until a provider is tested end-to-end it is reported as "implemented, untested". |
| `analytics` | browser | adapters with `none` as default. Cookieless only; nothing loads before the store has an analytics provider configured. |
| `legal` | build time | renders Impressum, privacy, terms, shipping and returns from templates plus store config plus `OPERATOR_JSON`. Missing operator data renders clearly marked placeholders and forces preview mode. |
| `seo` | build time | title, description, canonical, Open Graph, JSON-LD `Product` (no `aggregateRating` unless real reviews exist). |

Stores own their entire visual design and markup. The core supplies logic and data, never the look.

## Store requirements (from the brief)

Every store has these pages: home, shop/collection, product detail, cart, search (client-side), about, contact, FAQ, shipping, returns and refunds, privacy, terms, Impressum, and 404.

They must also be mobile-first, give an honest trust section (real policies, real shipping ranges, secure-payment badges only once payments exist), and score Lighthouse ≥ 90 for performance and accessibility on mobile.

Fonts are self-hosted, under the OFL or another open license, with the license file included. Google Fonts are not loaded from the CDN (privacy).
