# Security and privacy review (wave 3)

- **Reviewed:** commit `b583634` on `main` (2026-12-08). The coordinator committed the Niton store and the map-art generator while this review was running, so both are included. The untracked `research/qa/` folder belongs to the QA agent and was not reviewed.
- **Scope:** checkout Worker, commerce core, browser cart scripts, the three store templates, CI workflows, public-repo hygiene (working tree and all 22 commits), privacy claims, dependencies, map-art generator and dashboard.
- **Method:** code reading, a probe script run against the real modules (Worker, Markdown renderer, `safeJson`, cart sanitising, `resolveCheckout`), scans of the built `_site/` output, secret and personal-data scans of the tree, of binary assets and of `git log -p --all`, and `npm audit`. Nothing was deployed and no account was used. Read-only GitHub API calls resolved action tags to SHAs.
- **Severity scale:** Critical, High, Medium, Low, Info. "Now" means exploitable today. "After go-live" means it only matters once Stripe, Cloudflare or analytics are configured.

## Result in one paragraph

There are **no Critical or High findings**.

- **Prices are safe.** They come only from the server-side catalog. The Worker ignores client prices, caps quantities, lines and body size, enforces the add-on rule, has fixed success and cancel URLs (no open redirect) and returns generic errors. The Stripe key exists only as a Worker secret.
- **No XSS path from data.** Catalog Markdown, legal pages, JSON-LD and cart rendering are all escaped or built with `textContent`. Hostile payloads were run through the real functions.
- **CI is fine against outsiders.** There is no `pull_request_target`, workflow inputs reach shell steps only through `env`, and permissions are least-privilege.
- **No secrets anywhere in the tree or history.**
- **One privacy issue is live now (S3):** the owner's personal email address, which contains the owner's full name, is in the author metadata of every commit.
- **The other Medium findings are latent.** They matter once Stripe and Cloudflare exist:
  - a preview or test-mode store can take real payments (S1);
  - the Worker has no abuse protection (S2);
  - wrangler's local secrets file is not git-ignored (S4);
  - actions are pinned by mutable tags, including the third-party action that receives the Cloudflare token (S5).

## Summary table

