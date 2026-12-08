#!/usr/bin/env node
// Health check of the deployed sites -> data/metrics/health.json
//
//   SITE_ORIGIN=https://numaborelli.github.io BASE_PREFIX=/Claude-Cloud node scripts/health-check.mjs
//   options: --fail-on-error   exit 1 if any target is not ok
//            --github-output   write commit=true|false, reason, failing to $GITHUB_OUTPUT
//            --dry-run         do not write data/metrics/health.json
//
// Targets: every store in data/stores.json with status building | preview | live,
// plus the dashboard. Staging stores live at SITE_ORIGIN + BASE_PREFIX + /<slug>/;
// live stores at store.url or https://<cloudflare_project|slug>.pages.dev/.
//
// Commit decision (for .github/workflows/monitor.yml): commit when the
// status changed meaningfully (ok, HTTP status or any check flipped, targets
// added/removed), or when the previous result is from an earlier UTC day
// (at least one commit per day keeps the repo active so GitHub does not
// disable scheduled workflows after 60 days without activity).

import { appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeOrigin, normalizePrefix } from '../packages/commerce/src/paths.js';
import { BUILD_STATUSES, DATA, log, readJson, writeJson } from './lib/common.mjs';

const args = process.argv.slice(2);
const origin = normalizeOrigin(process.env.SITE_ORIGIN);
const prefix = normalizePrefix(process.env.BASE_PREFIX);
const OUT = join(DATA, 'metrics', 'health.json');
const TIMEOUT_MS = 15000;

if (!origin) {
  log.error('SITE_ORIGIN is not set (e.g. https://numaborelli.github.io).');
  process.exit(1);
}

const stores = readJson(join(DATA, 'stores.json'), { stores: [] }).stores ?? [];
const targets = [
  ...stores
    .filter((s) => BUILD_STATUSES.includes(s.status))
    .map((s) => ({
      target: s.slug,
      kind: 'store',
      status: s.status,
      url:
        s.status === 'live'
          ? s.url || `https://${s.cloudflare_project || s.slug}.pages.dev/`
          : `${origin}${prefix}/${s.slug}/`,
    })),
  { target: 'dashboard', kind: 'dashboard', status: null, url: `${origin}${prefix}/dashboard/` },
];

/** @param {string} url */
async function get(url) {
  const started = performance.now();
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'user-agent': 'portfolio-health-check' },
    });
    const body = await res.text();
    return { status: res.status, ok: res.ok, type: res.headers.get('content-type') ?? '', body, ms: Math.round(performance.now() - started), error: null };
  } catch (e) {
    return { status: null, ok: false, type: '', body: '', ms: null, error: e.name === 'TimeoutError' ? `timeout after ${TIMEOUT_MS} ms` : String(e.message || e) };
  }
}

/** @param {typeof targets[number]} t */
async function checkTarget(t) {
  const res = await get(t.url);
  /** @type {{name: string, ok: boolean, detail?: string}[]} */
  const checks = [
    { name: 'http-200', ok: res.status === 200, ...(res.status !== 200 ? { detail: res.error ?? `HTTP ${res.status}` } : {}) },
    { name: 'html', ok: /text\/html/i.test(res.type) },
  ];
  if (t.kind === 'store' && res.ok) {
    const path = new URL(t.url).pathname;
    checks.push({ name: 'base-path', ok: res.body.includes(`href="${path}`) });
    const banner = res.body.includes('data-preview-banner');
    const noindex = /<meta[^>]+name="robots"[^>]+noindex/i.test(res.body);
    if (t.status === 'live') {
      checks.push({ name: 'no-preview-banner', ok: !banner });
      checks.push({ name: 'indexable', ok: !noindex });
    } else {
      checks.push({ name: 'preview-banner', ok: banner });
      checks.push({ name: 'noindex', ok: noindex });
    }
    const imp = await get(new URL('impressum/', t.url).toString());
    checks.push({ name: 'impressum-200', ok: imp.status === 200 });
    if (t.status === 'live') checks.push({ name: 'impressum-complete', ok: imp.ok && !imp.body.includes('legal-placeholder') });
  }
  const ok = checks.every((c) => c.ok);
  return { target: t.target, url: t.url, status: res.status, ok, ms: res.ms, checks, error: res.error };
}

const results = await Promise.all(targets.map(checkTarget));
const report = { checked_at: new Date().toISOString(), results };

// ---------------------------------------------------------------- commit decision
/** Signature without volatile fields (latency, timestamps, error text). */
const signature = (r) =>
  JSON.stringify(
    (r?.results ?? [])
      .map((x) => ({ t: x.target, u: x.url, s: x.status, ok: x.ok, c: (x.checks ?? []).map((c) => `${c.name}:${c.ok}`) }))
      .sort((a, b) => a.t.localeCompare(b.t)),
  );
const previous = existsSync(OUT) ? readJson(OUT, null) : null;
let commit = true;
let reason = 'first-run';
if (previous) {
  if (signature(previous) !== signature(report)) reason = 'changed';
  else if (String(previous.checked_at ?? '').slice(0, 10) !== report.checked_at.slice(0, 10)) reason = 'daily';
  else {
    commit = false;
    reason = 'unchanged';
  }
}

if (!args.includes('--dry-run')) {
  mkdirSync(join(DATA, 'metrics'), { recursive: true });
  writeJson(OUT, report);
}

const failing = results.filter((r) => !r.ok);
for (const r of results) {
  const bad = r.checks.filter((c) => !c.ok).map((c) => c.name);
  (r.ok ? log.ok : log.warn)(`${r.target.padEnd(20)} ${String(r.status ?? '---')} ${r.ms ?? '-'}ms ${r.url}${bad.length ? `  failed: ${bad.join(', ')}` : ''}`);
}
log.info(`\nhealth-check: ${results.length - failing.length}/${results.length} ok · commit=${commit} (${reason})`);

if (args.includes('--github-output') && process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `commit=${commit}\nreason=${reason}\nfailing=${failing.length}\n`);
}
if (process.env.GITHUB_STEP_SUMMARY) {
  const rows = results.map((r) => `| ${r.target} | ${r.ok ? 'ok' : 'FAIL'} | ${r.status ?? '-'} | ${r.ms ?? '-'} | ${r.checks.filter((c) => !c.ok).map((c) => c.name).join(', ') || ''} |`);
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `### Health check ${report.checked_at}\n\n| target | result | HTTP | ms | failed checks |\n|---|---|---|---|---|\n${rows.join('\n')}\n\ncommit: ${commit} (${reason})\n`,
  );
}
process.exit(args.includes('--fail-on-error') && failing.length ? 1 : 0);
