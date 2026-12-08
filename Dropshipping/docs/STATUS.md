# System status

The status values below follow the brief's distinction. The coordinator updates this file whenever a workstream finishes.

| Status | Meaning |
|---|---|
| implemented | The code exists. |
| tested | Its behavior was verified locally (build, run, automated or manual check). |
| deployed | It is live on GitHub Pages and verified at its URL. |
| awaiting configuration | The code is ready but needs a setting, account or secret. |
| needs manual approval | It needs the owner to act or approve. |
| blocked (free tier) | It cannot be done at CHF 0; an alternative or limitation is documented. |

## Components

| Component | Status | Notes |
|---|---|---|
| Coordination docs and architecture contract | implemented | `docs/` |
| Market and product research | implemented | `research/market/`; 15 niches, 45 products; cross-review adopted (D8): two stores, map art first |
| Supplier research | implemented | `research/suppliers/`; CJdropshipping (physical) and Gelato (print-on-demand, CH production) |
| Legal, compliance and payments research | implemented | `research/legal/`; decision D7 |
| Infrastructure research | implemented | `research/infrastructure/`; decision D6 |
| Marketing research | implemented | `research/marketing/` |
| Dashboard | implemented, tested locally by its agent | `apps/dashboard/`; not deployed (needs the deploy workflow plus GitHub Pages enabled); local builds need Node ≥ 22.23.4 |
| Commerce core, store template, build, CI | implemented, tested (182 tests; CI build passes) | not deployed: GitHub Pages not enabled yet. Shipping-included legal wording done. Security hardening applied: checkout modes with separate test and live keys, cart sanitising, SHA-pinned actions, staging built without operator data |
| Brand identities | implemented | Fadenabend and Niton; the reading brand is parked (D8) |
| Map-art poster generator | implemented, tested locally | `products/map-art/`: 9 designs, 18 byte-reproducible print files, sidecars, catalog hints, store export (`export-web`), animations for 5 designs. Until the Swissreg check, posters show coordinates instead of place names |
| Video rendering pipeline | implemented, tested locally | `marketing/`. Niton: 12 TikTok videos rendered, every gate passes (`data/content/niton.json`). Posting is manual (task niton-first-posts) |
| Store: Fadenabend | implemented, tested locally (preview mode, QA wave 3 fixed) | launch #2. Content-Security-Policy active. German kit instructions are a pre-launch task (kit-instructions). Not deployed |
| Store: Niton | implemented, tested locally (preview mode, QA wave 3 fixed) | launch #1. 6 posters; catalog facts come from the generator sidecars; shipping included. Content-Security-Policy active; product-page LCP about 1.5 s on throttled mobile. Not deployed |
| Security review | implemented (`research/security/`) | no Critical or High findings. Fixed: S1, S2, S4–S7, S9–S14, S16–S19. S8 follows when analytics is enabled. Owner tasks (S3, S15, key and token scoping) are in `data/tasks.json` |
| QA (functional, mobile, performance) | implemented (`research/qa/`, reusable tools) | both stores: QA-01 to QA-21 fixed or decided; 115 of 115 browser checks pass. Re-run with `research/qa/tools/` |
| Order pipeline (`workers/orders`, D9) | implemented, unit-tested (46 tests), not deployed | Stripe webhook → order store without customer contact data → Gelato draft for the owner to confirm; signed print-file links; tracking sync. Not run against the live APIs. The Gelato product UIDs are still empty (task gelato-product-uids). Setup steps: `docs/LAUNCH.md` phase 3 |
| Checkout / payments | needs manual approval | the owner opens the Stripe account; the Worker-based checkout is implemented and unit-tested, not yet run against Stripe (D7) |
| Supplier accounts and orders | needs manual approval | the owner opens the accounts; sample orders cost money |
| TikTok posting | needs manual approval | TikTok's API cannot post publicly without an audit; the system prepares ready-to-post packages |
| Analytics | awaiting configuration | GoatCounter account (owner) |
| Live hosting for stores | awaiting configuration | Cloudflare account (owner); GitHub Pages terms prohibit e-commerce |