| ID | Severity | When | Component | Location | Finding | Fix (short) |
|---|---|---|---|---|---|---|
| S1 | Medium | after Stripe exists | Worker, commerce checkout | `workers/checkout/src/index.js:217-237`; `packages/commerce/src/checkout-catalog.js:17-48`; `packages/commerce/src/checkout/index.js:81-82` | A preview store can take real payments. The Worker does not know whether a store's build is preview, test or live, and it uses one key for all stores. `test_mode` does not verify that test credentials are used: PayPal `sandbox:false` and live Payment Links are accepted. | Publish `mode` (`live`/`test`/`disabled`) in `checkout-catalog.json`. The Worker refuses `disabled` and picks a test or live key by mode, checking the key prefix. `resolveCheckout` requires sandbox / `test_` links in preview. |
| S2 | Medium | after go-live | Worker | `workers/checkout/src/index.js:203`, `wrangler.toml` | No rate limit or bot check. `Origin` is not authentication, so any script can mint unlimited Checkout Sessions. Risks: the free quota (100k requests/day) runs out and checkout goes down for every store; card-testing traffic hits the Stripe account. | Workers rate-limit binding keyed by IP, session `expires_at` of 30 min, Stripe Radar rules and 3DS. Turnstile is optional. |
| S3 | Medium (privacy) | **now** | git metadata | all 22 commits | The commit author and committer email is a personal address whose local part contains the owner's full name. It is public through the GitHub UI and API and in every clone. This contradicts hard constraint 2. | Owner: switch to the GitHub noreply address, enable "Keep my email private" and "Block command line pushes that expose my email". A history rewrite is an owner decision. |
| S4 | Medium | latent | repo hygiene | `Dropshipping/.gitignore:1-15` | `.dev.vars` (wrangler's local secrets file, where `STRIPE_SECRET_KEY` goes for `wrangler dev`) and `.wrangler/` are **not** ignored. A `.env` at the repository root is not ignored either. With agents committing broadly, a Stripe key could reach the public repo. | Add `.dev.vars*`, `.wrangler/` and a root `.gitignore`. |
| S5 | Medium | after Cloudflare secrets exist | CI | `.github/workflows/deploy.yml:44,47,62,85,93,105,108,144,147,164`; `render-content.yml:39,42,79`; `monitor.yml:29,30` | Every action is pinned by a mutable tag. The third-party `cloudflare/wrangler-action@v4` receives `CLOUDFLARE_API_TOKEN`, and the wrangler version it installs floats. A compromised tag could deploy arbitrary pages to the live store domains, for example a fake payment page. | Pin to full SHAs (listed below), pin `wranglerVersion`, add Dependabot for actions, use a Pages-only scoped token. |
| S6 | Low | once `OPERATOR_JSON` is set | build, CI | `scripts/build-all.mjs:72-79,181,205`; `deploy.yml:58` | `OPERATOR_JSON` reaches every child build: the dashboard and the **GitHub Pages staging** stores. The owner's name, postal address and email would be published on the non-selling staging sites as soon as the secret exists. GitHub does not redact individual fields of a JSON secret, and Node's `JSON.parse` errors echo input. | Strip `OPERATOR_JSON` from the dashboard and staging builds. Add an `::add-mask::` step per field. |
| S7 | Low | defence in depth | stores | `stores/*/astro.config.mjs`; no `public/_headers` | No Content-Security-Policy and no security headers. It is feasible: Astro 7.4.14 has `security.csp` (meta tag with hashes) and Cloudflare Pages reads `_headers`. | Config below. |
| S8 | Low | after analytics is enabled | commerce analytics | `packages/commerce/src/analytics.js:54-58`; `stores/*/src/layouts/Base.astro:72/76` | GoatCounter and Cloudflare beacon scripts load from a third-party CDN without SRI, on every page including the cart. | Self-host `count.js` or use a versioned file with `integrity`, and allow it in the CSP. |
| S9 | Low | needs same-origin script | cart core, stores | `packages/commerce/src/cart-math.js:251-252,358`; `stores/*/src/scripts/cart-ui.js:84` | The cart drawer uses `line.url` from localStorage as `href` unvalidated. The probe kept `javascript:alert(document.domain)`. Lookups use `catalog[l.id]`, which `__proto__` matches. On GitHub Pages every store, the dashboard and any other Pages site of the account share one origin. | Accept only root-relative URLs in `sanitizeLines`; use `Object.hasOwn`. |
| S10 | Low (privacy) | once `OPERATOR_JSON` is set | stores contact page | `stores/*/src/pages/contact.astro:25,30,54` | Without JavaScript, the mailto-fallback form submits natively with `method="get"` to the page itself. Name, email and message then land in the URL: browser history and hosting logs. | Keep the submit button disabled until `contact.js` runs. |
| S11 | Low (privacy) | after go-live | Worker, legal text | `workers/checkout/src/index.js:153`; `packages/commerce/src/legal/de.js:154`, `en.js:154` | Stripe Checkout collects a phone number (`phone_number_collection.enabled`). The privacy notice lists what we receive from Stripe without the phone number. | Name the phone number in the notice, or switch collection off if the supplier does not need it. |
| S12 | Low | if `stripe_prices` is used | Worker | `workers/checkout/src/index.js:111,144-146` | With a Stripe Price ID, Stripe charges the Price's amount, not the catalog amount, while free shipping is computed from catalog prices. `check-stripe-prices.mjs` does not run in CI. | Prefer `price_data` only, or run the check before every deploy. |
| S13 | Info | needs write access | CI | `render-content.yml:63-72` | `$s` is interpolated into `node -e` JavaScript, `$CONCEPT` is unquoted, and checkout keeps credentials. | Pass values as argv, validate the slug, set `persist-credentials: false`. |
| S14 | Info | — | Worker | `index.js:93,97,141,205-206` | Hardening: own-property lookups, check `Content-Length` before reading the body, drop the unused `session_id` from `success_url`, short `expires_at`. Anyone can open `cart/?checkout=success`, which clears that visitor's cart (cosmetic). | Small diffs below. |
| S15 | Info | — | GitHub settings | repository level | Secrets are repository-level rather than tied to an Environment restricted to `main`. `workflow_dispatch` on any branch runs the build with `OPERATOR_JSON`. There is no Dependabot. | Owner: create a `production` environment holding the Cloudflare secrets and `OPERATOR_JSON`. |
| S16 | Info | — | commerce Markdown | `packages/commerce/src/markdown.js:104-106` | `//host/...` links count as internal and get no `rel`. This is harmless because no link uses `target="_blank"`. | Treat `//` as external. |
| S17 | Info | opt-in flag only | marketing | `marketing/render.mjs:612-614` | With `--voice-cmd`, `concept.voice` (repo data) is substituted into a shell string. | Validate `voice` and `lang` against `^[a-z0-9_-]+$`. |
| S18 | Info | local only | scripts | `scripts/serve-site.mjs:76` | The dev server listens on all interfaces, so `_site` (possibly built with a local `OPERATOR_JSON`) is visible on the LAN. | `listen(port, '127.0.0.1')`. |
| S19 | Info | — | schema | `schemas/common.schema.json:14` via `contact.form_endpoint` | The form endpoint may be `http://`, which would send personal data in clear text. | Require `^https://` for `form_endpoint`. |
| S20 | Info | — | npm | `stores/*/package.json` | `"@portfolio/commerce": "*"` names a scope that is unclaimed on npm (`npm view` returns 404). It is safe with `npm ci` and the lockfile, but a stray `npm install` outside the workspace could resolve to the public registry. | Only install from the root; optionally register the scope or use `file:` references. |

**Fix status (2026-12-08):**
- **Fixed in the repo:** S1, S2, S4, S5, S6, S7, S9, S10, S11, S12, S13, S14, S16, S17, S18 and S19.
- **S7:** CSP meta tag with hashes in all three stores (`stores/*/csp.config.mjs`), plus `public/_headers` for Cloudflare. Browser sweep: 0 violations.
- **Open, owner tasks in `data/tasks.json`:** S3 (`private-commit-email`), S15 (`github-safety-settings`), and the key and token scoping (`payment-provider-account`, `cloudflare-account`).
- **Open until analytics is enabled:** S8.
- **Accepted:** S20.

## Details

### S1 (Medium, after Stripe exists): a preview store can take real payments

**Evidence**

- The Worker takes any store listed in `STORES` and trusts the published catalog. It never checks whether that build is in preview:
  ```js
  // workers/checkout/src/index.js:217-224
  if (!env.STRIPE_SECRET_KEY) throw new HttpError(500, 'Checkout is not configured.');
  const catalogRes = await doFetch(`${base}checkout-catalog.json`, { cf: { cacheTtl: 60 } });
  ...
  const lines = priceLines(body, catalog, { maxLines: Number(env.MAX_LINES) || 20 });
  ```
- `checkout-catalog.json` is emitted by every build, preview included, and carries no mode. The probe printed the keys: `store,currency,updated,ships_to,shipping,max_qty_per_line,terms,items`.
- The Worker has a single `STRIPE_SECRET_KEY` for all stores. `workers/checkout/README.md` steps 3–5 have the owner list a store's `*.pages.dev` URL in `STORES` while testing with `sk_test_` and `test_mode: true`. That URL is the same before and after launch. Once the key is switched to live for store A, every other store still listed (for example store B, still in preview with `test_mode`) creates **live** sessions. This happens through its own "test mode" button and through any direct POST.
- `resolveCheckout` enables checkout in preview when `test_mode` is true, but does not check that the credentials are test credentials:
  ```js
  // packages/commerce/src/checkout/index.js:81-82
  const testMode = Boolean(cfg.test_mode) && ['configured', 'tested'].includes(cfg.status);
  const enabled = provider.id !== 'none' && problems.length === 0 && (!preview || testMode);
  ```
  The probe output:
  ```
  preview store, paypal, sandbox:false, test_mode:true -> enabled = true sandbox = false
  preview store, LIVE payment link (no test_ prefix), test_mode:true -> enabled = true
  ```
  PayPal cart upload carries browser-built (tamperable) amounts. It is blocked for `live`, but in preview with `sandbox:false` it would take real money.

**Impact:** real orders on a store whose legal pages, operator data and policies may be incomplete (the D4 and launch-gate rules). With PayPal, the amounts can also be tampered with.

**Fix**
```diff
--- a/Dropshipping/packages/commerce/src/checkout-catalog.js
+++ b/Dropshipping/packages/commerce/src/checkout-catalog.js
-export function buildCheckoutCatalog({ store, items, updated, terms = null }) {
+export function buildCheckoutCatalog({ store, items, updated, terms = null, mode = 'disabled' }) {
   const policies = store.policies ?? {};
   const stripePrices = store.checkout?.stripe_prices ?? {};
   return {
     store: store.slug,
+    // 'live' | 'test' | 'disabled'. The checkout Worker refuses 'disabled' (preview builds).
+    mode,
     currency: store.currency,
```
```diff
--- a/Dropshipping/stores/<each store and _template>/src/pages/checkout-catalog.json.js
+++ b/Dropshipping/stores/<each store and _template>/src/pages/checkout-catalog.json.js
-import { buildDate, items, store, termsVersion, url } from '../lib/site.js';
+import { buildDate, checkout, items, store, termsVersion, url } from '../lib/site.js';
@@
     terms: { url: url('terms/'), version: termsVersion },
+    mode: checkout.enabled && checkout.provider === 'stripe-checkout' ? (checkout.testMode ? 'test' : 'live') : 'disabled',
   });
```
```diff
--- a/Dropshipping/workers/checkout/src/index.js
+++ b/Dropshipping/workers/checkout/src/index.js
-    if (!env.STRIPE_SECRET_KEY) throw new HttpError(500, 'Checkout is not configured.');
-
     const catalogRes = await doFetch(`${base}checkout-catalog.json`, { cf: { cacheTtl: 60 } });
     if (!catalogRes.ok) throw new HttpError(502, 'Checkout is temporarily unavailable.');
     const catalog = await catalogRes.json();
     if (catalog?.store !== slug) throw new HttpError(502, 'Checkout is temporarily unavailable.');
+    // Preview builds publish mode "disabled". Test builds must use a test key, live builds a live key.
+    if (catalog.mode !== 'live' && catalog.mode !== 'test') throw new HttpError(403, 'This store is not accepting orders yet.');
+    const key = catalog.mode === 'test' ? env.STRIPE_TEST_SECRET_KEY : env.STRIPE_SECRET_KEY;
+    if (!key || /^(sk|rk)_test_/.test(key) !== (catalog.mode === 'test')) throw new HttpError(500, 'Checkout is not configured.');
@@
-      headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' },
+      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' },
```
In `test/worker.test.mjs`, add `mode: 'test'` to the fixture catalog, rename the env key to `STRIPE_TEST_SECRET_KEY`, and add cases: mode `disabled` → 403; live mode with a `sk_test_` key → 500.

```diff
--- a/Dropshipping/packages/commerce/src/checkout/index.js
+++ b/Dropshipping/packages/commerce/src/checkout/index.js
+/** Preview + test_mode must really use test credentials (no real money on a preview store). */
+function testCredentialProblems(cfg) {
+  if (cfg.provider === 'paypal-standard-cart' && cfg.sandbox !== true) return ['test_mode on a preview store needs checkout.sandbox: true'];
+  if (cfg.provider === 'stripe-payment-links' &&
+      Object.values(cfg.payment_links ?? {}).some((u) => !/^https:\/\/buy\.stripe\.com\/test_/.test(String(u))))
+    return ['test_mode on a preview store needs test-mode Payment Links (https://buy.stripe.com/test_...)'];
+  return []; // stripe-checkout: enforced by the Worker (catalog mode "test" + test key)
+}
@@ export function resolveCheckout(store, { preview }) {
   const testMode = Boolean(cfg.test_mode) && ['configured', 'tested'].includes(cfg.status);
+  if (preview && testMode) problems.push(...testCredentialProblems(cfg));
   const enabled = provider.id !== 'none' && problems.length === 0 && (!preview || testMode);
```
Confirm the `buy.stripe.com/test_` form of test-mode links in the Stripe Dashboard before relying on the regex. Update the Worker README: two secrets (`STRIPE_TEST_SECRET_KEY`, `STRIPE_SECRET_KEY`), both restricted keys.

**Verified how:** probe script against the real `resolveCheckout` and `buildCheckoutCatalog` (output quoted above), plus code reading of the Worker. The proposed diffs were not applied or run.

### S2 (Medium, after go-live): the Worker has no abuse protection

**Evidence**

- The only gate is the `Origin` header (`index.js:203`). Non-browser clients set it freely. The probe sent a scripted request with `Origin: https://shop.pages.dev` and got `200 {url: ...}`.
- The README says: "Not implemented: … Rate limiting beyond Cloudflare's defaults."
- The free Workers plan allows "100,000 per day" requests and "10 ms" CPU (sources cited in `research/infrastructure/free-tier-matrix.md:28` and `research/legal/payments.md:153`).

**Impact**

- **Quota exhaustion.** A loop of POSTs uses up the daily request quota, and checkout fails for all stores until the next day.
- **Card testing.** Every request yields a hosted payment page for a small amount (the cheapest item). That makes the account attractive for card testing, and the resulting declines and disputes affect Stripe risk reviews. `research/legal/payments.md` already names the dispute rate as a reserve trigger.

Prices cannot be changed this way.

**Fix** (rate-limit syntax taken from Cloudflare's docs, https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/, accessed 2026-12-08). The page does not say whether the binding is on the Free plan, so verify that before relying on it.
```diff
--- a/Dropshipping/workers/checkout/wrangler.toml
+++ b/Dropshipping/workers/checkout/wrangler.toml
+[[ratelimits]]
+name = "CHECKOUT_LIMITER"
+namespace_id = "1001"
+[ratelimits.simple]
+limit = 10
+period = 60
```
```diff
--- a/Dropshipping/workers/checkout/src/index.js
+++ b/Dropshipping/workers/checkout/src/index.js
     if (!origin || !allowed.includes(origin)) throw new HttpError(403, 'Origin not allowed.');
+    if (env.CHECKOUT_LIMITER) {
+      // Per-IP counter held by Cloudflare for at most 60 s; nothing is stored by us.
+      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
+      const { success } = await env.CHECKOUT_LIMITER.limit({ key: ip });
+      if (!success) throw new HttpError(429, 'Too many checkout attempts. Please wait a minute and try again.');
+    }
@@ export function sessionParams(...)
     mode: 'payment',
+    expires_at: Math.floor(Date.now() / 1000) + 30 * 60, // Stripe minimum; limits stale prices and session reuse
```
- **Per-IP limits do not stop distributed card testers.** The main defence is on Stripe's side; see the owner tasks (Radar rules, 3DS).
- **Turnstile** (free) would add a real bot check. It is a third-party script and needs a privacy-notice entry.
- **Privacy text:** if the limiter is added, adjust the notice ("erhält … keine Personendaten, und er speichert nichts") to mention the short-lived per-IP counter, or key it by a salted hash of the IP.

**Verified how:** probe (spoofed Origin accepted) and README and code reading.

### S3 (Medium, privacy, now): the owner's personal email is in the commit metadata

**Evidence:** `git log --all --format='%ae %ce'` returns one personal mail-provider address on all 22 commits. Its local part contains the owner's full name. It is deliberately not quoted here because this report is public. The Co-Authored-By trailer uses Anthropic's noreply address, which is fine.

**Impact:** anyone can read the owner's full name and private email from the GitHub UI or API, from every clone and fork, and from GH Archive. That enables spam and targeted phishing just as the owner is about to open Stripe and Cloudflare accounts. It also contradicts ARCHITECTURE hard constraint 2.

**Fix (owner)**
1. In GitHub, go to Settings › Emails: enable "Keep my email addresses private" and "Block command line pushes that expose my email".
2. Run `git config --global user.email "<id>+<username>@users.noreply.github.com"`. The ID-based address is shown on that settings page. Agents commit with this global config, so all future commits are clean.
3. Existing commits keep the address. Removing it means rewriting history (`git filter-repo --mailmap`) and force-pushing `main`. That breaks clones, and copies already fetched (GH Archive, forks) remain. This is the owner's decision. No agent should do it unasked.

**Verified how:** git metadata scan. Only the domain was printed during the analysis.

### S4 (Medium, latent): wrangler secrets are not git-ignored

**Evidence:** `git check-ignore -v` results:

| Path | Result |
|---|---|
| `Dropshipping/workers/checkout/.dev.vars` | NOT IGNORED |
| `Dropshipping/workers/checkout/.wrangler/state/x` | NOT IGNORED |
| `.env` at the repository root | NOT IGNORED |
| `.env` and `.env.*` inside `Dropshipping/` | ignored |

Cloudflare's local workflow puts Worker secrets (here `STRIPE_SECRET_KEY`) into `.dev.vars`.

**Fix**
```diff
--- a/Dropshipping/.gitignore
+++ b/Dropshipping/.gitignore
 .env
 .env.*
 !.env.example
+# Cloudflare wrangler: local secrets and local state
+.dev.vars
+.dev.vars.*
+.wrangler/
```
Also add a repository-root `.gitignore` (outside `Dropshipping/`, the coordinator's call) containing `.env`, `.env.*`, `!.env.example`, `.dev.vars*` and `.wrangler/`. Separately, the owner should enable secret scanning push protection (S15).

**Verified how:** ran `git check-ignore`.

### S5 (Medium, after Cloudflare secrets exist): actions pinned by mutable tags

**Evidence**

- Every `uses:` line is a tag (`@v7`, `@v5`, `@v4`, …).
- `cloudflare/wrangler-action@v4` (`deploy.yml:164`) receives `apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}` and installs a floating wrangler version.
- GitHub's hardening guide says: "Pin references to actions to a commit SHA in your workflow files" (https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions, accessed 2026-12-08).

**Impact:** a compromised or moved tag runs with the Cloudflare token and can deploy anything to the live `*.pages.dev` stores, for example a page that replaces the Stripe hand-over.

**Fix:** pin to SHAs, with a comment naming the tag. Tags were resolved with the public GitHub API on 2026-12-08; re-resolve right before applying.

| Action | Tag | SHA |
|---|---|---|
| actions/checkout | v7 | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| actions/setup-node | v7 | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` |
| actions/upload-pages-artifact | v5 | `fc324d3547104276b827a68afc52ff2a11cc49c9` |
| actions/configure-pages | v6 | `45bfe0192ca1faeb007ade9deae92b16b8254a0d` |
| actions/deploy-pages | v5 | `368f82528645a54fb793d4d04e342629a3f51346` |
| cloudflare/wrangler-action | v4 | `953926a2e2182532811c01a25e53647d93bf07c0` |
| actions/checkout | v4 (render-content) | `11d5960a326750d5838078e36cf38b85af677262` |
| actions/setup-node | v4 (render-content) | `49933ea5288caeca8642d1e84afbd3f7d6820020` |
| actions/upload-artifact | v4 (render-content) | `ea165f8d65b6e75b540449e92b4886f43607fa02` |

```diff
--- a/.github/workflows/deploy.yml
+++ b/.github/workflows/deploy.yml
-      - name: Deploy with Wrangler (Direct Upload)
-        uses: cloudflare/wrangler-action@v4
+      - name: Deploy with Wrangler (Direct Upload)
+        uses: cloudflare/wrangler-action@953926a2e2182532811c01a25e53647d93bf07c0 # v4
         with:
           apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
           accountId: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
+          wranglerVersion: '<exact version, e.g. the one tested locally>'
           command: pages deploy ${{ runner.temp }}/cf-site --project-name=${{ matrix.store.project }} --branch=main --commit-dirty=true
```
Do the same for every other `uses:` line. To keep pinned SHAs current, add `.github/dependabot.yml` (a free repository file, no account needed):
```yaml
version: 2
updates:
  - package-ecosystem: github-actions
    directory: /
    schedule: { interval: weekly }
  - package-ecosystem: npm
    directory: /Dropshipping
    schedule: { interval: weekly }
```
**Verified how:** workflow reading and API tag resolution. The SHAs were not checked against the release notes.

### S6 (Low, once `OPERATOR_JSON` is set): personal data on staging, and structured-secret logging

**Evidence**

- `deploy.yml:58` passes `OPERATOR_JSON` to `build-all.mjs`. `childEnv()` (`build-all.mjs:72-79`) spreads all of `process.env` into every child build:
  - the GitHub Pages staging stores (`:181`);
  - the dashboard (`:205`).
- The stores render the operator in the Impressum, privacy (controller), terms (seller), returns and contact pages (`mailto:` and `data-mailto`).
- So the owner's name, street address and email go public on `numaborelli.github.io` staging stores **before** any store sells. Those pages are `noindex`, but they are still public and archivable.
- GitHub's hardening guide: "Structured data can cause secret redaction within logs to fail … do not use a blob of JSON, XML, or YAML". Masking covers only the whole JSON string, not single fields.
- The code is currently correct about logging:
  - `operator.js:52-60` catches parse errors and returns a generic message;
  - `build-all.mjs:56-57` logs only the names of missing fields;
  - `check-links.mjs:86` skips `mailto:`.
- The risk is in future code: Node's own `JSON.parse` error echoes input. Verified: `JSON.parse('{"legal_name":"Erika Example", "street": broken}')` throws `Unexpected token 'b', ...""street": broken}" is not valid JSON`, and that snippet would not be masked.

**Fix**
```diff
--- a/Dropshipping/scripts/build-all.mjs
+++ b/Dropshipping/scripts/build-all.mjs
-const pagesEnv = { SITE_ORIGIN: origin, BASE_PREFIX: prefix, HOSTING_PROVIDER: 'github-pages' };
+// GitHub Pages hosts staging only: no operator identity there unless explicitly wanted (privacy).
+const stagingOperator = process.env.STAGING_WITH_OPERATOR === '1' ? {} : { OPERATOR_JSON: '' };
+const pagesEnv = { SITE_ORIGIN: origin, BASE_PREFIX: prefix, HOSTING_PROVIDER: 'github-pages', ...stagingOperator };
@@
-  const dist = await buildProject(dashDir, pagesEnv, 'dashboard');
+  const dist = await buildProject(dashDir, { ...pagesEnv, OPERATOR_JSON: '' }, 'dashboard');
```
The live gate (`checkLiveStores`) still reads the operator from the parent process, so it keeps working. Add a masking step before the build in `deploy.yml`, and in the `cloudflare-plan` and `cloudflare-deploy` jobs:
```yaml
      - name: Mask operator fields in logs
        env:
          OPERATOR_JSON: ${{ secrets.OPERATOR_JSON }}
        run: node -e "try{const o=JSON.parse(process.env.OPERATOR_JSON||'{}');for(const v of Object.values(o))if(typeof v==='string'&&v.trim().length>2)console.log('::add-mask::'+v.trim())}catch{}"
```
Keep the rule "only `operator.js` parses `OPERATOR_JSON`". A grep confirmed it is the only parser today.

**Verified how:** code reading, a grep for all `OPERATOR_JSON` readers, and a Node one-liner for the `JSON.parse` echo.

### S7 (Low, defence in depth): no Content-Security-Policy or security headers

**Evidence**

- No CSP and no `_headers` file exist.
- The built pages contain inline `<script type="module">` (the contact island is inlined; 10 pages across a store and the dashboard). They also contain inline `<style>` and `type="application/json"` data blocks. Data blocks do not need CSP allowances.
- Astro 7.4.14 (installed) has `security.csp`. Its schema is in `node_modules/astro/dist/core/config/schemas/base.js:264`, and the allowed directives include `base-uri`, `form-action`, `connect-src`, `object-src` and `frame-ancestors`. `script-src` and `style-src` go through `scriptDirective` and `styleDirective`.
- GitHub Pages cannot set headers, so only the meta CSP works there. Cloudflare Pages reads `public/_headers`.

**Fix** (per store, not build-tested):
```js
// stores/<slug>/astro.config.mjs
export default defineConfig({
  // ...
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self' https://portfolio-checkout.<account>.workers.dev",
        "form-action 'self' https://www.paypal.com https://www.sandbox.paypal.com",
        "base-uri 'self'",
        "object-src 'none'",
      ],
      scriptDirective: { resources: ["'self'"] }, // + analytics origin when enabled (S8)
      styleDirective: { resources: ["'self'"] },
    },
  },
});
```
```
# stores/<slug>/public/_headers  (Cloudflare Pages; GitHub Pages ignores it)
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  X-Frame-Options: DENY
  Content-Security-Policy: frame-ancestors 'none'
