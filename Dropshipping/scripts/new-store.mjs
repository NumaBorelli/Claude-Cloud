#!/usr/bin/env node
// Create a new store from the reference template.
//
//   npm run new-store -- <slug> "<Name>" [--niche <niche-id>] [--lang de|en] [--no-install]
//
// 1. copies stores/_template -> stores/<slug> (without build output, the DEMO
//    fixture and the demo images)
// 2. rewrites the package name and the slug (store.config.mjs)
// 3. appends a store entry with status "building" to data/stores.json
// 4. creates data/catalog/<slug>.json (empty skeleton) if it does not exist
// 5. runs `npm install` at the root so the new workspace is linked and
//    package-lock.json stays in sync for `npm ci` (skip with --no-install;
//    then run it yourself before committing)

import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { SLUG_PATTERN } from '../packages/commerce/src/paths.js';
import { DATA, ROOT, log, readJson, runNpm, today, writeJson } from './lib/common.mjs';

const args = process.argv.slice(2);
const positional = args.filter((a, i) => !a.startsWith('--') && !['--niche', '--lang'].includes(args[i - 1]));
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const [slug, name] = positional;
const niche = opt('--niche') ?? null;
const lang = opt('--lang') ?? 'de';

function usage(msg) {
  if (msg) log.error(msg);
  log.info('usage: npm run new-store -- <slug> "<Name>" [--niche <niche-id>] [--lang de|en] [--no-install]');
  process.exit(1);
}

if (!slug || !name) usage('slug and name are required');
if (!SLUG_PATTERN.test(slug)) usage(`slug "${slug}" must be kebab-case (a-z, 0-9, single hyphens)`);
if (['dashboard', 'template', 'assets'].includes(slug)) usage(`slug "${slug}" is reserved`);
if (!['de', 'en'].includes(lang)) usage('--lang must be de or en');

const src = join(ROOT, 'stores', '_template');
const dest = join(ROOT, 'stores', slug);
const storesFile = join(DATA, 'stores.json');
const registry = readJson(storesFile, { updated: today(), stores: [] });
if (existsSync(dest)) usage(`stores/${slug} already exists`);
if (registry.stores.some((s) => s.slug === slug)) usage(`"${slug}" is already registered in data/stores.json`);
if (niche && !SLUG_PATTERN.test(niche)) usage(`niche "${niche}" must be a kebab-case niche id`);

// 1. copy
const SKIP = new Set(['node_modules', 'dist', '.astro', 'store.fixture.json']);
cpSync(src, dest, {
  recursive: true,
  filter: (from) => {
    const rel = relative(src, from).split(sep);
    if (rel.some((part) => SKIP.has(part))) return false;
    return !(rel[0] === 'public' && rel[1] === 'images' && rel[2] === 'demo');
  },
});

// 2. package name and slug
const pkgFile = join(dest, 'package.json');
const pkg = JSON.parse(readFileSync(pkgFile, 'utf8'));
pkg.name = `@portfolio/store-${slug}`;
pkg.description = `${name}: store built on @portfolio/commerce (forked from stores/_template).`;
writeJson(pkgFile, pkg);
const configFile = join(dest, 'store.config.mjs');
writeFileSync(configFile, readFileSync(configFile, 'utf8').replace(/STORE_SLUG = '[^']*'/, `STORE_SLUG = '${slug}'`));
const readme = join(dest, 'README.md');
if (existsSync(readme)) {
  writeFileSync(readme, readFileSync(readme, 'utf8').replace(/^# .*$/m, `# ${name} (stores/${slug})`));
}

// 3. registry entry (CH-only, German-first at launch; see research/legal/)
registry.stores.push({
  slug,
  name,
  niche,
  status: 'building',
  tagline: '',
  markets: ['CH'],
  currency: 'CHF',
  languages: lang === 'de' ? ['de', 'en'] : ['en', 'de'],
  path: `stores/${slug}`,
  url: null,
  checkout: { provider: 'none', status: 'awaiting-configuration' },
  analytics: { provider: 'none' },
  contact: { form_endpoint: null, form_provider: null, form_privacy_url: null },
  policies: {
    ships_to: ['CH'],
    ships_from: null,
    processing_days: null,
    delivery_days: null,
    shipping_fee: null,
    free_shipping_from: null,
    duties: null,
    returns_window_days: null,
    return_shipping_paid_by: null,
    refund_days: null,
    return_to: null,
  },
  created: today(),
  notes: '',
});
registry.updated = today();
writeJson(storesFile, registry);

// 4. catalog skeleton
const catalogFile = join(DATA, 'catalog', `${slug}.json`);
if (!existsSync(catalogFile)) writeJson(catalogFile, { updated: today(), store: slug, items: [] });

log.ok(`created stores/${slug}, registered "${name}" (status building), data/catalog/${slug}.json`);

// 5. link the workspace and update package-lock.json
if (args.includes('--no-install')) {
  log.warn('skipped npm install: run `npm install` at the project root before committing (package-lock.json must list the new workspace for npm ci).');
} else {
  const code = await runNpm(['install', '--no-audit', '--no-fund'], { cwd: ROOT });
  if (code !== 0) {
    log.error('npm install failed; run it manually at the project root.');
    process.exit(code);
  }
}

log.info(`
Next steps:
  1. Brand the store: stores/${slug}/src/styles/tokens.css (design tokens), components, copy.
  2. Fill data/catalog/${slug}.json (research_id must exist in data/products.json).
  3. Fill the policies of "${slug}" in data/stores.json (placeholders show until then).
  4. npm run validate && npm run build && npm run check-links
`);
