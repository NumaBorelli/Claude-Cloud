# Owner plan: every step to a live Niton store, in detail

This is your checklist. Do the phases in order. Inside a phase, the order matters only where a step says so. Tick a box when a step is done (`- [x]`), or simply tell Claude "step 2.1 done".

Short overview: `docs/LAUNCH.md`. Background for each task: `data/tasks.json` (also shown on the dashboard).

## Before you start

**Have ready:**
- This computer, with the repository folder (Node.js is already installed).
- Your phone, for two-factor codes.
- A password manager, or another safe place for passwords and keys.
- A Swiss ID or passport, for Stripe's identity check.
- A bank account in CHF, in your own name (IBAN).

**Golden rules:**
1. **A card prompt means stop.** If a sign-up asks for a payment card, a trial or an "upgrade", stop and tell Claude. There are two exceptions, both marked **costs money**: the Gelato test print in step 4.2, and adding a payment method at Gelato for launch in step 5.2.
2. **Never paste a secret into the chat, a file or an issue.** Secrets are API keys, tokens, `whsec_…` webhook secrets and passwords. They go only into GitHub secrets or `wrangler secret put`, which asks for them in your own terminal.
3. **Identifiers are fine to share.** These are not secret, so send them to Claude: account IDs, database and namespace IDs, Worker URLs, `pages.dev` URLs, the GoatCounter code, Gelato product UIDs, and prices.
4. **Use one business email for every business account.** You create it in step 1.2.
5. Screens change over time. If a button has a slightly different name than written here, take the closest match. If unsure, ask Claude.

**Rough time:**

| Phase | Time | Notes |
|---|---|---|
| 0 and 1 | 2–3 hours | spread over a day or two |
| 2 | 2–3 hours | Stripe's check can take a few days |
| 3 | 1–2 hours | |
| 4 | 1 hour | then the delivery time of the test print |
| 5 | 1 hour | |

**Claude can run commands for you.** Once you have logged in with `npx wrangler login` (it opens your browser), Claude can run the non-secret commands in phase 3 on this computer: creating the database, deploying, uploading files. You then only do the browser logins and type the secrets yourself.

---

## Phase 0: housekeeping (about 30–45 minutes, free)

### 0.1 GitHub spending limit at $0 (`github-safety-settings`)
- [ ] Sign in at github.com and open the GitHub billing settings. Under "Spending limits" (or "Budgets"), make sure the limits for Actions, Packages and Codespaces are **$0**.

### 0.2 Two-factor authentication (`github-safety-settings`)
- [ ] Turn on two-factor authentication at github.com/settings/security, with an authenticator app on your phone.
- [ ] Save the recovery codes in your password manager.

### 0.3 Repository security switches (`github-safety-settings`, security review S15)
In the repository `NumaBorelli/Claude-Cloud` (top menu: **Settings**):
- [ ] **Code security** (or "Advanced Security"): turn on **Secret scanning**, **Push protection** and **Dependabot alerts**.
- [ ] **Environments**: create an environment named exactly `production`. Under "Deployment branches and tags", choose **Selected branches** and add `main`. The deploy workflow already uses this environment.
  - From now on, add the secrets in steps 1.3 and 2.1 as **environment secrets of `production`** (inside the environment page: "Add environment secret"), not as repository secrets. Either way works, but the environment is safer.

### 0.4 Private commit email (`private-commit-email`)
Your personal email address is visible in the public commit history.
- [ ] Open github.com/settings/emails and turn on **Keep my email addresses private** and **Block command line pushes that expose my email**.
- [ ] That page shows your no-reply address (`<number>+<username>@users.noreply.github.com`). In a terminal, run (using your address):
  `git config --global user.email "<number>+<username>@users.noreply.github.com"`
  All future commits, including Claude's in this folder, then use it.
- [ ] Optional, and your decision only: removing the old address from past commits means rewriting the history and force-pushing. Copies that others already downloaded keep it anyway. Claude will not do this on its own.

