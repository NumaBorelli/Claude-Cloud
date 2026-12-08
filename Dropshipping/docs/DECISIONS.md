# Decision log

Newest entries go at the bottom. Each entry gives the decision, the evidence behind it, the alternatives considered and when to revisit it.

## D1: GitHub Pages and GitHub Actions for hosting and automation (2026-12-08)

> **Amended by D6.** GitHub Pages' terms prohibit e-commerce sites, so live stores move to Cloudflare Pages.

- **Decision:** Deploy every store and the dashboard as static sites to GitHub Pages through GitHub Actions. Run scheduled jobs (health checks, data refresh) as Actions cron workflows.
- **Evidence:** The repository is public (checked against the GitHub API: HTTP 200 without authentication). For public repositories, Pages and standard Actions runners cost nothing and need no card. Neither depends on the owner's computer being on.
- **Alternatives:** Cloudflare Pages/Workers/D1 has a generous free tier and gives each store its own `*.pages.dev` subdomain, but needs an account that the owner creates. It remains the upgrade path once that account exists. Vercel's Hobby plan is restricted to non-commercial use (to be verified by the infra research), so it is unsuitable for stores.
- **Revisit:** when a Cloudflare account exists, or if Pages' soft limits (1 GB site, 100 GB/month bandwidth) come into view.
- **Caveats:** Scheduled workflows in public repositories are disabled after 60 days without repository activity. Whether bot commits count as activity is undocumented, so a human should check the Actions tab every ~6 weeks. Everything in the repository is public, including research data.

## D2: Astro static sites, one project per store (2026-12-08)

- **Decision:** Each store is its own Astro project under `stores/<slug>/`, so it can have a fully independent design. All stores share `@portfolio/commerce` for logic, data and legal pages, and share the root `node_modules`.
- **Why:** Static output is fast and free to host, and Astro produces near-zero JavaScript by default, which suits Lighthouse and mobile. Separate projects keep brands independent while sharing the code that matters for correctness.

## D3: Git-versioned JSON as the portfolio database (2026-12-08)

- **Decision:** All research, catalog, content, task and metrics data lives as JSON in `data/`, validated against JSON Schemas in CI.
- **Why:** It needs no server and costs nothing. Every change is reviewable and reversible through git history. The static dashboard can read it at build time, and Actions can update it.
- **Revisit:** if write frequency or concurrency (for example, many analytics events) outgrows git. Cloudflare D1 is the planned next step.

## D4: Preview mode until legal and payment prerequisites exist (2026-12-08)

- **Decision:** Stores deploy publicly in preview mode, with a visible banner, `noindex` and checkout disabled, until three things exist: a real operator identity (from `OPERATOR_JSON`, provided by the owner), a configured and tested checkout provider, and complete legal pages.
- **Why:** Payment and supplier accounts must be opened by the owner personally, and opening them creates contractual obligations, which need the owner's explicit authorization. Swiss law (UWG Art. 3 para. 1 lit. s) requires online sellers to state a clear identity and contact address. Presenting a store as able to take orders when it cannot would be dishonest.

## D5: Claude reasoning only through the existing subscription (2026-12-08)

- **Decision:** No Anthropic API key or other billed model. Recurring reasoning tasks run through Claude Code under the subscription, either as a scheduled cloud task or as the Claude Code GitHub Action with a subscription OAuth token. Both need the owner's one-time setup and count against subscription limits. Everything predictable is plain scripts.

## D6: Hosting split. Dashboard and staging on GitHub Pages, live stores on Cloudflare Pages (2026-12-08)

- **Decision:**
  - GitHub Pages (through Actions) hosts the dashboard and preview/staging builds of the stores.
  - Every store that goes live is deployed to Cloudflare Pages by Direct Upload from GitHub Actions, one project per store, each at `<slug>.pages.dev`.
  - Preview stores move to Cloudflare as soon as the account exists.
- **Evidence:** GitHub Pages' terms say it is "not intended for or allowed to be used as a free web-hosting service to run your online business, e-commerce site, or any other website that is primarily directed at either facilitating commercial transactions…". Cloudflare's free Pages plan allows commercial use: 100 projects, 500 builds/month, and static asset requests are free and unlimited. Quotes and URLs are in `research/infrastructure/free-tier-matrix.md`.
- **Consequences:**
  - Cloudflare's free-services terms forbid processing card data on the property, so checkout always redirects to the payment provider's hosted page.
  - Store builds must work with an empty base prefix.
- **Rejected:**
  - Vercel Hobby (non-commercial only).
  - Codeberg Pages (FOSS only).
  - Deno Deploy (sunset notice for April 2027).
  - Netlify free (a credit cap pauses every project at once). It stays a fallback.
- **Related choices:**
  - Analytics: GoatCounter (cookieless, no IP stored; small businesses allowed).
  - Uptime: UptimeRobot free (commercial use allowed) plus an Actions health check.
  - Recurring reasoning: Claude cloud scheduled tasks, so no token sits in the public repo.
  - Domains: provider subdomains only (no legitimate free custom domain was found).

## D7: Launch scope. Switzerland only, sole proprietorship, Stripe Checkout (2026-12-08)

