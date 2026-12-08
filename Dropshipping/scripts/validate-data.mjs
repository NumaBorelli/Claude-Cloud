#!/usr/bin/env node
// Validate every JSON file in data/ against schemas/ and check cross-references.
//
//   npm run validate            (exit 1 on errors; warnings never fail)
//   npm run validate -- --strict  (warnings fail too)
//
// Files that don't exist yet are tolerated (their cross-checks are skipped
// with a note). Cross-references checked:
//   products[].niche -> niches.json      products[].store -> stores.json
//   products[].supplier_offers[].supplier -> suppliers.json
//   stores[].niche -> niches.json        stores[] building/preview/live -> stores/<slug>/package.json
//   catalog/<slug>.json: store == file name, store exists, research_id -> products.json,
//                        price currency == store currency, local image files exist
//   content/<slug>.json: store exists, concepts[].catalog_item -> catalog/<slug>.json
//   unique ids everywhere

import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { getProvider, PROVIDERS } from '../packages/commerce/src/checkout/index.js';
import { validateAnalytics } from '../packages/commerce/src/analytics.js';
import { shipsToMismatch } from '../packages/commerce/src/preview.js';
import { BUILD_STATUSES, DATA, ROOT, gh, log, rel } from './lib/common.mjs';

const strict = process.argv.includes('--strict');
const SCHEMAS = join(ROOT, 'schemas');

/** @type {{file: string, msg: string}[]} */
const errors = [];
/** @type {{file: string, msg: string}[]} */
const warnings = [];
/** @type {string[]} */
const notes = [];
const err = (file, msg) => errors.push({ file, msg });
const warn = (file, msg) => warnings.push({ file, msg });

// ---------------------------------------------------------------- schemas
const ajv = new Ajv2020({ allErrors: true, strictTypes: false, allowUnionTypes: true });
addFormats(ajv);
for (const f of readdirSync(SCHEMAS).filter((f) => f.endsWith('.schema.json'))) {
  ajv.addSchema(JSON.parse(readFileSync(join(SCHEMAS, f), 'utf8')));
}
const validators = {
  niches: ajv.getSchema('niches.schema.json'),
  products: ajv.getSchema('products.schema.json'),
  suppliers: ajv.getSchema('suppliers.schema.json'),
  stores: ajv.getSchema('stores.schema.json'),
  store: ajv.getSchema('stores.schema.json#/$defs/store'),
  tasks: ajv.getSchema('tasks.schema.json'),
  catalog: ajv.getSchema('catalog.schema.json'),
  content: ajv.getSchema('content.schema.json'),
  health: ajv.getSchema('health.schema.json'),
  metrics: ajv.getSchema('metrics.schema.json'),
  analytics: ajv.getSchema('analytics.schema.json'),
};

/** Parse JSON, recording parse errors. */
function load(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    err(rel(file), `invalid JSON: ${e.message}`);
    return undefined;
  }
}

/** Validate data with a compiled schema, recording errors with JSON pointers. */
function check(validator, data, file) {
  if (data === undefined) return false;
  if (validator(data)) return true;
  for (const e of validator.errors ?? []) {
    const where = e.instancePath || '/';
    const extra = e.params?.allowedValues ? ` (${e.params.allowedValues.join(', ')})` : '';
    err(file, `${where} ${e.message}${extra}`);
  }
  return false;
}

/** Report duplicate values of `key` in a list. */
function unique(list, key, file, label) {
  const seen = new Set();
  for (const x of list ?? []) {
    const v = x?.[key];
    if (v === undefined) continue;
    if (seen.has(v)) err(file, `duplicate ${label} "${v}"`);
    seen.add(v);
  }
  return seen;
}

/** @param {string} name */
const dataFile = (name) => join(DATA, name);

// ---------------------------------------------------------------- top-level files
const files = {
  niches: dataFile('niches.json'),
  products: dataFile('products.json'),
  suppliers: dataFile('suppliers.json'),
  stores: dataFile('stores.json'),
  tasks: dataFile('tasks.json'),
};
/** @type {Record<string, any>} */
const db = {};
for (const [key, file] of Object.entries(files)) {
  if (!existsSync(file)) {
    notes.push(`${rel(file)} does not exist yet (skipped)`);
    continue;
  }
  const data = load(file);
  check(validators[key], data, rel(file));
  db[key] = data;
}

