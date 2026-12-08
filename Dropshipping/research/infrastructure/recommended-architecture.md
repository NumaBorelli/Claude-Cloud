# Recommended zero-cost architecture

Date: 2026-12-08. Evidence and quotes: see `free-tier-matrix.md` in this folder. Everything here costs CHF 0, needs no card as far as the sources show, and creates no commitments until an adult account holder acts.

## 1. Verdict on D1: AMEND (partly refuted)

D1 says "deploy every store and the dashboard to GitHub Pages". The Pages terms refute this for live stores:

> "GitHub Pages is not intended for or allowed to be used as a free web-hosting service to run your online business, e-commerce site, or any other website that is primarily directed at either facilitating commercial transactions or providing commercial software as a service (SaaS)."

Consequences:

| Surface | On GitHub Pages? | Reasoning |
|---|---|---|
| (a) Internal dashboard | **Keep.** | It transacts nothing and sells nothing. It is a project showcase of public repo data. Caveat: it is public to anyone with the URL (the repo is public anyway). Keep `noindex`. |
| (b) Preview storefronts (no checkout, banner, noindex) | **Acceptable as staging, with residual risk.** | They are not "primarily directed at facilitating commercial transactions" while checkout is disabled. But a free site that previews an online shop could still be read as the "online business" the rule forbids. Treat as temporary: move previews to Cloudflare Pages as soon as the account exists, and never leave a preview on GitHub Pages once the store goes live. AMBIGUOUS: the text defines the prohibition by primary purpose; there is no explicit rule for non-transacting previews. |
| (c) Live stores | **Replace.** | Prohibited by the text above. Use Cloudflare Pages. |

Other D1 claims checked:
- "Soft limits 1 GB site, 100 GB/month": confirmed.
- "Scheduled workflows disabled after 60 days without repository activity": confirmed. D1 says "the monitor commits keep the repository active". The docs do not say whether commits made by `GITHUB_TOKEN`/bot count as activity. Do not rely on it (see section 6).
- "Vercel Hobby is non-commercial": confirmed, "You shall only use the Services under a Hobby plan for your personal or non-commercial use."
- "Cloudflare needs an adult-created account": confirmed as the plan; no minimum age found in the Cloudflare terms I fetched, so the adult creates it for accountability anyway.

Suggested replacement text for D1 (coordinator to adopt): "Staging and the dashboard: GitHub Pages via Actions. Live stores: Cloudflare Pages (Direct Upload from GitHub Actions), one project per store. Scheduled jobs: Actions cron plus UptimeRobot. Reasoning jobs: Claude cloud scheduled tasks, not API keys."

## 2. Target design

```
GitHub repo (public)  -- push to main -->  GitHub Actions
   data/*.json                               - validate schemas
   stores/<slug>                             - build every store + dashboard
   apps/dashboard                            - deploy dashboard + preview stores -> GitHub Pages   (STAGING, free, no account beyond GitHub)
                                             - deploy stores with status=live -> Cloudflare Pages (PRODUCTION, one project per store)
Cloudflare Pages  <slug>.pages.dev  (one free subdomain per store; 100 projects per account)
GoatCounter (hosted, free)   one site, one script tag, cookieless, loaded only when stores.json analytics.provider = goatcounter
UptimeRobot (free)           pings each live store + dashboard every 5 min, emails the adult holder
Actions cron (monitor)       health check -> data/metrics/health.json, fails loudly
Claude cloud scheduled task  research refresh, content ideas -> opens claude/* branches, never pushes to main
```

Staging vs production:
- **Staging** = GitHub Pages at `numaborelli.github.io/Claude-Cloud/<slug>/` (as already built by the platform agent), plus Cloudflare branch previews `<branch>.<project>.pages.dev` once the account exists. Cloudflare previews are "public by default", so keep `noindex`.
- **Production** = `<project>.pages.dev` per store. Choose project names that are neutral brand names and do not contain the operator's name.
- Build guard from ARCHITECTURE.md stays: the build fails if a store is `live` without operator identity, checkout and legal pages. The deploy job only publishes to Cloudflare for `status: live`.
- Base path: Cloudflare serves from the root, so `BASE_PREFIX` is empty there and `/Claude-Cloud` on GitHub Pages. The existing env-var design already supports this. Request to platform agent: make the deploy workflow set `SITE_ORIGIN`/`BASE_PREFIX` per target.

Pages vs Workers on Cloudflare: Cloudflare's docs now say "For new static sites and full-stack applications, start with Cloudflare Workers", and they do not call Pages deprecated. Recommendation: Pages Direct Upload now (nicer `*.pages.dev` names, simplest for a non-technical holder), and revisit if Cloudflare announces Pages end-of-life. Static assets on Workers are "free and unlimited" too, so migration is low risk.

