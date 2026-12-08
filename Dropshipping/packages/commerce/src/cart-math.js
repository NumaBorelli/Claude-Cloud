// Pure cart arithmetic. Isomorphic, no DOM, no storage. Unit-tested.
// The browser cart (cart.js) persists the result of these functions.

import { fromMinor, toMinor } from './format.js';

export const MAX_QTY = 99;
export const MAX_LINES = 50;

/**
 * @typedef {object} CartLine
 * @property {string} key            id, or id::variant
 * @property {string} id             catalog item id
 * @property {string|null} variant   variant id or null
 * @property {string} title
 * @property {string|null} [variant_label]
 * @property {number} price          unit price, major units
 * @property {string} currency
 * @property {number} qty            1..MAX_QTY
 * @property {string|null} [image]   site-relative image src
 * @property {string|null} [url]     product page URL
 * @property {boolean} [addon_only]  catalog addon_only: may only be bought together with a main item
 */

/**
 * @param {string} id
 * @param {string|null|undefined} [variant]
 */
export function lineKey(id, variant) {
  return variant ? `${id}::${variant}` : String(id);
}

/**
 * Clamp a quantity to an integer in 0..MAX_QTY.
 * @param {unknown} qty
 */
export function clampQty(qty) {
  const n = Math.floor(Number(qty));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(MAX_QTY, n);
}

// Cart lines come back from localStorage, which any script on the same origin
// can write (on GitHub Pages every store and the dashboard share one origin).
// `url` becomes an <a href> and `image` an <img src>, so only paths on this
// site are kept (security review S9). Browsers drop tabs and newlines inside
// URLs, strip leading control characters and spaces, and read "\" as "/", so
// those characters are refused outright.
const UNSAFE_URL_CHARS = /[\x00-\x20\x7f\\]/; // C0 controls, space, DEL, backslash

/**
 * Root-relative site path such as '/Claude-Cloud/niton/products/x/' (what
 * productPath() builds): one leading slash, no scheme, not protocol-relative.
 * @param {unknown} value
 * @returns {string|null}
 */
export function safeSitePath(value) {
  if (typeof value !== 'string' || UNSAFE_URL_CHARS.test(value)) return null;
  return /^\/(?!\/)/.test(value) ? value : null;
}

/**
 * Image path relative to the store base, such as 'images/posters/x.webp' (the
 * catalog's `src`; the cart UI prefixes the base). A root-relative path is
 * allowed too. No scheme (javascript:, data:, https:) and not protocol-relative.
 * @param {unknown} value
 * @returns {string|null}
 */
export function safeImagePath(value) {
  if (typeof value !== 'string' || !value || UNSAFE_URL_CHARS.test(value)) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith('//')) return null;
  return value;
}

/**
 * Keep only well-formed lines (storage can be stale or tampered with).
 * @param {unknown} raw
 * @returns {CartLine[]}
 */
export function sanitizeLines(raw) {
  if (!Array.isArray(raw)) return [];
  /** @type {CartLine[]} */
  const out = [];
  const seen = new Set();
  for (const l of raw) {
    if (!l || typeof l !== 'object') continue;
    const id = typeof l.id === 'string' ? l.id : '';
    const price = Number(l.price);
    const qty = clampQty(l.qty);
    if (!id || !Number.isFinite(price) || price < 0 || qty < 1) continue;
    const variant = typeof l.variant === 'string' && l.variant ? l.variant : null;
    const key = lineKey(id, variant);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      key,
      id,
      variant,
      title: typeof l.title === 'string' ? l.title : id,
      variant_label: typeof l.variant_label === 'string' ? l.variant_label : null,
      price,
      currency: typeof l.currency === 'string' ? l.currency : 'CHF',
      qty,
      image: safeImagePath(l.image),
      url: safeSitePath(l.url),
      addon_only: l.addon_only === true,
    });
    if (out.length >= MAX_LINES) break;
  }
  return out;
}

/**
 * Add qty of an item; merges with an existing line of the same key.
 * @param {CartLine[]} lines
 * @param {Omit<CartLine, 'key'|'qty'> & {qty?: number}} item
 * @param {number} [qty]
 * @returns {CartLine[]}
 */
export function addLine(lines, item, qty = 1) {
  const add = clampQty(qty);
  if (add < 1) return lines.slice();
  const key = lineKey(item.id, item.variant ?? null);
  const existing = lines.find((l) => l.key === key);
  if (existing) {
    return lines.map((l) => (l.key === key ? { ...l, ...pickItem(item), qty: clampQty(l.qty + add) } : l));
  }
  if (lines.length >= MAX_LINES) return lines.slice();
  return [...lines, { ...pickItem(item), key, qty: add }];
}

