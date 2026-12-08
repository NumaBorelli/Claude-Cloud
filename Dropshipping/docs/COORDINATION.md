# Coordination — how the agent team works

## Structure

- **Coordinator** (main Claude Code session). It owns the business objective, `docs/`, `data/stores.json` and `data/tasks.json`. It assigns work, integrates results, resolves conflicts, verifies, commits and pushes.
- **Specialist agents** run in parallel. Each has an explicit file scope and returns a report to the coordinator. When an agent finishes, the coordinator reviews the output, relays findings to dependent agents and assigns the next task.
- **Cross-review:** important decisions (niche and product selection, supplier choice, checkout design, security) are challenged by a second, independent agent before they are adopted. Disagreements are settled with evidence.

## Rules for every agent

1. **Edit only the files you own** (listed in your brief and in `docs/ARCHITECTURE.md`). If you need a change elsewhere, write it under "Requests for other agents" in your final report.
2. **Do not commit, push, branch or rewrite git history.** The coordinator integrates and commits.
3. **Do not run `npm install` or add dependencies** unless your brief explicitly allows it. Shared installs happen only from the root and only by the platform agent or the coordinator.
4. **No accounts, sign-ups, purchases, orders, messages to suppliers or customers, or acceptance of terms.** Write such steps into your report as tasks that need a human or an adult.
5. **Sources or it didn't happen.** Every market, supplier or legal claim gets a URL and an access date. Unknown means `null` plus a note, never a guess dressed up as a fact.
6. **The repo is public.** No secrets or personal data in any file.
7. **Read before you build on something.** Check `research/` and `data/` for sibling outputs that affect your work.
8. **Verify your own work** (build it, run it, check the output) before reporting. Say exactly what was and was not verified.

## Report format (final message of every agent)

```
## Done
## Verified (how)
## Not done / limitations
## Decisions made (and why)
## Requests for other agents / the coordinator
## Tasks needing a human or an adult
```

## Workstreams and waves

The waves are dynamic: the coordinator adds, merges or drops workstreams as results arrive.

| Wave | Workstream | Output |
|---|---|---|
| 1 | Market and product research | `research/market/`, `data/niches.json`, `data/products.json` |
| 1 | Supplier platforms | `research/suppliers/`, `data/suppliers.json` |
| 1 | Legal, compliance and payments (CH/EU, adult account holder) | `research/legal/` |
| 1 | Infrastructure, analytics and automation free tiers | `research/infrastructure/` |
| 1 | Marketing intelligence and free creative toolchain | `research/marketing/` |
| 1 | Platform: commerce core, store template, schemas, build, CI | `packages/`, `stores/_template/`, `schemas/`, `scripts/`, `.github/` |
| 1 | Dashboard | `apps/dashboard/` |
| 2 | Independent cross-review of niche and product picks | `research/reviews/` |
| 2 | Per-product supplier verification | `data/products.json` (supplier_offers) |
| 2 | One brand and storefront agent per selected store | `stores/<slug>/`, `data/catalog/<slug>.json` |
| 2 | Creative production (ad concepts plus video pipeline) | `marketing/`, `data/content/` |
| 3 | QA (functional, mobile, Lighthouse, links) | `research/qa/` |
| 3 | Security and privacy review | `research/security/` |