Direct Upload does not use Cloudflare's build minutes (we build in GitHub Actions). I did not find a statement of whether Direct Upload deploys count toward the "500 builds per month" limit. UNVERIFIED; at most a few deploys per store per day are planned, so deploy only changed stores.

Checkout compatibility: Cloudflare's terms forbid us to "process or collect personal or business credit card information on any web property that is receiving Free Services". Therefore card entry must happen on the payment provider's hosted page (for example a hosted payment link or hosted checkout), never in a form on our pages. This is also the safer design. Flag for the payments/legal agents.

Big media: do not serve product video from the free CDN ("serve video ... needs Paid Services" per CDN terms). Host videos on the social platforms and link or embed; keep on-site images compressed (under 25 MiB per file is the hard cap, aim for under 200 KB).

## 3. Analytics: GoatCounter

Why: the only candidate where I verified, on the vendor's pages, (1) commercial small-business use is explicitly fine, (2) no cookies, localStorage or IP storage, (3) EU hosting (Finland/Germany), (4) no card mention. Cloudflare Web Analytics is a fine second option but its pages did not state anything on cookies, and its data is sampled.

Data-protection notes (not legal advice; the legal workstream decides): even cookieless analytics should be named in the privacy policy (provider, purpose, what is stored, location). Swiss and EU law differ on consent; the legal agent must confirm that no consent banner is needed for this setup. No analytics script loads on preview stores.

Uncertainties: whether one free GoatCounter account may hold several sites (one per store) is not stated on the pages fetched. Fallback: one GoatCounter site for the whole portfolio, with the script's path setting distinguishing stores. The `analytics` adapter in `@portfolio/commerce` should therefore take only a site code.

## 4. Monitoring

- **UptimeRobot Free** ("50 monitors", "5-minute" interval, "Good for personal and commercial projects. No credit card required!"): one HTTP monitor per live store, a keyword monitor for the string "Impressum" on each store's Impressum page. Alerts by email to the adult holder.
- **Actions health check** (`monitor` workflow, every 30 minutes at an odd minute such as `:17`): fetch each live URL, check status, response time, banner/robots rules, write `data/metrics/health.json`. Commit only when a status changed or once per day, to avoid noisy history. Fail the workflow on a problem; GitHub emails the repository owner about failed workflows (default notification setting, verify in account notifications).
- Skip Sentry (static sites, no server code, 5,000 errors/month, one user) and Better Stack (free plan is "for personal projects").

## 5. Contact form and inbox

At CHF 0 with no domain, an own-domain mailbox and Cloudflare Email Routing are impossible (Email Routing "must be using Cloudflare DNS"). Plan:
1. `mailto:` link plus the shared business email address in the Impressum (mandatory under D4 anyway).
2. Form backend: Web3Forms free tier if its terms allow commercial use (CHECK at sign-up; pricing page was blocked to my fetch), else Formspree (50/month, restricted to our own origin). Both are third-party processors: name them in the privacy policy.
3. Inbox: the adult holder creates one free mailbox (a free Proton or Gmail account, for instance) used only for the business. Use a separate address from personal mail. Do not publish a personal name in the address.

## 6. Scheduled autonomous Claude

Recommendation: **primary = Claude cloud scheduled tasks (`/schedule`)**; secondary = the Action only for owner-triggered work. No API key anywhere.

Why scheduled tasks first:
- They run on Anthropic's infrastructure; no token stored in a public repo's secrets.
- "Scheduled tasks draw down subscription usage the same way interactive sessions do." Minimum cadence one hour; limits: 100 scheduled runs per hour per account, none with overage; research preview (may change).
- Output goes to `claude/`-prefixed branches. Protect `main` with branch protection or a ruleset so a task cannot push there; the coordinator or adult merges. The doc says GitHub branch rules apply.
- Default environment has Limited network access (package registries and common dev domains). Web research may need allowed domains or Full access; choose Limited and add domains only when needed, because fetched web pages are prompt-injection vectors.
- A lapse of the GitHub connection pauses runs for up to 72 hours before the task turns off.