const niches = db.niches?.niches ?? null;
const products = db.products?.products ?? null;
const suppliers = db.suppliers?.suppliers ?? null;
const stores = db.stores?.stores ?? [];
const tasks = db.tasks?.tasks ?? [];

const nicheIds = niches ? unique(niches, 'id', 'data/niches.json', 'niche id') : null;
const productIds = products ? unique(products, 'id', 'data/products.json', 'product id') : null;
const supplierIds = suppliers ? unique(suppliers, 'id', 'data/suppliers.json', 'supplier id') : null;
const storeSlugs = unique(stores, 'slug', 'data/stores.json', 'store slug');
unique(tasks, 'id', 'data/tasks.json', 'task id');

// niches: score_total should be the sum of the scores
for (const n of niches ?? []) {
  if (n?.scores && typeof n.score_total === 'number') {
    const sum = Object.values(n.scores).reduce((a, b) => a + (Number(b) || 0), 0);
    if (sum !== n.score_total) warn('data/niches.json', `niche "${n.id}": score_total ${n.score_total} != sum of scores ${sum}`);
  }
}

// products
for (const p of products ?? []) {
  const where = 'data/products.json';
  if (!p || typeof p !== 'object') continue;
  if (nicheIds && p.niche && !nicheIds.has(p.niche)) err(where, `product "${p.id}": niche "${p.niche}" not found in data/niches.json`);
  if (!nicheIds && p.niche) notes.push(`product "${p.id}": niche not checked (no data/niches.json)`);
  if (p.store && !storeSlugs.has(p.store)) err(where, `product "${p.id}": store "${p.store}" not found in data/stores.json`);
  for (const o of p.supplier_offers ?? []) {
    if (supplierIds && o?.supplier && !supplierIds.has(o.supplier))
      err(where, `product "${p.id}": supplier "${o.supplier}" not found in data/suppliers.json`);
  }
  if (p.status === 'rejected' && !p.rejection_reason) warn(where, `product "${p.id}" is rejected without a rejection_reason`);
}
if (products && !suppliers) notes.push('supplier_offers[].supplier not checked (no data/suppliers.json)');

// ---------------------------------------------------------------- stores
const storeBySlug = new Map(stores.map((s) => [s.slug, s]));
for (const s of stores) {
  const where = 'data/stores.json';
  if (!s || typeof s !== 'object') continue;
  if (s.niche && nicheIds && !nicheIds.has(s.niche)) err(where, `store "${s.slug}": niche "${s.niche}" not found in data/niches.json`);
  if (s.path && s.path !== `stores/${s.slug}`) warn(where, `store "${s.slug}": path "${s.path}" differs from "stores/${s.slug}"`);
  if (BUILD_STATUSES.includes(s.status) && !existsSync(join(ROOT, 'stores', s.slug, 'package.json')))
    err(where, `store "${s.slug}" has status "${s.status}" but stores/${s.slug}/package.json does not exist (build would fail)`);
  checkStoreConfig(s, where);
}

/** Provider-level checks shared by stores.json and the template fixture. */
function checkStoreConfig(s, where) {
  const c = s.checkout ?? {};
  if (c.provider && PROVIDERS[c.provider] && ['configured', 'tested'].includes(c.status)) {
    for (const p of getProvider(c.provider).validateConfig(c)) err(where, `store "${s.slug}": ${p}`);
  }
  for (const p of validateAnalytics(s.analytics)) err(where, `store "${s.slug}": ${p}`);
  const mismatch = shipsToMismatch(s);
  if (mismatch) (s.status === 'live' ? err : warn)(where, `store "${s.slug}": policies.ships_to must match markets (${mismatch})`);
  if (s.status === 'live') {
    if (c.status !== 'tested' || c.provider === 'none')
      err(where, `store "${s.slug}" is live but checkout is not "tested" (docs/DECISIONS.md D4)`);
    warn(where, `store "${s.slug}" is live: the build also requires OPERATOR_JSON and complete policies`);
  }
}