```
After enabling, build and check that the cart, drawer, contact, search and product (Niton colourway) islands still run. The dashboard uses inline `style="…"` attributes and needs `styleDirective` hashes, or `kind: 'attribute'` resources.

**Verified how:** inspected the built `_site/` output and read the Astro schema source. Not build-tested, because that would mean editing files owned by other agents.

### S8 (Low, after analytics is enabled): third-party analytics script without SRI

**Evidence:** `analytics.js:54-58` returns `https://gc.zgo.at/count.js` (unversioned). `Base.astro` renders it with `is:inline` on every page, including the cart, without an `integrity` attribute. The script would have full DOM access on the checkout page.

**Fix:** copy GoatCounter's `count.js` into `public/` (or into the commerce package) and point the tag there, with `data-goatcounter` unchanged. Alternatively, use a versioned script URL with the `integrity` hash GoatCounter publishes (check its docs when enabling). Add the counting endpoint to `connect-src` (S7). When enabling analytics, re-check the privacy text's "no local storage" claim against the actual `count.js`.

**Verified how:** code reading.

### S9 (Low): unvalidated `href` from localStorage in the cart drawer

**Evidence**

- `sanitizeLines` keeps any string as `url` and `image` (`cart-math.js:251-252`).
- The drawer renders `h('a', { href: line.url })` (`cart-ui.js:84`) on every page **without** re-pricing.
- Probe: `sanitizeLines keeps url as-is: [{"id":"mug","url":"javascript:alert(document.domain)",...}]`. A click on the title would run it.
- `reconcileLines` uses `catalog[l.id]`, so `__proto__` resolves to `Object.prototype`. The probe showed the line surviving reconcile with `price: null`; `sanitizeLines` drops it afterwards, so this is self-healing.