/**
 * @param {Omit<CartLine, 'key'|'qty'>} item
 */
function pickItem(item) {
  return {
    id: String(item.id),
    variant: item.variant ?? null,
    title: String(item.title ?? item.id),
    variant_label: item.variant_label ?? null,
    price: Number(item.price),
    currency: String(item.currency ?? 'CHF'),
    image: item.image ?? null,
    url: item.url ?? null,
    addon_only: item.addon_only === true,
  };
}

/**
 * Set the quantity of a line; 0 or less removes it.
 * @param {CartLine[]} lines
 * @param {string} key
 * @param {number} qty
 */
export function setLineQty(lines, key, qty) {
  const q = clampQty(qty);
  if (q < 1) return removeLine(lines, key);
  return lines.map((l) => (l.key === key ? { ...l, qty: q } : l));
}

/**
 * @param {CartLine[]} lines
 * @param {string} key
 */
export function removeLine(lines, key) {
  return lines.filter((l) => l.key !== key);
}

/** Total number of units. @param {CartLine[]} lines */
export function countLines(lines) {
  return lines.reduce((n, l) => n + l.qty, 0);
}

/** Subtotal in minor units (integer). @param {CartLine[]} lines */
export function subtotalMinor(lines) {
  return lines.reduce((sum, l) => sum + toMinor(l.price) * l.qty, 0);
}

/** Subtotal in major units. @param {CartLine[]} lines */
export function subtotal(lines) {
  return fromMinor(subtotalMinor(lines));
}

/**
 * Shipping fee in minor units for a subtotal, from store policies.
 * Returns null when the policy is unknown (the UI then says "calculated later").
 * @param {number} subtotalMinorValue
 * @param {{shipping_fee?: {amount:number}|null, free_shipping_from?: {amount:number}|null}|null|undefined} policies
 * @returns {number|null}
 */
export function shippingMinor(subtotalMinorValue, policies) {
  const fee = policies?.shipping_fee;
  if (!fee || !Number.isFinite(Number(fee.amount))) return null;
  const free = policies?.free_shipping_from;
  if (free && Number.isFinite(Number(free.amount)) && subtotalMinorValue >= toMinor(free.amount)) return 0;
  return subtotalMinorValue > 0 ? toMinor(fee.amount) : 0;
}

/**
 * Re-price lines against the current catalog: updates title/price/image,
 * drops lines whose item or variant is no longer listed.
 * @param {CartLine[]} lines
 * @param {Record<string, {title:string, price:number, currency:string, image?:string|null, url?:string|null, variants?: Record<string, {label:string, price:number}>}>} catalog  keyed by item id
 * @returns {{ lines: CartLine[], changed: boolean }}
 */
export function reconcileLines(lines, catalog) {
  let changed = false;
  /** @type {CartLine[]} */
  const out = [];
  for (const l of lines) {
    // Own properties only: an id such as "__proto__" or "constructor" must not
    // resolve to Object.prototype members (security review S9).
    const item = catalog && Object.hasOwn(catalog, l.id) ? catalog[l.id] : null;
    if (!item) {
      changed = true;
      continue;
    }
    let price = item.price;
    let variantLabel = null;
    if (l.variant) {
      const v = item.variants && Object.hasOwn(item.variants, l.variant) ? item.variants[l.variant] : null;
      if (!v) {
        changed = true;
        continue;
      }
      price = v.price ?? item.price;
      variantLabel = v.label;
    }
    const next = {
      ...l,
      title: item.title,
      price,
      currency: item.currency,
      variant_label: variantLabel,
      image: item.image ?? null,
      url: item.url ?? l.url ?? null,
      addon_only: item.addon_only === true,
    };
    if (next.price !== l.price || next.title !== l.title || next.currency !== l.currency || next.addon_only !== (l.addon_only === true)) changed = true;
    out.push(next);
  }
  return { lines: out, changed };
}

/**
 * Add-on rule (catalog `addon_only`): add-on items can only be ordered
 * together with at least one main (non-add-on) item. An empty cart is "ok"
 * here (emptiness is checked elsewhere).
 * @param {CartLine[]} lines
 * @returns {{ok: boolean, addons: CartLine[]}}  addons = the add-on lines when the rule fails
 */
export function addonRule(lines) {
  const addons = lines.filter((l) => l.addon_only === true);
  const ok = addons.length === 0 || addons.length < lines.length;
  return { ok, addons: ok ? [] : addons };
}