- **Decision:**
  - The owner operates as an (initially unregistered) sole proprietor (*Einzelunternehmen*), with store brands as trading names.
  - Stores sell to Switzerland only at launch, with German-first legal pages.
  - Checkout is Stripe Checkout Sessions created by a free Cloudflare Worker: prices are looked up on the server, and the hosted Stripe page takes cards and wallets, plus TWINT once the store is live and approved. Stripe Payment Links are the fallback.
  - Typical orders are designed to stay at or below about CHF 62 including shipping, so no Swiss import VAT or carrier clearance fee reaches the customer. Above that, the cart shows an import-charge notice.
  - Cookieless GoatCounter needs no consent banner on CH-only stores, only a privacy-notice entry and an opt-out.
- **Evidence:** `research/legal/` (statutes quoted from fedlex; Stripe CH pricing and TWINT requirements re-checked):
  - No fixed fees anywhere: Stripe CH charges 2.9% + CHF 0.30 per Swiss card.
  - A GmbH needs CHF 20k capital.
  - Selling to the EU adds paid representatives (GPSR responsible person, GDPR Art. 27), IOSS, a statutory withdrawal right with an online withdrawal button from 19.6.2026, and consent banners.
- **Rejected:**
  - PayPal cart upload (deprecated, and prices can be tampered with).
  - Payrexx (prohibits dropshipping).
  - SumUp (not designed for delivery more than 7 days after payment).
  - wallee and Datatrans (fixed fees).
- **Revisit:** EU expansion once a CH store has proven demand. Commercial-register entry and VAT become mandatory at CHF 100k turnover.

## D8: Two stores, map art first (2026-12-08)

- **Decision:**
  1. The map-art print-on-demand store (Gelato) launches first.
  2. The craft-kit store launches second, not before about March 2027. It also hosts a reading collection: the cozy reading set, with the book sleeve and thumb page holder only as bundle parts or add-ons.
  3. There is no standalone reading store. Its parked brand kit is in `brands/reading-and-journaling-accessories/`.
  4. Two TikTok accounts, and Pinterest as a co-primary channel for map art.
- **Evidence:** independent cross-review `research/reviews/niche-review.md`.
  - **Reach:** Switzerland is only about 6% of the German-language TikTok audience, and country setting has low weight in TikTok's ranking. Swiss-motif content is the exception: it attracts Swiss viewers.
  - **Competition:** reading accessories fail the private-label test (Orell Füssli sells sleeves at CHF 19.90) and the saturation test.
  - **Map art economics:** no samples and no China transit. The 50x70 poster keeps 46% margin under stress.
  - **Craft-kit timing:** Chinese New Year (6 Feb 2027) disrupts supply, and DE/FR/IT safety inserts are required (PrSV Art. 8).
- **Product changes:**
  - Coaster kit → "starter + coaster" bundle at CHF 39.90.
  - 3-design set repriced to CHF 44.90.
  - Leather journal demoted.
  - Hiking map → shaded-relief region print.
  - Per-product listing gates: verified product + shipping cost must stay under each product's 35%-floor limit.
- **Expectations:** 0–5 orders per month per store in months 1–3 (estimate). Early success is judged on Swiss click-through and add-to-cart rates.
- **Revisit:** after 8 weeks of data, choose between three options: French-speaking Switzerland for map art, a standalone reading store, or DACH for crafts. The DACH option means paid EU representatives, so it needs the owner's decision under the CHF 0 rule.

## D9: Order pipeline. Stripe webhook → order Worker → Gelato draft, the owner confirms (2026-12-08)

- **Decision:**
  - A separate Cloudflare Worker, `workers/orders` (Workers Free, D1, KV, one Cron Trigger), receives Stripe Checkout webhooks. It stores each order without the customer's name, address, email or phone, and creates a Gelato **draft** order.
  - The owner confirms every draft in the Gelato dashboard (`GELATO_AUTO_CONFIRM="0"`). Auto-confirm is a switch, and it never applies to test orders, amount mismatches or countries outside `ships_to`.
  - Print files are stored in Workers KV in chunks. Gelato gets them only as expiring, order-bound, HMAC-signed links served by the Worker.
  - The order lines travel in Checkout Session metadata, set on the server by the checkout Worker. The order Worker therefore needs no Stripe API key.
- **Why:**
  - **CHF 0 without a card:** setting up R2 goes through a subscription checkout. Pages and static assets are public and capped at 25 MiB, and the largest print file is 32 MiB.
  - **No customer data at rest outside Stripe and Gelato:** the address passes from the signed event straight to Gelato. Stripe's 3-day redelivery serves as the retry queue.
  - **The owner approves every supplier payment** (`research/suppliers/platforms.md` §4).
- **Consequences:**
  - Each order needs one manual confirmation in Gelato and one manual tracking email, because no free email sender can reach customers.
  - The Gelato product UIDs must be looked up with a Gelato key before launch. Until then a paid order is held, and Stripe retries it, instead of being guessed.
  - Confirmed orders are paid from the owner's card or wallet at Gelato (cost of goods).
  - The privacy notice describes the order service when `checkout.order_service` is `orders-worker`.
- **Evidence:** `workers/orders/README.md` (sources, the "Unverified" list, the free-plan budget); 46 tests.
- **Revisit:** after the first sandbox order (does Gelato fetch files when the draft is created? the Worker CPU limit when streaming large files), and after the first 10 orders (auto-confirm on?).