### 0.5 Turn on GitHub Pages (`enable-github-pages`)
- [ ] Repository **Settings → Pages → Build and deployment → Source: GitHub Actions**.
- [ ] Tell Claude. Claude then triggers a deploy and checks that the preview stores and the dashboard are online. The red "Deploy to GitHub Pages" job turns green.

**Done when:** the overview opens at `https://numaborelli.github.io/Claude-Cloud/` and the dashboard at `https://numaborelli.github.io/Claude-Cloud/dashboard/`.

---

## Phase 1: legal basis (1–2 hours, plus waiting for replies)

### 1.1 Decide which address to publish (`operator-identity`)
Swiss law requires your full name and a real postal address in the Impressum. A P.O. box or a cover address is not enough (`research/legal/legal-operator-memo.md` §8).
- [ ] Choose: your home address, or a business address you already have. A paid business address would cost money, so that decision is yours.

### 1.2 Business mailbox (`business-mailbox`)
- [ ] Create a free mailbox used only for the business, at Proton or Gmail for example. The address should not contain your personal name: for example `niton.shop@…`.
- [ ] Turn on two-factor authentication for it.
- Use this address for every account below. Gelato needs a second account in step 2.3. If your mailbox supports "+" addresses (`name+sandbox@…`), you can use one for it; otherwise create a second free mailbox.

### 1.3 Operator identity as a secret (`operator-identity`)
- [ ] GitHub: **Settings → Environments → production → Add environment secret** (or Secrets and variables → Actions → New repository secret).
  - Name: `OPERATOR_JSON`.
  - Value: one line of JSON with your details:
    ```
    {"legal_name":"Vorname Nachname","street":"Strasse 1","postal_code":"8000","city":"Ort","country":"CH","email":"business-address@example.com","legal_form":"Einzelunternehmen"}
    ```
    Optional: add `"phone":"+41 …"`. Leave out `vat_id`, `uid` and `commercial_register`; you have none.
- [ ] Do **not** send these details to Claude. Just say "OPERATOR_JSON is set".

**Done when:** Claude confirms that the build reads it. The build reports only whether the fields are complete, never the values.

### 1.4 AHV status (`ahv-self-employed`)
- [ ] Contact the compensation office of your canton (Ausgleichskasse, often called "SVA"). Ask whether you must register as self-employed for a small online shop that is a side activity. Up to **CHF 2,500 net per year** from a side activity, contributions are due only if you ask for them.
- [ ] The form for registering is linked from www.selbststaendig-erwerbend.ch. Register at the latest when sales start, unless the office confirms the side-income rule applies.
- [ ] Tell Claude the outcome (registered / side-income rule), without personal details.

### 1.5 Bookkeeping (`bookkeeping-tax`)
- [ ] Start a simple spreadsheet with the columns date, what, income CHF, expense CHF, receipt file.
- [ ] Create a folder for receipts: Gelato invoices, Stripe payout reports, refunds. Keep everything **10 years**.
- [ ] Declare the result as self-employed income in your tax return.
- Claude can create a template file for you on request.

### 1.6 Trademark search (`trademark-check`)
Until this is done, posters show only coordinates, not place names.
- [ ] **swissreg.ch** (Swiss trademarks): search each term below, and note every mark that is the same or very similar and still active.
  - Store names: **Niton** and **Fadenabend**, in classes **16, 20, 27 and 35**.
  - Place names: **Eiger, Mönch, Jungfrau, Pilatus, Säntis, Thunersee, Zugersee, Berner Oberland**, in classes **16, 20 and 27**.
- [ ] **EUIPO eSearch** (euipo.europa.eu, "eSearch plus"): the same searches.
- [ ] Send Claude a list with one line per term: "no conflicting mark found", or the mark text, owner, classes and status. Screenshots are fine. Matterhorn stays on hold: it is a registered mark of Zermatt Tourismus.
- Claude then prints cleared names on the posters and re-renders. This is research help, not legal advice. If a result looks close, decide whether to ask a professional.

### 1.7 Optional: confirm the swisstopo licence (`swisstopo-confirmation`)
- [ ] Send a short email to geodata@swisstopo.ch from the business mailbox, asking whether commercial poster prints made from swissBATHY3D fall under the open-data terms (OGD) with the credit "© swisstopo". Claude can draft the text.
- [ ] Forward the answer to Claude, or summarise it.

