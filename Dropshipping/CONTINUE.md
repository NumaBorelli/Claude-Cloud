# Continue here

Handoff notes for the next session (coordinator or agents). Last updated **2026-12-08**, after commit `44b4454`.

Read this file first, then:
- `docs/STATUS.md`: the status of each component;
- `docs/LAUNCH.md`: the owner's steps in order; `docs/OWNER-PLAN.md` is the detailed version the owner follows;
- `data/tasks.json`: every open task, also shown on the dashboard.

The rules in `docs/COORDINATION.md` and `docs/ARCHITECTURE.md` still apply:
- CHF 0, no paid services.
- The repo is public: no secrets and no personal data.
- No accounts, purchases or contact with suppliers or customers by agents.
- No fabricated facts, reviews or prices.
- Subagents do not commit; the coordinator commits and pushes to `main`.

## Where things stand

- **Both stores are built and in preview mode** (banner, noindex, checkout disabled), at `status: "building"`. Niton (map-art posters) launches first; Fadenabend (craft kits) not before March 2027 (D8).
- **Everything an agent can do without the owner is done.** All 24 open tasks in `data/tasks.json` need the owner.
- **CI is green except "Deploy to GitHub Pages".** That job fails on purpose until the owner enables Pages (`enable-github-pages`). Validation, tests and the build pass.
- **182 tests pass** (`npm test`). `npm run validate` is clean, and `npm run build:template` and `npm run check-links` pass.

## Finished in the session of 2026-12-08

| Commit | What |
|---|---|
| `d1b9bbf` | Map-art generator finished. Niton store: coordinate titles until the trademark check, `export-web`, catalog facts taken from the generator sidecars |
| `b583634` | Legal texts: "shipping included" wording when `shipping_fee` is 0 |
| `630ea19`, `95262db` | Security review (`research/security/`). Fixed S1, S2, S4–S6, S9–S14, S16, S18 and S19 |
| `09127c3` | QA review (`research/qa/`) with reusable test tools; task `kit-instructions` |
| `6f49542`, `655fb38` | Niton content: 12 TikTok videos (all gates pass) and 6 Pinterest pins (`data/content/niton.json`). Print files are byte-reproducible. Lake sidecars no longer contain NaN. CI renders TikTok concepts only |
| `b451997` | The cart drawer re-prices from `checkout-catalog.json`. The root 404 is bilingual. `depicts_product` flag: Niton poster renders appear in Product JSON-LD |
| `1a695a1` | All QA findings fixed (QA-01 mobile overflow; Niton product-page LCP 3 s → 1.5 s). CSP in all three stores (S7). S17 fixed |
| `7d04b69`, `e1918f3` | Dev server returns 400 on bad URLs. `validate-data` reports checkout problems. Shared CSP analytics origins. Renderer: caption-box alpha per brand (Niton 0.70), no-break spaces, relative CTA links. Legal and 404 meta descriptions |
| `cbbc656` | Pins p4–p6 (`marketing/niton_pins.py`). Relief animation. Captions give the contour interval per poster size |
| `44b4454` | **Order pipeline (D9)** in `workers/orders` (Stripe webhook → D1 → Gelato draft, the owner confirms). Privacy text for the order service. Catalog intervals per size. `docs/LAUNCH.md`. Tasks `orders-worker-setup`, `gelato-sandbox`, `gelato-product-uids` |

Decisions made in this session: D9 (order pipeline); QA-20 (`depicts_product` for exact print-file renders); QA-21 (legal texts keep the formal "Sie").

## 1. Waiting on the owner (in this order; details in `docs/LAUNCH.md`)

1. **Housekeeping:**
   - `github-safety-settings`
   - `private-commit-email`: the owner's personal email is in the public commit history. Rewriting the history is the owner's decision only.
   - `enable-github-pages`