Using `anthropics/claude-code-action` with `claude_code_oauth_token`:
- **Officially documented** (see matrix): token from `claude setup-token`, valid one year, subscription usage instead of API billing, Actions minutes free on public repos.
- Usage policy caveat: advertised limits "assume ordinary, individual usage". Running it as a 24/7 factory risks throttling or enforcement. Keep runs few and small (`--max-turns`, timeouts, `concurrency`).
- Public-repo security rules (all from the action's security doc):
  1. Use `schedule` and `workflow_dispatch` only. Do NOT trigger on `issues`, `issue_comment`, `pull_request_target` or `workflow_run` in this repo. Public strangers can open issues and comments; hidden instructions in them are the prompt-injection route.
  2. Never set `allowed_non_write_users` or `allowed_bots: '*'`.
  3. Leave `allow_fork_prs` off. GitHub withholds secrets from fork PR runs anyway.
  4. Store the token as an Actions *environment* secret with a required reviewer, or at least a repository secret; never echo it. Rotate yearly or at any doubt (re-run `claude setup-token`, revoke the old one).
  5. Give the job minimal `permissions:` (`contents: write` only if it must push; never `workflow` rights), restrict tools with `--allowedTools` (no unrestricted Bash and no network tools such as curl for tasks that read the web), and let it open a PR rather than push to `main`.
  6. Pin the action to a commit SHA, not `@v1`, since it runs with the token.
  7. Because Claude reads web pages, treat any research output as untrusted until a human or a validation script has checked it (schemas, no URLs outside an allowlist, sources present).
- The token is "tied to the subscription of the person who ran `claude setup-token`", so the adult holder (or the subscription owner) runs it, not an agent.

How the continuous loop runs without a billed key:
| Job | Where | Cadence |
|---|---|---|
| Schema validation, build, deploy, health check, metrics export | Plain scripts in Actions | on push; health every 30 min |
| Research refresh (prices, supplier changes, trend notes) | Claude scheduled task, one repo | daily or weekly, off the hour (e.g. 07:07 UTC) |
| Content and script generation | Claude scheduled task | weekly |
| Rendering video (ffmpeg) | Actions | on push to `data/content/**` |
| Anything touching accounts, money, suppliers, customers | Nobody. Writes a task to `data/tasks.json` with `requires_adult: true` | n/a |

Ambiguity: Anthropic publishes no numeric daily cap for scheduled tasks beyond the hourly limits and the subscription window; real headroom depends on the plan. Start with one task and measure.

## 7. What needs an account (all by the adult account holder)

| Account | Needed for | Card? | Before first use |
|---|---|---|---|
| GitHub (exists; owner of the repo) | Actions, Pages, secrets | No. Set Actions spending limit to $0 (billing settings) | now |
| Cloudflare (Free plan) | Pages production, optional Web Analytics | Not stated in the sources; if sign-up asks for a card or a paid plan, STOP (do not enter) | before first store goes live |
| GoatCounter | analytics | not stated; none expected | when store goes live |
| UptimeRobot | monitoring | "No credit card required!" | when store goes live |
| Form backend (Web3Forms or Formspree) | contact form | none expected | when the contact page goes live |
| Free business mailbox | Impressum, supplier/customer mail | none | before going live |
| Claude (existing subscription) | scheduled tasks | existing | when starting automation |

Everything marked "not stated" must be confirmed on screen at sign-up. Rule: if any page asks for a card, a trial, or "upgrade", close it.

## 8. Step-by-step for a non-technical adult

Do these in order. Stop and ask if a screen asks for payment.

**A. GitHub safety (5 min)**
1. Sign in at github.com. Click your profile picture, Settings, Billing and plans, find "Spending limits" (or "Budgets"), and make sure the limit for Actions, Packages and Codespaces is 0 dollars.
2. Settings, Password and authentication: turn on two-factor authentication.

**B. Cloudflare production hosting (20 min)**
1. Go to dash.cloudflare.com and choose Sign up. Use the business email address. Pick the Free plan wherever asked. If asked for a card, stop.
2. Left menu: Workers & Pages, Create, Pages, "Upload your static files" (Direct Upload). Name the project exactly as the store slug the team gives you (for example `mystore`). Upload any small file to create it (a test `index.html` is fine).
3. Account ID: shown on the Workers & Pages overview page (right side). Copy it.
4. Profile icon, My Profile, API Tokens, Create Token, "Create Custom Token". Permission: Account, Cloudflare Pages, Edit. Account resources: your account only. Create and copy the token once. It is shown only once.
5. In GitHub, repository Claude-Cloud, Settings, Secrets and variables, Actions, New repository secret. Add `CLOUDFLARE_API_TOKEN` (the token) and `CLOUDFLARE_ACCOUNT_ID` (the ID). Never paste them into chat, issues or files.
6. Tell the coordinator the project names. The deploy workflow uses `cloudflare/wrangler-action` with `pages deploy <dir> --project-name=<name>`; the platform agent writes it.

**C. Operator identity secret (5 min)**
Add repository secret `OPERATOR_JSON` with the details the legal workstream specifies. This never goes into a file in the repo.

**D. Analytics (10 min)**
1. goatcounter.com, sign up with the business email, choose a site code. Give the code to the coordinator (it is public in the page source, so it is not a secret).
2. Ask the legal workstream for the privacy-policy paragraph before turning it on.

**E. Uptime monitoring (10 min)**
1. uptimerobot.com, free account with the business email.
2. Add New Monitor, type HTTP(s), URL of the store, interval 5 minutes, alert contact = your email. Repeat per store and for the dashboard.

**F. Contact form (10 min)**
Create a free account at the form service chosen by the coordinator, create one form for the store's contact page, paste the public form key to the coordinator.

**G. Claude automation (15 min, on your own computer)**
1. In a terminal run `claude` and, inside it, `/schedule`. Follow the prompts to create the research task (the team writes the prompt text). Set it to run once a day at a time that is not on the hour.
2. In GitHub: Settings, Branches, add a rule on `main`: require a pull request before merging, so scheduled tasks can only push `claude/...` branches.
3. Only if the team also asks for the GitHub Action: run `claude setup-token`, copy the token, add it as the secret `CLAUDE_CODE_OAUTH_TOKEN`, and follow the security rules in section 6.

## 9. Monitoring, backup and recovery

Monitoring: UptimeRobot (external, 5 min), Actions health check (30 min), workflow failure emails, `data/metrics/health.json` shown on the dashboard. Weekly: someone looks at the Cloudflare Pages usage page and the Claude usage page.

Backups:
- Source of truth is git. Every clone (the operator's computer, the GitHub copy) is a full backup. Ask the adult to keep a copy of the repo on a second device: `git clone https://github.com/NumaBorelli/Claude-Cloud` then `git pull` monthly.
- Secrets are not in git: keep an offline note (password manager, not a plain text file in the repo) listing which secrets exist and where to regenerate them (Cloudflare token, `OPERATOR_JSON`, form key, `claude setup-token`).
- Analytics and form submissions live at the providers; export them monthly where possible (they are not essential records). Order records and invoices, once orders exist, are a legal retention matter for the legal agent, not covered here.
- Deployment history: Cloudflare Pages keeps previous deployments, so rolling back is a button (Deployments, the older one, Rollback). GitHub Pages: re-run the previous successful workflow.

Recovery procedures:
1. *A store is down*: check UptimeRobot alert, open the Cloudflare Pages deployment list; roll back to the last good deployment; then ask the coordinator to fix on a branch.
2. *Wrong or harmful content published*: roll back first, investigate second. If a store was live with an error that affects customers (wrong price, wrong legal text), set the store to `paused` in `data/stores.json` (the build then shows the preview banner and disables checkout), and tell the adult.
3. *Scheduled workflows stopped* (60-day rule or a missed cron): in GitHub, Actions tab, select the workflow, "Enable workflow". To prevent it: any real commit or a manual `workflow_dispatch` run resets inactivity. A scheduled keepalive step that re-enables the workflow through the API is a common pattern but I did not verify it in the docs. Add the calendar reminder: look at the Actions tab every 6 weeks.
4. *Secret leaked* (token in a log, issue, chat): revoke it at the provider immediately (Cloudflare token page, `claude setup-token` revoke, form key), create a new one, update the GitHub secret, then ask the coordinator to check the workflow logs and git history for exposure.
5. *Cloudflare account problem or free tier ended*: stores are static and rebuildable from git. Fallbacks, in order: GitHub Pages in preview mode (no selling), Netlify Free (credit hard limit, pauses all sites together), Firebase Spark (360 MB/day). Do not use Vercel Hobby (non-commercial) or Codeberg (open-source-only).
6. *Free limit reached*: Cloudflare Workers/D1/KV return errors until 00:00 UTC; nothing is billed automatically. Netlify pauses all projects when credits run out. Treat any message offering an upgrade as a decision for the adult, and the default answer is no.

## 10. Free domains

Do not plan on eu.org: forum reports (unofficial) say new registrations are stalled, and I could not load the official site. Use provider subdomains. Brand and trust: `*.pages.dev` looks less established than an own domain, which is an assessment, not a sourced fact; compensate with a complete Impressum, real contact details, clear policies, and no fake trust signals. A paid domain breaks the CHF 0 rule; revisit only when revenue exists, by decision of the adult account holder.

## 11. Open questions for the coordinator

1. Does the adult accept a Cloudflare account on the Free plan, with the card question resolved on screen?
2. Which form service: Web3Forms terms need reading by the legal agent.
3. Should the `monitor` workflow commit health data to `main` (many commits, and unclear whether bot commits keep schedules alive) or to a separate `data-metrics` branch, with a dashboard that reads the raw file? Recommended: separate branch to keep `main` history clean, plus the manual keepalive habit.
4. Legal agent: is cookieless GoatCounter acceptable without consent notice for CH/EU visitors?