**Exploitability:** an attacker must already write this origin's localStorage, so this is defence in depth. On GitHub Pages, though, the dashboard, both stores, the template demo and every other Pages site of the account share the origin `numaborelli.github.io`.

**Fix**
```diff
--- a/Dropshipping/packages/commerce/src/cart-math.js
+++ b/Dropshipping/packages/commerce/src/cart-math.js
-      image: typeof l.image === 'string' ? l.image : null,
-      url: typeof l.url === 'string' ? l.url : null,
+      // site paths only: no scheme, no protocol-relative URL
+      image: typeof l.image === 'string' && !/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(l.image) ? l.image : null,
+      url: typeof l.url === 'string' && /^\/(?!\/)/.test(l.url) ? l.url : null,
@@ export function reconcileLines(lines, catalog) {
-    const item = catalog[l.id];
+    const item = Object.hasOwn(catalog, l.id) ? catalog[l.id] : null;
@@
-      const v = item.variants?.[l.variant];
+      const v = item.variants && Object.hasOwn(item.variants, l.variant) ? item.variants[l.variant] : null;
```
The same `Object.hasOwn` change applies to the Niton fork in `stores/niton/src/scripts/cart-page.js` (`catalog[l.id]?.variants?.[l.variant]`).

**Verified how:** probe script against the real module.