2. **Legal basis:**
   - `ahv-self-employed`
   - `bookkeeping-tax`
   - `business-mailbox`
   - `operator-identity`: the `OPERATOR_JSON` secret
   - `trademark-check`
   - `swisstopo-confirmation` (optional)
3. **Accounts:**
   - `cloudflare-account`
   - `payment-provider-account` (Stripe)
   - `supplier-account` (Gelato first)
   - `goatcounter-uptimerobot`
   - `tiktok-accounts` (plus Pinterest)
4. **Order handling:**
   - `orders-worker-setup`
   - `gelato-sandbox`
   - `gelato-product-uids`
5. **Costs money:**
   - `sample-orders`: one Gelato test print, about CHF 15–30
   - `test-purchase`: Stripe test mode, then one real purchase that is refunded
6. **Marketing:** `niton-first-posts`. Watch the 10 first videos, pick music in the app, switch on the "Your brand" disclosure.
7. **Later:**
   - `protect-main-branch`, then `scheduled-research`
   - Fadenabend: `kit-instructions` and the CJ part of `supplier-account`
   - `eu-expansion-decision`, after 8 weeks of data

## 2. What the coordinator does when the owner reports back

| Owner reports | Coordinator does |
|---|---|
| Gelato prices, shipping cost and production country per size | Check each size against its limit: product plus shipping including VAT must stay at or below CHF 20.13 (30×40) and CHF 31.95 (50×70). List only the sizes that pass. Fill in the Niton `policies`: `ships_from`, `processing_days` and `delivery_days`, allowing for the owner's review delay before production; the return fields are still null too. Then validate |
| Gelato product UIDs (from `find-gelato-product-uids.mjs`) | Fill in `fulfilment.product_uid` for each variant in `data/catalog/niton.json` (matte poster, the right size). Run `node workers/orders/scripts/build-fulfilment-map.mjs`, then `npm test` |
| D1 and KV ids | Put them into `workers/orders/wrangler.toml`. They are identifiers, not secrets. Commit |
| Cloudflare is ready | Set Niton's live URL in `data/stores.json` once it is really live. The Cloudflare deploy job builds the store |
| Stripe and the checkout Worker URL | Niton `checkout`: provider `stripe-checkout`, the `endpoint`, `test_mode: true` for the test purchase, and `order_service: "orders-worker"` (already set). Deploy the checkout Worker together with or before `workers/orders`, otherwise orders end as `lines_missing` |
| Trademark results | Names that are cleared may appear on poster faces and in titles. Set `swissreg_cleared: true` for those designs in `products/map-art/presets/designs.json`, re-render, run `export-web`, refresh the catalog from `catalog-hints.json` and re-render the videos. Held names stay as coordinates. Matterhorn stays on hold |
| GoatCounter code | Configure analytics in `data/stores.json`. Do S8 (self-host the script or use SRI) and update the privacy text |
| Test purchase passed | Record the results under "Unverified" below. Set `checkout.status: "tested"`. The owner confirms launch-gate sections 1–3 in writing, then the coordinator sets `status: "live"`. The build enforces the gate |
| Store is live | Set the absolute `cta_url` and `cta_text: "Link in der Bio"` in `data/content/niton.json`, then re-render the unposted videos. Pins can be posted. Request TWINT after the first live order |
| Samples received | Replace the "noch nicht bemustert" notes. Real photos may become `kind: "product"` images |

## 3. Agent work still open (does not need the owner)

None of these block the launch.
- **validate-data** (platform): fail when a listed variant of a `stripe-checkout` store has no `fulfilment` entry. Today only a test in `workers/orders` checks this, and only for Niton.
- **Colourway variants** (store): when the `-alpengluehen` designs are listed, add their `fulfilment` entries and rebuild the fulfilment map.
- **Order retention** (legal): decide `ORDER_RETENTION_DAYS` (Swiss record keeping). Confirm Gelato's processor role (Data Processing Terms) and its legal name (Gelato ASA, Oslo).
- **Generator** (`products/map-art`):
  - optional 9:16 animation output;
  - raw-grid and point-count frames for the idea `niton-idea-data-to-poster-process`.
