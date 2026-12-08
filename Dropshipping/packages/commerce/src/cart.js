// Browser cart: one localStorage entry per store, no cookies.
// Emits a `cart:change` CustomEvent on `window` (detail: {store, items, count,
// subtotal, subtotalMinor}) after every change, including changes made in
// another tab (via the `storage` event).

import {
  addLine,
  countLines,
  removeLine,
  sanitizeLines,
  setLineQty,
  subtotal,
  subtotalMinor,
} from './cart-math.js';

export const CART_EVENT = 'cart:change';
export const STORAGE_PREFIX = 'portfolio-cart:';

/**
 * @typedef {import('./cart-math.js').CartLine} CartLine
 * @typedef {{ getItem(k: string): string|null, setItem(k: string, v: string): void, removeItem(k: string): void }} StorageLike
 */

/** @returns {StorageLike|null} */
function defaultStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probe = '__portfolio_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null; // private mode or storage disabled: fall back to memory
  }
}

/**
 * Create the cart for one store.
 * @param {string} storeSlug
 * @param {{ storage?: StorageLike|null, target?: EventTarget|null }} [options]
 */
export function createCart(storeSlug, options = {}) {
  const key = STORAGE_PREFIX + storeSlug;
  const storage = options.storage !== undefined ? options.storage : defaultStorage();
  const target =
    options.target !== undefined ? options.target : typeof window !== 'undefined' ? window : null;
  /** @type {CartLine[]} */
  let memory = [];

  /** @returns {CartLine[]} */
  function read() {
    if (!storage) return memory;
    try {
      return sanitizeLines(JSON.parse(storage.getItem(key) || '[]'));
    } catch {
      return [];
    }
  }

  /** @param {CartLine[]} lines */
  function emit(lines) {
    if (!target || typeof CustomEvent === 'undefined') return;
    target.dispatchEvent(
      new CustomEvent(CART_EVENT, {
        detail: {
          store: storeSlug,
          items: lines,
          count: countLines(lines),
          subtotal: subtotal(lines),
          subtotalMinor: subtotalMinor(lines),
        },
      }),
    );
  }

  /** @param {CartLine[]} lines */
  function write(lines) {
    memory = lines;
    if (storage) {
      try {
        if (lines.length) storage.setItem(key, JSON.stringify(lines));
        else storage.removeItem(key);
      } catch {
        /* quota exceeded: keep the in-memory copy */
      }
    }
    emit(lines);
    return lines;
  }

  // Cross-tab sync.
  if (target && typeof target.addEventListener === 'function') {
    target.addEventListener('storage', (/** @type {any} */ e) => {
      if (e && e.key === key) emit(read());
    });
  }

  return {
    storeSlug,
    storageKey: key,
    /** @returns {CartLine[]} */
    items: () => read(),
    count: () => countLines(read()),
    subtotal: () => subtotal(read()),
    subtotalMinor: () => subtotalMinor(read()),
    /**
     * @param {Omit<CartLine,'key'|'qty'>} item
     * @param {number} [qty]
     */
    add: (item, qty = 1) => write(addLine(read(), item, qty)),
    /** @param {string} lineKey */
    remove: (lineKey) => write(removeLine(read(), lineKey)),
    /** @param {string} lineKey @param {number} qty */
    setQty: (lineKey, qty) => write(setLineQty(read(), lineKey, qty)),
    clear: () => write([]),
    /** Replace all lines (used after re-pricing against the catalog). @param {CartLine[]} lines */
    replace: (lines) => write(sanitizeLines(lines)),
    /**
     * Subscribe to changes of this store's cart. Returns an unsubscribe function.
     * @param {(detail: any) => void} callback
     */
    onChange(callback) {
      if (!target) return () => {};
      const handler = (/** @type {any} */ e) => {
        if (e.detail?.store === storeSlug) callback(e.detail);
      };
      target.addEventListener(CART_EVENT, handler);
      return () => target.removeEventListener(CART_EVENT, handler);
    },
  };
}