### S10 (Low, privacy): the contact form sends personal data in the URL without JavaScript

**Evidence:** `contact.astro:25` sets `method={endpoint ? 'post' : 'get'}` with no `action`. The fieldset is enabled as soon as an operator email exists (`:30`). Without JavaScript, `contact.js` never intercepts, so the browser loads `contact/?name=…&email=…&order=…&message=…`. The data ends up in browser history and in the hosting provider's logs.

**Fix**
```diff
--- a/Dropshipping/stores/<each>/src/pages/contact.astro
+++ b/Dropshipping/stores/<each>/src/pages/contact.astro
-          <button class="btn btn-primary" type="submit">{endpoint ? t.contact_send : t.contact_send_mail}</button>
+          <button class="btn btn-primary" type="submit" disabled={!endpoint} data-needs-js={!endpoint ? '' : undefined}>{endpoint ? t.contact_send : t.contact_send_mail}</button>
```
```diff
--- a/Dropshipping/stores/<each>/src/scripts/contact.js
+++ b/Dropshipping/stores/<each>/src/scripts/contact.js
 if (form) {
+  form.querySelector('[data-needs-js]')?.removeAttribute('disabled');
```
The direct `mailto:` link below the form stays as the no-JavaScript path.

**Verified how:** code reading.

### S11 (Low, privacy, after go-live): phone collection is not in the privacy notice