// Template fixture (DEMO, not in stores.json)
const fixtureFile = join(ROOT, 'stores', '_template', 'store.fixture.json');
if (existsSync(fixtureFile)) {
  const fixture = load(fixtureFile);
  if (fixture) {
    const entry = fixture.store ?? fixture;
    if (entry.slug !== '_template') err(rel(fixtureFile), 'slug must be "_template"');
    check(validators.store, { ...entry, slug: 'template' }, rel(fixtureFile));
    if (entry.status === 'live') err(rel(fixtureFile), 'the DEMO fixture can never be live');
    checkStoreConfig(entry, rel(fixtureFile));
  }
}

// ---------------------------------------------------------------- catalogs
/** @type {Map<string, Set<string>>} */
const catalogIds = new Map();
/** store slug -> ids of addon_only items */
const addonIds = new Map();
for (const file of listJson('catalog')) {
  const where = rel(file);
  const slug = basename(file, '.json');
  const data = load(file);
  if (!check(validators.catalog, data, where) && !data) continue;
  if (!data || typeof data !== 'object') continue;
  if (data.store !== slug) err(where, `"store" is "${data.store}" but the file name says "${slug}"`);
  const isTemplate = slug === '_template';
  let store = storeBySlug.get(slug);
  if (isTemplate) {
    if (!data.demo) err(where, 'the template catalog must be marked "demo": true');
    store = existsSync(fixtureFile) ? (load(fixtureFile)?.store ?? load(fixtureFile)) : null;
  } else if (!store) {
    err(where, `store "${slug}" is not registered in data/stores.json`);
  }
  if (data.demo && !isTemplate) err(where, '"demo": true is only allowed in data/catalog/_template.json');
  const ids = unique(data.items, 'id', where, 'item id');
  catalogIds.set(slug, ids);
  addonIds.set(slug, new Set((data.items ?? []).filter((i) => i?.addon_only === true).map((i) => i.id)));
  const listed = (data.items ?? []).filter((i) => i?.status === 'listed');
  if (listed.length && listed.every((i) => i.addon_only === true)) err(where, 'every listed item is addon_only: nothing can be ordered');
  const publicDir = join(ROOT, 'stores', slug, 'public');
  for (const item of data.items ?? []) {
    if (!item || typeof item !== 'object') continue;
    const label = `item "${item.id}"`;
    if (!isTemplate && item.research_id) {
      if (productIds && !productIds.has(item.research_id))
        err(where, `${label}: research_id "${item.research_id}" not found in data/products.json`);
      if (!productIds) notes.push(`${where} ${label}: research_id not checked (no data/products.json)`);
    }
    if (!isTemplate && !item.research_id && item.status === 'listed') warn(where, `${label} is listed without a research_id`);
    // bundle: descriptive component list (research ids from data/products.json)
    for (const part of item.bundle?.items ?? []) {
      if (isTemplate || !part?.research_id) continue;
      if (productIds && !productIds.has(part.research_id)) err(where, `${label}: bundle component "${part.research_id}" not found in data/products.json`);
    }
    if (item.bundle && item.addon_only) warn(where, `${label}: a bundle marked addon_only is unusual; check the flag`);
    if (store && item.price?.currency && store.currency && item.price.currency !== store.currency)
      err(where, `${label}: price currency ${item.price.currency} differs from the store currency ${store.currency}`);
    if (item.compare_at) {
      if (item.compare_at.amount <= item.price?.amount) err(where, `${label}: compare_at must be higher than price`);
      // PBV: a comparison price needs evidence that it was really charged (launch gate B2).
      const ev = item.compare_at_evidence;
      const days = ev?.from && ev?.to ? (Date.parse(ev.to) - Date.parse(ev.from)) / 86400000 : 0;
      if (!ev?.source || days < 30) {
        (store?.status === 'live' ? err : warn)(where, `${label}: compare_at needs compare_at_evidence {from, to, source} covering at least 30 days (PBV)`);
      }
    }
    unique(item.variants, 'id', where, `variant id in ${label}`);
    for (const img of item.images ?? []) {
      if (!img?.src || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(img.src)) continue; // schema reports external URLs
      const path = join(publicDir, img.src.replace(/^\/+/, ''));
      if (!existsSync(join(ROOT, 'stores', slug))) {
        notes.push(`${where} ${label}: image not checked (stores/${slug}/ does not exist yet)`);
      } else if (!existsSync(path)) {
        err(where, `${label}: image file stores/${slug}/public/${img.src.replace(/^\/+/, '')} does not exist`);
      } else if (statSync(path).size > 1024 * 1024) {
        warn(where, `${label}: image ${img.src} is larger than 1 MB; compress it (aim for < 200 KB)`);
      }
      // Images that go into Product JSON-LD (kind "product", or depicts_product: an exact render of the item sold) need a source.
      if ((img.kind === 'product' || img.depicts_product === true) && !img.source) warn(where, `${label}: product image ${img.src} has no "source" (where it came from / permission)`);
    }
  }
}