---

## Phase 2: accounts (2–3 hours; Stripe verification can take days)

### 2.1 Cloudflare (`cloudflare-account`)
1. [ ] Go to dash.cloudflare.com and **Sign up** with the business email. Choose the **Free** plan wherever asked. Stop if it asks for a card.
2. [ ] Create the store's project: **Workers & Pages → Create → Pages → Upload your static files** (Direct Upload). Name the project exactly **`niton`**. Upload any small file to create it, for example a text file renamed `index.html`.
3. [ ] Note the URL Cloudflare shows (usually `https://niton.pages.dev`; it may have a suffix if the name is taken) and send it to Claude.
4. [ ] Copy the **Account ID**, shown on the Workers & Pages overview on the right. It is an identifier, not a secret.
5. [ ] Create the API token for GitHub: **profile icon → My Profile → API Tokens → Create Token → Create Custom Token**.
   - Permissions: **Account → Cloudflare Pages → Edit**.
   - Account resources: **only your account**.
   - TTL: set an **end date**, for example one year from today.
   - Create it and copy the token. It is shown only once.
6. [ ] GitHub: in the `production` environment (or repository secrets), add **`CLOUDFLARE_API_TOKEN`** (the token) and **`CLOUDFLARE_ACCOUNT_ID`** (the ID).
7. [ ] GitHub: **Settings → Secrets and variables → Actions → Variables tab → New repository variable**: name `CLOUDFLARE_DEPLOY_PREVIEW`, value `true`. This lets the store deploy to Cloudflare while still in preview mode, with the banner and not indexed by search engines.
8. [ ] Tell Claude. Claude switches Niton to `preview`, the next deploy puts it on your `pages.dev` URL, and Claude checks it.
   - [ ] Then open `<your URL>/impressum/` and check that your name and address are correct.

### 2.2 Gelato main account and prices (`supplier-account`)
1. [ ] Sign up at gelato.com with the business email (free plan). Do **not** add a payment method yet.
2. [ ] Look up, for **posters (unframed, matte) in 30×40 cm and 50×70 cm**, delivered to a Swiss address:
   - the product price;
   - the shipping price;
   - whether the price includes 8.1 % Swiss VAT (and whether the invoice shows it);
   - the production country;
   - the paper options (weight, finish).
3. [ ] Send these numbers to Claude. Claude checks each size against its limit: product plus shipping including VAT must be at most **CHF 20.13 for 30×40** and **CHF 31.95 for 50×70**. Only sizes that pass are sold. Claude also fills in the shipping times in the store.

### 2.3 Gelato sandbox account (`gelato-sandbox`)
Gelato has no test switch. A **second** account without a payment method is the sandbox: drafts created there can never be paid or printed.
- [ ] Sign up for a second Gelato account with a second address (see 1.2). **Never** add a payment method to it.
- The API key and webhook come in phase 3.

### 2.4 Stripe (`payment-provider-account`)
1. [ ] Sign up at stripe.com with the business email. Country **Switzerland**, business type **sole proprietor / individual** (Einzelunternehmen).
2. [ ] Fill in the activation form:
   - your name, address and date of birth;
   - the website: your `pages.dev` URL from 2.1;
   - the product description: "Posters (map art prints), printed on demand and shipped within Switzerland";
   - your **CHF IBAN** in your own name.

   Complete the identity check. Stripe may take a few days.
3. [ ] **Settings → Public details:**
   - support email: the business email;
   - terms URL: `<your URL>/terms/`;
   - privacy URL: `<your URL>/privacy/`;
   - statement descriptor: for example `NITON`.
4. [ ] **Settings → Emails (customer emails):** turn on receipts for **successful payments** and **refunds**. Also turn on email notifications to yourself for successful payments.
5. [ ] **Payment methods:** cards, Apple Pay and Google Pay. Do **not** request TWINT yet: it needs a live shop (step 5.5).
6. [ ] **Radar:** keep the default rules. Keep **3D Secure** on.
7. [ ] **Test mode** (toggle or "sandbox"): **Developers → API keys → Create restricted key**.
   - Name: `checkout-test`.
   - Permission: **Checkout Sessions: Write**, nothing else.
   - Copy it (`rk_test_…`) into your password manager. You use it in step 3.1.