**Evidence**

- The Worker sets `phone_number_collection: { enabled: true }` (`index.js:153`).
- `de.js:154` says "Wir erhalten von Stripe … (Name, Lieferadresse, E-Mail-Adresse, Betrag und Zahlungsstatus)", without the phone number. `en.js:154` matches.

**Fix:** either add "Telefonnummer" / "phone number" to both lists, or remove phone collection unless the supplier or carrier needs it. Data minimisation applies (DSG Art. 6 para. 3); the legal agent should decide.

**Verified how:** code reading.

### S12 (Low, only if `checkout.stripe_prices` is used): charged amount can differ from the shown price

**Evidence:** when `stripe_price` matches `/^price_/`, the line item is `{ price: l.stripe_price }` (`index.js:144-146`), so Stripe charges the stored Price amount. Free shipping uses `unit_minor` from the catalog (`:127-130`). `scripts/check-stripe-prices.mjs` checks the mapping, but only locally with a key; it is not part of CI. The result is a PBV/UWG risk if the two drift.

**Fix:** use `price_data` only (it is already server-side and catalog-exact), or make the Worker ignore `stripe_price` unless `env.USE_STRIPE_PRICES === '1'` and run the price check before every deploy.

**Verified how:** code reading.

### S13 (Info): `render-content.yml` interpolation