// Stripe payment-link and price keys should reference catalog items
for (const s of stores) {
  const ids = catalogIds.get(s?.slug);
  if (!ids) continue;
  for (const field of ['payment_links', 'stripe_prices']) {
    for (const key of Object.keys(s?.checkout?.[field] ?? {})) {
      if (!ids.has(key.split('::')[0])) warn('data/stores.json', `store "${s.slug}": ${field} key "${key}" is not a catalog item id`);
      // An add-on may never be bought alone, and a payment link checks out exactly one item.
      if (field === 'payment_links' && addonIds.get(s.slug)?.has(key.split('::')[0]))
        err('data/stores.json', `store "${s.slug}": payment_links key "${key}" is an addon_only item; add-ons get no standalone payment link`);
    }
  }
}

// ---------------------------------------------------------------- content
for (const file of listJson('content')) {
  const where = rel(file);
  const slug = basename(file, '.json');
  const data = load(file);
  check(validators.content, data, where);
  if (!data || typeof data !== 'object') continue;
  if (data.store !== slug) err(where, `"store" is "${data.store}" but the file name says "${slug}"`);
  if (!storeBySlug.has(slug)) err(where, `store "${slug}" is not registered in data/stores.json`);
  unique(data.concepts, 'id', where, 'concept id');
  const ids = catalogIds.get(slug);
  for (const c of data.concepts ?? []) {
    if (!c?.catalog_item) continue;
    if (!ids) err(where, `concept "${c.id}": catalog_item "${c.catalog_item}" but data/catalog/${slug}.json does not exist`);
    else if (!ids.has(c.catalog_item)) err(where, `concept "${c.id}": catalog_item "${c.catalog_item}" not found in data/catalog/${slug}.json`);
  }
}

// ---------------------------------------------------------------- metrics
for (const file of listJson('metrics')) {
  const data = load(file);
  const name = basename(file);
  check(name === 'health.json' ? validators.health : name === 'analytics.json' ? validators.analytics : validators.metrics, data, rel(file));
}

// ---------------------------------------------------------------- unknown files
const known = new Set(['niches.json', 'products.json', 'suppliers.json', 'stores.json', 'tasks.json', 'catalog', 'content', 'metrics']);
if (existsSync(DATA)) {
  for (const name of readdirSync(DATA)) {
    if (name.startsWith('.')) continue;
    if (!known.has(name)) warn(`data/${name}`, 'no schema for this file or folder (add one in schemas/ or move it)');
  }
}

// ---------------------------------------------------------------- report
/** @param {string} dir */
function listJson(dir) {
  const full = join(DATA, dir);
  if (!existsSync(full)) return [];
  return readdirSync(full)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => join(full, f));
}

for (const n of [...new Set(notes)]) log.info(`note  ${n}`);
for (const w of warnings) {
  log.warn(`${w.file}: ${w.msg}`);
  gh.warning(w.msg, `Dropshipping/${w.file}`);
}
for (const e of errors) {
  log.error(`${e.file}: ${e.msg}`);
  gh.error(e.msg, `Dropshipping/${e.file}`);
}
const failed = errors.length > 0 || (strict && warnings.length > 0);
log.info(`\nvalidate-data: ${errors.length} error(s), ${warnings.length} warning(s)${strict ? ' (strict)' : ''}`);
process.exit(failed ? 1 : 0);