### 2.5 TikTok and Pinterest (`tiktok-accounts`)
- [ ] Create a **TikTok Business Account** for Niton with the business email. Use only the Commercial Music Library.
- [ ] Optional now, needed at launch: a **Pinterest business account** for Niton.
- You can start posting before launch (see 5.7). The bio link comes later.

### 2.6 Analytics and uptime (`goatcounter-uptimerobot`, can wait until just before launch)
- [ ] goatcounter.com: free account with the business email, then choose a site code, for example `niton`. Send the code to Claude; it is public, not secret.
- [ ] uptimerobot.com: free account. You add the monitors after launch (step 5.6).

---

## Phase 3: order handling on this computer (1–2 hours)

Background: after a payment, the **checkout Worker** has created the Stripe payment, and the **order Worker** then creates a draft order in Gelato for you to confirm (decision D9). Full details: `workers/orders/README.md`.

Open a terminal (PowerShell) in the repository folder `Dropshipping`.

### 3.1 Checkout Worker (`orders-worker-setup`)
Claude first writes your store URL from 2.1 into `workers/checkout/wrangler.toml`.
1. [ ] `cd workers\checkout`, then `npx wrangler login`. A browser opens; log in to Cloudflare and allow access.
2. [ ] `npx wrangler deploy`. Claude can run this one. Note the URL it prints (`https://portfolio-checkout.<name>.workers.dev`) and send it to Claude.
3. [ ] `npx wrangler secret put STRIPE_TEST_SECRET_KEY`, then paste the `rk_test_…` key from 2.4 when asked.

### 3.2 Order Worker: storage and deploy (`orders-worker-setup`)
From `workers\orders` (`cd ..\orders`). Claude can run steps 1–4.
1. [ ] `npx wrangler d1 create portfolio-orders`. Send the printed `database_id` to Claude, who enters it in `wrangler.toml`.
2. [ ] `npx wrangler kv namespace create PRINT_FILES`. Send the printed `id` to Claude.
3. [ ] `npx wrangler d1 migrations apply portfolio-orders --remote`.
4. [ ] `npx wrangler deploy`. Send the printed URL (`https://portfolio-orders.<name>.workers.dev`) to Claude.
5. [ ] Signing secret for the print-file links:
   - Run `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` and copy the output.
   - Run `npx wrangler secret put FILE_URL_SECRET` and paste it.

   Do this yourself; do not send the value to Claude.

### 3.3 Gelato sandbox connection (`gelato-sandbox`)
In the **sandbox** Gelato account from 2.3:
1. [ ] Create an **API key** under Developer → API Keys. Then run `npx wrangler secret put GELATO_TEST_API_KEY` and paste it.
2. [ ] Webhook secret: generate a random value with the same `node -e …` command as above. Run `npx wrangler secret put GELATO_TEST_WEBHOOK_SECRET` and paste it.
3. [ ] **Developer → Webhooks**: add `<order Worker URL>/gelato/webhook/test` for order status updates.
   - Authorization: an **HTTP header** named `x-webhook-token`, whose value is the secret from step 2.

### 3.4 Gelato product UIDs (`gelato-product-uids`)
1. [ ] In PowerShell, from the `Dropshipping` folder, run:
   `$env:GELATO_API_KEY='<sandbox key>'; node workers/orders/scripts/find-gelato-product-uids.mjs; Remove-Item Env:GELATO_API_KEY`
2. [ ] Send Claude the **output**, a list of product UIDs. Not the key.
3. Claude picks the right UID per size (portrait, unframed, the paper chosen after the test print), enters them in the catalog, checks them, and asks you to run `npx wrangler deploy` once more in `workers\orders` (or runs it).