`node -e "…require('./data/content/$s.json')…"` (`:68`) puts a shell variable into JavaScript source, and `--concept $CONCEPT` is unquoted (`:67,72`). Exploiting this needs `workflow_dispatch`, which requires write access, or a committed file name. Hardening:
```diff
+          case "$STORE$CONCEPT" in *[!a-z0-9_\ -]*) echo "::error::invalid input"; exit 1;; esac
-              node -e "const c=require('./data/content/$s.json').concepts||[];process.exit(c.some(x=>x.status==='scripted')?0:3)" || { ...
+              node -e "const c=require('./data/content/'+process.argv[1]+'.json').concepts||[];process.exit(c.some(x=>x.status==='scripted')?0:3)" "$s" || { ...
-            if [ -n "$CONCEPT" ]; then sel="--concept $CONCEPT"; else
+            if [ -n "$CONCEPT" ]; then set -- --concept "$CONCEPT"; else set -- --all-scripted; fi
-            node marketing/render.mjs --store "$s" $sel || status=1
+            node marketing/render.mjs --store "$s" "$@" || status=1
```
Also add `persist-credentials: false` to its checkout step. (`node -e code arg` puts `arg` in `process.argv[1]`; verified.)

### S14 (Info): Worker hardening

- `catalog.items?.[id]` and `item.variants?.[variant]` (`:93,97`) resolve inherited keys. The probe showed `constructor` returns 409 "no price", which is safe, but use `Object.hasOwn` anyway.
- The body is read fully before the 8 KB check (`:205-206`). Reject early with `Number(request.headers.get('Content-Length')) > MAX_BODY_BYTES`.
- `success_url` contains `session_id={CHECKOUT_SESSION_ID}` (`:141`), which the store never reads. Drop it so the session ID does not reach logs or analytics.
- `cart/?checkout=success` clears the visitor's own cart. This is cosmetic.
- An idempotency key is not needed: each session creation is independent and charges nothing.

### S15 (Info): GitHub repository settings (owner)

- Secrets are repository-wide.
- `deploy.yml`'s build job has no branch condition, so `workflow_dispatch` on any branch builds with `OPERATOR_JSON`. Only people with write access can do this.
- There is no Dependabot.

See the owner tasks below: a `production` environment, push protection, Dependabot alerts and 2FA (already a task).

### S16–S20 (Info)
See the table. Fixes:
- **S16:** in `markdown.js:104`, treat `^\/\/` as external, or reject it.
- **S17:** validate `concept.voice` and `lang` with `/^[a-z0-9_-]+$/` before substituting them into the shell template.
- **S18:** `.listen(port, '127.0.0.1', …)`.
- **S19:** set `contact.form_endpoint` to `{ "type": ["string","null"], "pattern": "^https://" }`.
- **S20:** keep using `npm ci` from `Dropshipping/` only.

## Checked and fine

**Checkout Worker**

- Prices, titles, currency, shipping and allowed countries come only from `checkout-catalog.json`. A client `price: 0.01` / `price_minor: 1` was ignored (probe returned 200, and the unit test asserts `unit_amount` 2490).
- Integer quantities only: `"2"` → 400 and `1.5` → 400. The per-product cap (10, merged across duplicate lines), the 20-line cap and the 8 KB body cap (9 KB → 413) all hold. An add-on alone → 409, and the client cannot override the flag.
- `success_url` and `cancel_url` are built from server config, so there is no open redirect. `terms.url` resolves against the configured base.
- No SSRF: the catalog URL comes from the `STORES` config, not from the request. `catalog.store` must equal the slug.
- The CORS `Allow-Origin` header is sent only for configured origins. Errors are generic, the Stripe error body is not reflected (tested), logs hold only the Stripe error type and code, and `STRIPE_SECRET_KEY` is read only from env (no secret in `wrangler.toml`).
- All six Worker unit tests pass.

