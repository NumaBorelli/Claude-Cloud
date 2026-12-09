# Launch guide: from preview to a live Niton store

**The detailed click-by-click version is `docs/OWNER-PLAN.md`.** This page is the short overview.

This is the order in which the owner's tasks unlock the first live store. Each step names the task in `data/tasks.json` (the dashboard shows the same list), what you do, and what the agents do once you report back. Details stay in each task's `how` and in the linked research. This page only gives the sequence.

**Rules that apply to every step:**
- Everything is free unless the step says **costs money**.
- If a sign-up screen asks for a payment card or a paid plan, stop and tell the coordinator.
- Secrets go into GitHub or Cloudflare secrets, never into a file or a chat message.
- Personal data (your name, address, phone) goes only into the `OPERATOR_JSON` secret.

Niton (map-art posters) launches first. Fadenabend (craft kits) follows no earlier than March 2027 (D8).

## Phase 0: housekeeping (about 30 minutes)

| # | Task | You do | Then the agents |
|---|---|---|---|
| 0.1 | `github-safety-settings` | Set the Actions spending limit to $0, turn on 2FA, secret-scanning push protection and Dependabot alerts, and create the "production" environment | nothing |
| 0.2 | `private-commit-email` | Turn on "Keep my email addresses private" and set the noreply address in git | nothing; rewriting old history stays your decision |
| 0.3 | `enable-github-pages` | Settings > Pages > Source: GitHub Actions | the next push deploys the staging stores (preview mode) and the dashboard; the failing "Deploy to GitHub Pages" job turns green |

## Phase 1: legal basis (1–2 hours, plus waiting)

| # | Task | You do | Then the agents |
|---|---|---|---|
| 1.1 | `ahv-self-employed` | Clarify your AHV status with the cantonal compensation office (`research/legal/legal-operator-memo.md`) | nothing |
| 1.2 | `bookkeeping-tax` | Start a simple income/expense record (kept 10 years) | nothing |
| 1.3 | `business-mailbox` | Create the free business mailbox | use it as the contact address |
| 1.4 | `operator-identity` | Add the repository secret `OPERATOR_JSON` (name, publishable address, business email) | the build fills the Impressum, privacy notice and terms; check them on staging |
| 1.5 | `trademark-check` | Search Swissreg and EUIPO for the store names and the poster place names, and report what you find | cleared names may appear on poster faces and in titles: the agents re-render and update the catalog; held names stay as coordinates |
| 1.6 | `swisstopo-confirmation` (optional) | Email swisstopo to confirm that the open-data terms cover commercial prints | record the answer |

## Phase 2: accounts (1–2 hours; Stripe verification can take days)

| # | Task | You do | Then the agents |
|---|---|---|---|
| 2.1 | `cloudflare-account` | Create a free account, an API token scoped to Pages: Edit with an expiry date, and the two repository secrets | the agents set the store's live URL and the Cloudflare deploy job starts building Niton |
| 2.2 | `payment-provider-account` | Open a Stripe account as a sole proprietor, complete verification, turn on receipt emails, and create the restricted test and live keys as Worker secrets | the agents configure the checkout (test mode first) |
| 2.3 | `supplier-account` (Gelato part) | Open a free Gelato account and read the Swiss prices and shipping costs for 30×40 and 50×70 | the agents check each size against its cost limit (30×40: CHF 20.13, 50×70: CHF 31.95, product plus shipping including VAT) and list only the sizes that pass |
| 2.4 | `goatcounter-uptimerobot` | Create both free accounts and give the coordinator the GoatCounter site code | analytics and the privacy text are switched on; uptime monitors run |
| 2.5 | `tiktok-accounts` | Create the TikTok Business Account for Niton (and Pinterest Business) | content can start before launch; see Phase 5 |

## Phase 3: order handling

After a payment, the order Worker (`workers/orders`, D9) creates a Gelato draft. You confirm each draft in Gelato, which also pays for it from your Gelato payment method. The exact commands are in `workers/orders/README.md`, "Owner setup".

| # | Task | You do | Then the agents |
|---|---|---|---|
| 3.1 | `orders-worker-setup` | From `workers/orders/`: create the D1 database and the KV namespace, put their ids into `wrangler.toml` (they are identifiers, not secrets), apply the migration, deploy, and set `FILE_URL_SECRET` | check the ids and commit them |
| 3.2 | `gelato-sandbox` | Open a **second** Gelato account as a sandbox, with no payment method. Create an API key and a webhook secret there, set them as Worker secrets, and add the Gelato webhook | nothing |
| 3.3 | `gelato-product-uids` | Run `node workers/orders/scripts/find-gelato-product-uids.mjs` with the sandbox key in the environment, and send the coordinator the listed candidates for 30×40 and 50×70 matte posters | fill in the `product_uid`s in `data/catalog/niton.json` after checking them, rebuild the fulfilment map, and redeploy |
| 3.4 | `orders-worker-setup` | Run `node workers/orders/scripts/upload-print-files.mjs` (dry run), then again with `--apply` after `wrangler login`. It uploads the 14 print files from this computer (about 158 MB) | nothing |
| 3.5 | `orders-worker-setup` | In Stripe test mode, add the webhook to `…/stripe/webhook/test` with the four events listed in the README and set `STRIPE_TEST_WEBHOOK_SECRET`. Deploy the updated checkout Worker | set `checkout.endpoint` and test mode for Niton |

Then the Phase 4 test purchase shows whether the whole chain works: the draft in the Gelato sandbox, whether Gelato fetches the print file, and the status moving on after you confirm the draft.

**For each order after launch:** confirm the draft in Gelato. Once it ships, send the tracking email; the README has a template. On a refund, also cancel the order in Gelato.

## Phase 4: prove it works (costs money)

| # | Task | You do | Then the agents |
|---|---|---|---|
| 4.1 | `sample-orders` (Gelato) | **Costs money:** order one Gelato test print of a 50×70 poster (about CHF 15–30) and check paper, colour and packaging | replace the "noch nicht bemustert" notes with what you saw; real photos may become `kind: "product"` images |
| 4.2 | `test-purchase` | Make a Stripe test-mode purchase. Then **costs money:** make one real purchase and refund it | check that the order reaches Gelato as a draft and that the receipts and legal links are correct |

## Phase 5: go live

1. You review sections 1–3 of `research/legal/launch-gate.md` and confirm them in writing: a note on the `test-purchase` task is enough.
2. The coordinator sets Niton to `status: "live"`. The build and the data validation then refuse a live store in any of these cases (launch gate §6):
   - a legal placeholder is left, which happens when the operator identity is missing;
   - the preview banner is still on the pages;
   - the checkout configuration has a problem;
   - the cart page has no import notice;
   - the structured data contains reviews.
3. Check the live URL: the preview banner is gone, the pages are indexable, and checkout works.
4. After the first live order, request TWINT in Stripe (`research/legal/payments.md` §3).
5. Marketing (`niton-first-posts`): set the TikTok bio link to the live store. The agents set the absolute CTA links and re-render the unposted videos. Then post on the schedule in `data/content/niton.json`, after watching each video. Posting can begin before launch as audience building ("Shop in Vorbereitung").

## Later

- `protect-main-branch`, then `scheduled-research`: recurring research and content refresh on the Claude subscription.
- Fadenabend:
  - `supplier-account` (CJdropshipping part);
  - `sample-orders` for the kits;
  - `kit-instructions`.

  Not before March 2027.
- `eu-expansion-decision`: after 8 weeks of data (D8).