- **Niton product pages** (store, optional): show the animations from `products/map-art/previews/anim/*.mp4`.
- **TikTok idea `niton-idea-niton-stone-story`:** check the GeoIV height reference on Fedlex before using it.
- **Fadenabend content:** no `data/content/fadenabend.json` yet. It needs real kit footage after the samples arrive; do not use the illustrations as product shots.
- **Fadenabend kit instructions:** an agent can draft the PDFs (DE/FR/IT safety notes as PrSV requires) once the real kit contents are known.
- **`scripts/check-stripe-prices.mjs`** (checkout agent suggestion, not looked at yet): check which Stripe key it uses. It should use the restricted test key unless it is checking live prices.
- **Trademark search:** round 1 (hit counts) is in `research/legal/trademark-search.md`. Round 2 (class-filtered lists) is waiting on the owner.
- **Re-run QA** after larger store changes: `research/qa/tools/` (see "How to re-run" in `research/qa/README.md`).
- **Security** (`research/security/README.md`):
  - S8: when analytics is switched on.
  - S20: accepted; always install with `npm ci` from `Dropshipping/`.
  - S3 and S15: owner tasks.

## 4. Unverified; confirm with the first Gelato sandbox order

Full list in `workers/orders/README.md`, "Unverified".
- Whether Gelato downloads the print file when the draft is created or only on confirmation. Check `file_fetches` and `first_file_fetch_at` in D1.
- Whether streaming 20–35 MB print files from KV stays within the Workers Free CPU limit. Watch for errors on `/f/`.
- The exact JSON of Gelato webhooks and order responses: where the tracking fields sit, and the search response key. The parser is tolerant.
- Whether a Gelato account without a payment method can create drafts.

## 5. Working notes and gotchas

- **Text conventions:**
  - The catalog uses a no-break space (U+00A0) between numbers and units and around "×". Match it when editing text.
  - Germanic Swiss spelling: "ss", never "ß".
  - Store copy says "du"; the legal texts say "Sie".
- **Shell:**
  - In Git Bash, multi-line `node - <<'EOF'` heredocs mangle regex backslashes. Write scripts to the scratchpad with the Write tool and run them.
  - In Git Bash, set `MSYS_NO_PATHCONV=1` when passing `--base /…/` to the QA tools.
- **GitHub:** `gh` is not authenticated. Read CI status from the public API (`https://api.github.com/repos/NumaBorelli/Claude-Cloud/actions/runs?head_sha=<sha>`).
- **Map-art generator:**
  - Python venv: `products/map-art/.venv/Scripts/python`; set `PYTHONIOENCODING=utf-8`.
  - Commands: `generate.py all`, `export-web --dest stores/niton/public/images/posters`, `hints`, `animate --only <id>`.
  - Print files in `products/map-art/out/` are git-ignored (about 1.1 GB) and byte-reproducible. The sidecar sha256 values are the regression check.
- **Videos:** `node marketing/render.mjs --store niton --concept <id>` (add `--check` for the gates only). The outputs in `marketing/out/` are git-ignored. All 12 Niton videos were re-rendered on 2026-12-08: caption alpha 0.70, corrected interval captions, content hash matches.
- **Contour intervals:** the 30×40 contour posters have double the 50×70 interval (Säntis and Eiger 20/40 m, Pilatus 10/20 m). The lake posters use 10 m in both sizes. Any new copy must give the interval per size.
- **Trademark rule:** place names only in generic-noun-first form ("Höhenlinien-Poster: Säntis"). Poster faces show coordinates until `trademark-check` clears a name.
- **Deploy order:** deploy the checkout Worker with or before the order Worker. Never reuse a test key or secret as a live one; the Workers refuse it.
- **Expected warnings:** Windows git prints CRLF warnings (`.gitattributes` uses `eol=lf`); they are harmless.