**Browser checkout**

- `stripe-checkout.js` sends ids and quantities only, and redirects only to `https://checkout.stripe.com/`.
- Payment links must match `https://buy.stripe.com/…`.
- The PayPal adapter is blocked for live stores by `PROVIDERS_BLOCKED_FOR_LIVE`.

**Cart**

- `sanitizeLines` survives hostile JSON (non-arrays, junk, `null`, `qty: 1e9` clamped to 99) and a corrupt-JSON `try/catch`.
- The cart page re-prices from the build-time catalog before display and checkout.
- All cart, search and drawer DOM is built with `createElement` and `textContent`. There is **no** `innerHTML`, `insertAdjacentHTML`, `eval` or `new Function` in any store, commerce or dashboard client code (grep).

**Rendering of catalog and operator data**

- `renderMarkdown` escapes first and allows only http(s), mailto, relative and anchor links. The probe sent `<script>`, `javascript:`, mixed-case `JaVaScRiPt:`, `data:`, attribute-breakout and `onerror` payloads; all came out inert.
- `safeJson` escapes `<`, `>`, `&`, U+2028 and U+2029 for JSON-LD and data blocks (probe).
- Legal pages use the escaping `html` tag with no `raw()` calls.
- The `Icon` `set:html` uses static paths.
- Dashboard `set:html` renders repo docs (committer-controlled) and `mdLite`, which escapes first.

**Links and scripts**

- There is no `target="_blank"` anywhere, so no reverse tabnabbing. Markdown and dashboard external links get `rel="noopener noreferrer"`.
- `site-checks.mjs` rejects third-party `<script src>` from origins other than the configured analytics provider.

**Preview gate**

- `assertLiveAllowed` runs in both `site.js` and `build-all.mjs`. Post-build checks require the banner and `noindex` on every preview page, and JSON-LD `offers` only appear when the store is not in preview.
- Checkout is off in preview unless `test_mode` is set (see S1 for that gap).

**Third-party requests**

- The built store HTML, CSS and JS in `_site/` load nothing from third parties: no `src`/`href` to external origins except plain links and the provider constants.
- Fonts are self-hosted with OFL files, and there is no Google Fonts or CDN reference in any `src/`.
- The privacy page names GitHub or Cloudflare hosting, the localStorage cart, Stripe, the Worker and analytics conditionally.

**CI**

- No `pull_request_target`. `validate.yml` runs on `pull_request`: no secrets, read-only token, `persist-credentials: false`.
- Workflow permissions are `contents: read` (deploy, validate, render) or `{}` with job-level `contents: write` (monitor). `pages: write` and `id-token: write` exist only on the deploy-pages job.
- Inputs and step outputs reach shell steps only through `env` (`STORE`, `CONCEPT`, `INCLUDE_PREVIEW`, `REASON` — the last is a fixed set of strings in `health-check.mjs`).
- The Cloudflare project names in `command:` are schema-constrained to the slug pattern, and validation runs in the `build` job these depend on.
- Secrets are not exposed to fork PRs.

**Repository hygiene**

- No API keys, tokens, private keys, webhook secrets or `sk_`/`rk_`/`pk_` keys in the working tree or in any of the 22 commits (`git grep` and `git log -p --all -G`).
- Emails in files: only `example.com` placeholders, a public organisation address (geodata@swisstopo.ch), a font vendor address in a licence file, and a `name@gmail.com` illustration in a research table.
- Phone numbers and addresses: only placeholders (`+41 00 000 00 00`, `Musterstrasse 1`).
- No local paths or usernames in any text file or in any of the 103 committed binaries (PNG, WebP, MP4, SVG, TTF).
- No deleted files in history.
- `.gitignore` covers `.env`/`.env.*` (keeping `.env.example`), `dist/`, `.astro/`, `_site/`, `.venv/`, `__pycache__/`, map-art `out/` and `cache/`, and `marketing/out/` (S4 lists the gaps).

**Dependencies**

- `npm audit --omit=dev` and `npm audit` both report "found 0 vulnerabilities" (2026-12-08).
- Lockfile v3: every registry package has an `integrity` hash and resolves to `registry.npmjs.org`. The only install script is the optional `fsevents`.
- Direct dependencies are only `astro`, `ajv` and `ajv-formats`.

**Map-art generator**

- Every download URL is https (swisstopo STAC and data, fonts). `urllib` and `http.client` verify certificates by default, and the range reader refuses redirects.
- Fonts are pinned to a google/fonts commit and checked against SHA-256. `np.load` is used without `allow_pickle`. Zip members go through `zipfile`, which sanitises paths.
- `requirements.txt` is fully pinned.

**Dashboard (public)**

- No secrets and no absolute local paths in the built output (scanned).
- Tasks contain no personal details beyond the generic sole-proprietor setup, and economics are shown as intended.
- `env.js` keeps local paths build-side only.

## Not verified

- No deploy and no real Stripe or Cloudflare behaviour: the Worker was tested with a mocked `fetch`.
- The Astro CSP config and the `_headers` proposal were not build-tested.
- Whether the Workers rate-limit binding is available on the Free plan; whether Stripe test-mode Payment Links always use the `buy.stripe.com/test_` prefix.
- The vulnerability status of the pinned Python packages (no `pip-audit` run; no network install allowed).
- GitHub repository settings (secret scanning, push protection, branch rules): these need admin access.
