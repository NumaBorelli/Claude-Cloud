// Build-time data access (Node only: uses node:fs). Never import this module
// from a browser <script>; use format.js / cart.js there.
//
// The project root (the folder that contains data/ and the root package.json
// with "workspaces") is found from PORTFOLIO_ROOT, or by walking up from the
// current working directory (Astro builds run with cwd = the store folder).

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export { formatPrice, localeFor, toMinor, fromMinor } from './format.js';
export { isPreview, previewGate } from './preview.js';

/** @type {string|null} */
let cachedRoot = null;

/**
 * Locate the portfolio root.
 * @param {string} [start]
 * @returns {string}
 */
export function findRoot(start) {
  if (process.env.PORTFOLIO_ROOT) return resolve(process.env.PORTFOLIO_ROOT);
  if (!start && cachedRoot) return cachedRoot;
  let dir = resolve(start ?? process.cwd());
  for (;;) {
    const pkg = join(dir, 'package.json');
    if (existsSync(join(dir, 'data')) && existsSync(pkg)) {
      try {
        if (JSON.parse(readFileSync(pkg, 'utf8')).workspaces) {
          if (!start) cachedRoot = dir;
          return dir;
        }
      } catch {
        /* keep walking */
      }
    }
    const parent = dirname(dir);
    if (parent === dir) {
      throw new Error(
        'Could not find the portfolio root (a folder with data/ and a package.json with "workspaces"). Set PORTFOLIO_ROOT.',
      );
    }
    dir = parent;
  }
}

/**
 * Absolute path of a file in data/.
 * @param {...string} parts
 */
export function dataPath(...parts) {
  return join(findRoot(), 'data', ...parts);
}

/**
 * Read and parse a JSON file. Returns `fallback` when the file does not exist;
 * throws with the file path when it exists but is invalid.
 * @template T
 * @param {string} file
 * @param {T} [fallback]
 * @returns {any}
 */
export function readJson(file, fallback) {
  if (!existsSync(file)) {
    if (fallback !== undefined) return fallback;
    throw new Error(`Missing file: ${file}`);
  }
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    throw new Error(`Invalid JSON in ${file}: ${/** @type {Error} */ (err).message}`);
  }
}

/** @returns {any[]} every entry of data/stores.json */
export function loadStores() {
  return readJson(dataPath('stores.json'), { stores: [] }).stores ?? [];
}

/**
 * The store entry for a slug from data/stores.json. If the slug is not
 * registered there and the store folder has a `store.fixture.json` (only the
 * reference template has one), that DEMO fixture is returned with `demo: true`.
 * @param {string} slug
 */
export function loadStore(slug) {
  const entry = loadStores().find((s) => s.slug === slug);
  if (entry) return withDefaults(entry);
  const fixture = join(findRoot(), 'stores', slug, 'store.fixture.json');
  if (existsSync(fixture)) {
    const data = readJson(fixture);
    return withDefaults({ ...(data.store ?? data), demo: true });
  }
  throw new Error(`Store "${slug}" is not registered in data/stores.json (and has no store.fixture.json).`);
}

/** @param {any} s */
function withDefaults(s) {
  return {
    markets: ['CH'],
    currency: 'CHF',
    languages: ['en'],
    tagline: '',
    url: null,
    notes: '',
    ...s,
    checkout: { provider: 'none', status: 'awaiting-configuration', ...(s.checkout ?? {}) },
    analytics: { provider: 'none', ...(s.analytics ?? {}) },
    contact: { form_endpoint: null, form_provider: null, form_privacy_url: null, ...(s.contact ?? {}) },
    policies: { ...(s.policies ?? {}) },
  };
}

/**
 * data/catalog/<slug>.json, or an empty catalog when the file does not exist yet.
 * @param {string} slug
 */
export function loadCatalog(slug) {
  const catalog = readJson(dataPath('catalog', `${slug}.json`), { updated: null, store: slug, items: [] });
  return { ...catalog, items: Array.isArray(catalog.items) ? catalog.items : [] };
}

/**
 * Items that may be shown in the store (status `listed`).
 * @param {{items: any[]}} catalog
 */
export function listedItems(catalog) {
  return catalog.items.filter((i) => i.status === 'listed');
}

/** @returns {any[]} data/products.json products, or [] */
export function loadProducts() {
  return readJson(dataPath('products.json'), { products: [] }).products ?? [];
}

/** @returns {any[]} data/niches.json niches, or [] */
export function loadNiches() {
  return readJson(dataPath('niches.json'), { niches: [] }).niches ?? [];
}

/** @returns {any[]} data/suppliers.json suppliers, or [] */
export function loadSuppliers() {
  return readJson(dataPath('suppliers.json'), { suppliers: [] }).suppliers ?? [];
}

/**
 * Today's date as YYYY-MM-DD (UTC).
 * @param {Date} [d]
 */
export function isoDate(d = new Date()) {
  return d.toISOString().slice(0, 10);
}
