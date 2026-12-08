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
| Market and product research | implemented | `research/market/`; 15 niches, 45 products, 3 stores recommended; independent cross-review running |
| Supplier research | implemented | `research/suppliers/`; CJdropshipping (physical) and Gelato (print-on-demand, CH production) |
| Legal, compliance and payments research | implemented | `research/legal/`; decision D7 |
| Infrastructure research | implemented | `research/infrastructure/`; decision D6 |
| Marketing research | implemented | `research/marketing/` |
| Dashboard | implemented, tested locally by its agent | `apps/dashboard/`; not deployed (needs the deploy workflow plus GitHub Pages enabled); local builds need Node ≥ 22.23.4 |
| Commerce core, store template, build, CI | implemented, tested (75 tests; CI build passes) | not deployed: GitHub Pages not enabled yet. Unfinished follow-up: shipping-included legal wording |
| Brand identities | implemented | Fadenabend and Niton; the reading brand is parked (D8) |
| Map-art poster generator | in progress (stopped at usage limit, uncommitted) | `products/map-art/` |
| Video rendering pipeline | implemented, tested locally | `marketing/` |
| Store: Fadenabend | implemented, tested locally (preview mode) | not deployed; launch #2 |
| Store: Niton | in progress (stopped at usage limit, uncommitted) | launch #1 |
| Security review | not started | stopped at usage limit |
| Checkout / payments | needs manual approval | Stripe account opened by the owner; Worker-based checkout is planned (D7) |
| Supplier accounts and orders | needs manual approval | the owner opens the accounts; sample orders cost money |
| TikTok posting | needs manual approval | TikTok's API cannot post publicly without an audit; the system prepares ready-to-post packages |
| Analytics | awaiting configuration | GoatCounter account (owner) |
| Live hosting for stores | awaiting configuration | Cloudflare account (owner); GitHub Pages terms prohibit e-commerce |
