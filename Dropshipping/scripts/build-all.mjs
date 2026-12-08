#!/usr/bin/env node
// Build every deployable site and assemble the output.
//
// Target "pages" (default): GitHub Pages staging (docs/DECISIONS.md, hosting decision)
//   node scripts/build-all.mjs [--with-template] [--skip-dashboard]
//   - builds stores with status building | preview (live stores are hosted on
//     Cloudflare Pages, never on GitHub Pages)
//   - builds apps/dashboard if apps/dashboard/package.json exists
//   - --with-template also builds stores/_template (CI smoke test)
//   - writes a minimal noindex root index.html and 404.html
//   - output: _site/<slug>/, _site/dashboard/, _site/index.html, _site/build.json
//   Env: SITE_ORIGIN, BASE_PREFIX (e.g. https://numaborelli.github.io, /Claude-Cloud)
//   - staging stores and the dashboard are built WITHOUT OPERATOR_JSON (legal pages show
//     placeholders); set STAGING_WITH_OPERATOR=1 to include it in staging stores
//
// Target "cloudflare": one store at the root of its own Cloudflare Pages project
//   node scripts/build-all.mjs --target cloudflare --store <slug>
//   - SITE_ORIGIN = store.url origin, or https://<cloudflare_project|slug>.pages.dev
//   - BASE_PREFIX = '' and STORE_BASE = '/'
//   - output: stores/<slug>/dist (printed; `dir` in $GITHUB_OUTPUT with --github-output)
//   node scripts/build-all.mjs --target cloudflare --list [--include-preview] [--github-output]
//   - prints the stores to deploy as JSON [{slug, project}]: status live (plus
//     preview with --include-preview)
//
// Always: FAILS if any store is `live` without a complete OPERATOR_JSON, a
// tested checkout and legal pages without placeholders (docs/ARCHITECTURE.md
// hard constraint 5). Never prints OPERATOR_JSON.

import { appendFileSync, cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readOperator } from '../packages/commerce/src/operator.js';
import { previewGate } from '../packages/commerce/src/preview.js';
import { legalPlaceholders } from '../packages/commerce/src/legal-status.js';
import { normalizeOrigin, normalizePrefix } from '../packages/commerce/src/paths.js';
import { escapeHtml } from '../packages/commerce/src/html.js';
import { checkBuiltStore } from './lib/site-checks.mjs';
import { BUILD_STATUSES, DATA, ROOT, SITE_DIR, gh, loadDotEnv, log, readJson, runNpm, writeJson } from './lib/common.mjs';

loadDotEnv();

// ---------------------------------------------------------------- arguments
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const target = option('--target') ?? 'pages';
const withTemplate = flag('--with-template');
const skipDashboard = flag('--skip-dashboard');
const includePreview = flag('--include-preview');
const githubOutput = flag('--github-output') && process.env.GITHUB_OUTPUT;
if (!['pages', 'cloudflare'].includes(target)) fail(`unknown --target "${target}" (pages | cloudflare)`);

const PAGES_STATUSES = ['building', 'preview'];
const stores = readJson(join(DATA, 'stores.json'), { stores: [] }).stores ?? [];
const operatorResult = readOperator();
if (operatorResult.error) log.warn(`OPERATOR_JSON: ${operatorResult.error}`);
else if (operatorResult.provided && !operatorResult.operator) log.warn(`OPERATOR_JSON is incomplete (missing: ${operatorResult.missing.join(', ')})`);

/** @param {string} msg */
function fail(msg) {
  log.error(msg);
  gh.error(msg);
  process.exit(1);
}

/** @param {any} store */
const cloudflareProject = (store) => store.cloudflare_project || store.slug;
/** @param {any} store */
const cloudflareOrigin = (store) => (store.url ? new URL(store.url).origin : `https://${cloudflareProject(store)}.pages.dev`);

/** Common env for child builds. */
function childEnv(extra) {
  return {
    ...process.env,
    ASTRO_TELEMETRY_DISABLED: '1',
    PORTFOLIO_ROOT: ROOT,
    ...extra,
  };
}

// ---------------------------------------------------------------- live gate
function checkLiveStores() {
  let bad = 0;
  for (const s of stores.filter((x) => x.status === 'live')) {
    const missing = legalPlaceholders(s, operatorResult.operator, { hosting: 'cloudflare-pages' });
    const gate = previewGate({ store: s, operator: operatorResult.operator, legalPlaceholders: missing });
    if (gate.liveBlockers.length) {
      bad++;
      log.error(`store "${s.slug}" is live but is missing: ${gate.liveBlockers.join('; ')}`);
      gh.error(`Store "${s.slug}" is marked live without its prerequisites: ${gate.liveBlockers.join('; ')}`);
    }
  }
  if (bad) fail(`${bad} live store(s) lack operator data, a tested checkout or complete legal pages. Set them back to "preview" or complete them.`);
}