### 3.5 Upload the print files (`orders-worker-setup`)
1. [ ] From `Dropshipping`: `node workers/orders/scripts/upload-print-files.mjs`. This is a dry run that only checks the files.
2. [ ] The same command with `--apply` at the end uploads the 14 Niton print files (about 158 MB) to Cloudflare. Claude can run both.

### 3.6 Stripe test webhook (`orders-worker-setup`)
1. [ ] Stripe, in **test mode**: **Workbench (or Developers) → Webhooks → Add endpoint**.
   - URL: `<order Worker URL>/stripe/webhook/test`.
   - Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` and `charge.refunded`.
2. [ ] Copy the endpoint's **signing secret** (`whsec_…`). In `workers\orders`, run `npx wrangler secret put STRIPE_TEST_WEBHOOK_SECRET` and paste it.
3. [ ] Tell Claude "phase 3 done". Claude switches the Niton preview to **test mode**; the cart then opens Stripe's test checkout.

---

## Phase 4: prove that it works

### 4.1 Test purchase in test mode (`test-purchase`, free)
1. [ ] Open the Niton preview on your `pages.dev` URL, put a poster in the cart and go to checkout.
2. [ ] Pay with Stripe's test card **4242 4242 4242 4242**, any future expiry date, any CVC and any Swiss address.
3. [ ] Check:
   - you land back on the cart page with the message "Danke! Deine Zahlung ist beim Zahlungsanbieter eingegangen.";
   - in Stripe (test mode), the payment shows the terms version in its description;
   - in the **sandbox** Gelato account, a **draft order** appears.
4. [ ] In the sandbox, open the draft and **submit/confirm** it. It cannot really be paid, because there is no payment method. Note what Gelato shows.
5. [ ] Tell Claude. Claude reads the order record (no personal data in it) and notes two open questions:
   - did Gelato download the print file?
   - did large files cause errors?

   Claude then sets the checkout to "tested".

### 4.2 Gelato test print (`sample-orders`, **costs money: about CHF 15–30**)
1. [ ] In the **main** Gelato account, add a payment method (this is the moment for it).
2. [ ] Create a manual order for **one 50×70 poster** to your own address. Upload the print file `products/map-art/out/eiger-moench-jungfrau-contour_50x70.pdf`.
3. [ ] When it arrives, check:
   - paper and colours;
   - whether the thin lines are crisp;
   - the packaging and any damage;
   - how many working days delivery took.

   Take a few photos.
4. [ ] Tell Claude what you saw, and share the photos if you like. Claude then:
   - replaces the "not yet sampled" notes;
   - picks the paper for the product UIDs;
   - can use your real photos as product images.

---

## Phase 5: go live

### 5.1 Confirm the launch gate (`test-purchase`)
- [ ] Read sections 1–3 of `research/legal/launch-gate.md`, or ask Claude for a summary of what is still open.
- [ ] Write to Claude: "I confirm launch gate sections 1–3 for Niton". This written confirmation is required.

### 5.2 Live keys and secrets
- [ ] **Stripe live mode:** create a restricted key `checkout-live` with **Checkout Sessions: Write** only. In `workers\checkout`: `npx wrangler secret put STRIPE_SECRET_KEY`.
- [ ] **Stripe live mode:** add a webhook to `<order Worker URL>/stripe/webhook/live` with the same 4 events. In `workers\orders`: `npx wrangler secret put STRIPE_WEBHOOK_SECRET`.
- [ ] **Main Gelato account:**
  - Create an API key, then `npx wrangler secret put GELATO_API_KEY`.
  - Generate a new random value, then `npx wrangler secret put GELATO_WEBHOOK_SECRET`.
  - Add the webhook `<order Worker URL>/gelato/webhook/live` with the header `x-webhook-token` set to that value.
- [ ] Make sure the main Gelato account has a payment method. **Costs money per order:** Gelato charges it for each order you confirm. That is the cost of the goods; your customer's payment covers it.
- Never reuse a test key or secret as a live one. The Workers refuse identical values.

### 5.3 Switch on
- [ ] Tell Claude "go live". Claude sets Niton to `live`, and the build checks the launch gate automatically. The `CLOUDFLARE_DEPLOY_PREVIEW` variable can stay as it is: live stores deploy anyway.
- [ ] Open the live store and check:
  - no preview banner;
  - the prices;
  - the Impressum;
  - the terms checkbox at checkout.

### 5.4 One real purchase and refund (`test-purchase`, **costs about CHF 2**)
1. [ ] Buy one poster in the live store with your own card.
2. [ ] Check that the draft appears in the **main** Gelato account. Do **not** confirm it. Then **cancel** it in Gelato.
3. [ ] Refund the payment in Stripe. Stripe keeps its fee of about CHF 1.90 on a CHF 54.90 order; the rest comes back.
4. [ ] Tell Claude the result.

### 5.5 TWINT
- [ ] After the first real customer order: in Stripe, request **TWINT**. It needs approval and a working, non-preview shop.

### 5.6 Monitoring and analytics
- [ ] UptimeRobot: **Add New Monitor**, type HTTP(s), your store URL, every 5 minutes, alerts to the business email. Add a second one for the dashboard.
- [ ] GoatCounter: if you sent the code in 2.6, Claude switches analytics on and updates the privacy text.

### 5.7 Marketing (`niton-first-posts`)
- [ ] Put the store URL as the **bio link** on TikTok.
- [ ] Tell Claude. Claude sets the links in the videos and re-renders them.
- [ ] Before posting, **watch each of the first 10 videos completely**. Then post them in the order and on the days given in `data/content/niton.json` (Claude can list them).
  - For each post: pick a sound from the **Commercial Music Library**, and switch on **"Disclose post content → Your brand"**.
  - Use the `caption.txt` and `thumbnail.jpg` of each video, from `marketing/out/niton/<video>/`.
- [ ] After 48 hours and after 7 days, tell Claude the views, likes, profile visits and link clicks of each post.
- [ ] Pinterest: the 6 pins are ready once product URLs are live. Claude can list them with their texts.

---

## For every order (your routine, about 5 minutes per order)

1. Stripe emails you about a successful payment.
2. In **Gelato** (main account), open the new **draft**. Check the product, the quantity and the address against the Stripe payment, then **submit** it. Gelato charges your payment method.
3. When Gelato shows the order as **shipped**, send the customer the tracking email from the business mailbox. The template is in `workers/orders/README.md`, and the customer's email is in the Stripe payment.
4. Add the income (the Stripe payment) and the expense (the Gelato invoice) to your bookkeeping.

**Refund:** refund in Stripe and **also cancel the order in Gelato**, if it has not gone into production. The Worker does not cancel at Gelato by itself.

**Something looks stuck:** ask Claude to check the order list. It contains no personal data, and Claude can read it with `wrangler`.

**Monthly:** download the Stripe payout report and the Gelato invoices into your receipts folder.

---

## Later (not needed for the Niton launch)

- **`protect-main-branch` and `scheduled-research`:**
  - **Settings → Branches**: add a rule on `main` that requires a pull request before merging.
  - Then, in Claude Code, run `/schedule` to create the research task. Claude writes the text for it.
- **Fadenabend, not before March 2027:**
  - CJdropshipping account (`supplier-account`);
  - kit samples (`sample-orders`, **costs money**, about CHF 50–75);
  - German instructions as PDF and video (`kit-instructions`).
- **`eu-expansion-decision`**, after about 8 weeks of sales data.

## What to send Claude, and what never

| Send to Claude | Never send (only into GitHub or `wrangler secret put`) |
|---|---|
| `pages.dev` and Worker URLs, the Cloudflare Account ID | the Cloudflare API token |
| D1 `database_id`, KV namespace `id` | Stripe keys (`rk_…`, `sk_…`), webhook secrets (`whsec_…`) |
| Gelato prices, product UID lists, test-print results | Gelato API keys, webhook token values |
| the GoatCounter site code | passwords, recovery codes |
| the trademark search results | your OPERATOR_JSON values (name, address) |
| "done" for each step | |

If a secret was pasted somewhere by mistake, **roll it**: create a new one, store it, delete the old one. Then tell Claude which one it was, but not its value.