/**
 * Run the post-build HTML checks of one store; fail the build on problems.
 * @param {string} dist
 * @param {any} store
 * @param {string} hosting
 */
function verifyStore(dist, store, hosting) {
  const missing = legalPlaceholders(store, operatorResult.operator, { hosting });
  const { preview } = previewGate({ store, operator: operatorResult.operator, env: process.env, legalPlaceholders: missing });
  const problems = checkBuiltStore(dist, store, { preview });
  for (const p of problems) {
    log.error(`${store.slug}: ${p}`);
    gh.error(`${store.slug}: ${p}`);
  }
  if (problems.length) fail(`post-build checks failed for ${store.slug} (${problems.length} problem(s))`);
  log.ok(`${store.slug}: post-build checks passed (${preview ? 'preview' : 'live'} mode)`);
}

/**
 * Build one Astro project with `npm run build`.
 * @param {string} dir   project folder
 * @param {Record<string,string>} env
 * @param {string} label
 */
async function buildProject(dir, env, label) {
  log.step(`build ${label}`);
  const started = Date.now();
  const code = await runNpm(['run', 'build', '--silent'], { cwd: dir, env: childEnv(env) });
  if (code !== 0) fail(`build of ${label} failed (exit ${code})`);
  const dist = join(dir, 'dist');
  if (!existsSync(join(dist, 'index.html'))) fail(`build of ${label} produced no dist/index.html`);
  log.ok(`${label} built in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  return dist;
}

// ---------------------------------------------------------------- cloudflare target
if (target === 'cloudflare') {
  checkLiveStores();
  const eligible = stores.filter((s) => s.status === 'live' || (includePreview && s.status === 'preview'));
  if (flag('--list')) {
    const list = eligible.map((s) => ({ slug: s.slug, project: cloudflareProject(s) }));
    console.log(JSON.stringify(list));
    if (githubOutput) appendFileSync(process.env.GITHUB_OUTPUT, `stores=${JSON.stringify(list)}\n`);
    process.exit(0);
  }
  const slug = option('--store');
  if (!slug) fail('--target cloudflare needs --store <slug> (or --list)');
  const store = stores.find((s) => s.slug === slug);
  if (!store) fail(`store "${slug}" is not in data/stores.json`);
  if (!['live', 'preview'].includes(store.status)) fail(`store "${slug}" has status "${store.status}"; only live or preview stores deploy to Cloudflare`);
  const dir = join(ROOT, 'stores', slug);
  if (!existsSync(join(dir, 'package.json'))) fail(`stores/${slug}/package.json does not exist`);
  const dist = await buildProject(
    dir,
    { SITE_ORIGIN: cloudflareOrigin(store), BASE_PREFIX: '', STORE_BASE: '/', HOSTING_PROVIDER: 'cloudflare-pages' },
    `${slug} (cloudflare: ${cloudflareOrigin(store)}/)`,
  );
  verifyStore(dist, store, 'cloudflare-pages');
  log.info(dist);
  if (githubOutput) appendFileSync(process.env.GITHUB_OUTPUT, `dir=${dist}\nproject=${cloudflareProject(store)}\n`);
  process.exit(0);
}

// ---------------------------------------------------------------- pages target
const origin = normalizeOrigin(process.env.SITE_ORIGIN);
const prefix = normalizePrefix(process.env.BASE_PREFIX);
if (prefix.includes(':')) {
  fail(`BASE_PREFIX looks like a converted Windows path ("${prefix}"). In Git Bash run with MSYS_NO_PATHCONV=1, or use PowerShell.`);
}
log.info(`target: GitHub Pages staging · SITE_ORIGIN=${origin || '(none)'} · BASE_PREFIX=${prefix || '(none)'}`);
checkLiveStores();

rmSync(SITE_DIR, { recursive: true, force: true });
mkdirSync(SITE_DIR, { recursive: true });
// GitHub Pages hosts staging only. Its stores never get the operator identity (name, address,
// email) unless STAGING_WITH_OPERATOR=1, so personal data is not public before a store sells
// (security review S6). The live gate above still reads OPERATOR_JSON from this process.
const stagingOperator = process.env.STAGING_WITH_OPERATOR === '1' ? {} : { OPERATOR_JSON: '' };
const pagesEnv = { SITE_ORIGIN: origin, BASE_PREFIX: prefix, HOSTING_PROVIDER: 'github-pages', ...stagingOperator };
/** @type {{slug: string, name: string, status: string, path: string, demo?: boolean}[]} */
const built = [];

const toBuild = stores.filter((s) => PAGES_STATUSES.includes(s.status));
for (const s of stores.filter((x) => BUILD_STATUSES.includes(x.status) && !PAGES_STATUSES.includes(x.status))) {
  log.info(`skip  ${s.slug}: status "${s.status}" is hosted on Cloudflare Pages, not GitHub Pages`);
}
for (const s of toBuild) {
  const dir = join(ROOT, 'stores', s.slug);
  if (!existsSync(join(dir, 'package.json'))) fail(`store "${s.slug}" (${s.status}) has no stores/${s.slug}/package.json`);
  const dist = await buildProject(dir, pagesEnv, s.slug);
  verifyStore(dist, s, 'github-pages');
  cpSync(dist, join(SITE_DIR, s.slug), { recursive: true });
  built.push({ slug: s.slug, name: s.name, status: s.status, path: `${prefix}/${s.slug}/` });
}

if (withTemplate) {
  const dir = join(ROOT, 'stores', '_template');
  const dist = await buildProject(dir, pagesEnv, '_template (DEMO)');
  const fixture = readJson(join(dir, 'store.fixture.json'));
  verifyStore(dist, { ...(fixture.store ?? fixture), demo: true }, 'github-pages');
  cpSync(dist, join(SITE_DIR, '_template'), { recursive: true });
  built.push({ slug: '_template', name: 'Reference template (DEMO)', status: 'preview', path: `${prefix}/_template/`, demo: true });
}

let dashboard = false;
const dashDir = join(ROOT, 'apps', 'dashboard');
if (skipDashboard) {
  log.info('skip  dashboard (--skip-dashboard)');
} else if (!existsSync(join(dashDir, 'package.json'))) {
  log.info('skip  dashboard (apps/dashboard/package.json does not exist yet)');
} else if (!readJson(join(dashDir, 'package.json')).scripts?.build) {
  log.warn('skip  dashboard (apps/dashboard/package.json has no "build" script)');
} else {
  const dist = await buildProject(dashDir, { ...pagesEnv, OPERATOR_JSON: '' }, 'dashboard');
  cpSync(dist, join(SITE_DIR, 'dashboard'), { recursive: true });
  dashboard = true;
}

// Root pages: minimal and noindex.
const liveStores = stores.filter((s) => s.status === 'live').map((s) => ({ name: s.name, url: s.url || `${cloudflareOrigin(s)}/` }));
writeFileSync(join(SITE_DIR, 'index.html'), rootIndex({ built, liveStores, dashboard, prefix }));
writeFileSync(join(SITE_DIR, '404.html'), root404({ built, prefix }));
writeFileSync(join(SITE_DIR, '.nojekyll'), '');
writeJson(join(SITE_DIR, 'build.json'), {
  built_at: new Date().toISOString(),
  commit: (process.env.GITHUB_SHA || '').slice(0, 12) || null,
  site_origin: origin || null,
  base_prefix: prefix,
  sites: built.map(({ slug, status, path }) => ({ slug, status, path })),
  dashboard: dashboard ? `${prefix}/dashboard/` : null,
});

log.step('done');
log.ok(`_site/ assembled: ${built.length} store(s)${dashboard ? ' + dashboard' : ''}`);

// ---------------------------------------------------------------- root HTML
/** @param {{built: any[], liveStores: any[], dashboard: boolean, prefix: string}} p */
function rootIndex({ built, liveStores, dashboard, prefix }) {
  const rows = [
    ...built.map((s) => `<li><a href="${escapeHtml(s.path)}">${escapeHtml(s.name)}</a> <small>(${escapeHtml(s.demo ? 'demo' : s.status)})</small></li>`),
    ...liveStores.map((s) => `<li><a href="${escapeHtml(s.url)}">${escapeHtml(s.name)}</a> <small>(live)</small></li>`),
  ];
  return page(
    'Portfolio',
    `<h1>Portfolio</h1>
<p>Staging area. Stores listed here are previews and do not accept orders.</p>
${rows.length ? `<ul>${rows.join('')}</ul>` : '<p>No stores yet.</p>'}
${dashboard ? `<p><a href="${escapeHtml(prefix)}/dashboard/">Dashboard</a></p>` : ''}`,
  );
}

/** @param {{built: any[], prefix: string}} p */
function root404({ built, prefix }) {
  const slugs = JSON.stringify(built.map((s) => s.slug));
  return page(
    'Page not found',
    `<h1>Page not found</h1>
<p id="msg">This page does not exist.</p>
<p><a id="home" href="${escapeHtml(prefix)}/">Overview</a></p>
<script>(function(){var p=${JSON.stringify(prefix)},s=${slugs};var rest=location.pathname.indexOf(p+'/')===0?location.pathname.slice(p.length+1):'';var slug=rest.split('/')[0];if(s.indexOf(slug)>=0){var a=document.getElementById('home');a.href=p+'/'+slug+'/';a.textContent='Go to the store home page';}})();</script>`,
  );
}

/** @param {string} title @param {string} body */
function page(title, body) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(title)}</title>
<style>body{font:16px/1.6 system-ui,sans-serif;max-width:40rem;margin:3rem auto;padding:0 1rem;color:#1d1b18;background:#faf8f5}a{color:#1f5a50}small{color:#5c5750}</style>
</head>
<body>
${body}
</body>
</html>
`;
}
