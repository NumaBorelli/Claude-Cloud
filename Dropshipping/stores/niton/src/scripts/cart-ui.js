// Cart island: header badge, add-to-cart forms, cart drawer.
// Loaded on every page (via CartDrawer.astro). Vanilla JS, no framework.
// All DOM is built with textContent/attributes (no innerHTML with data).

import { createCart } from '@portfolio/commerce/cart';
import { countLines, lineKey, reconcileLines, subtotal } from '@portfolio/commerce/cart-math';
import { cartPriceList } from '@portfolio/commerce/checkout-catalog';
import { formatPrice } from '@portfolio/commerce/format';
import { trackEvent } from '@portfolio/commerce/analytics';

const root = document.documentElement;
export const slug = root.dataset.store || 'store';
export const locale = root.dataset.locale || 'de-CH';
export const currency = root.dataset.currency || 'CHF';
export const base = root.dataset.base || '/';

/** @type {Record<string, string>} */
export const strings = (() => {
  try {
    return JSON.parse(document.getElementById('ui-strings')?.textContent || '{}');
  } catch {
    return {};
  }
})();

export const cart = createCart(slug);
/** @param {number} amount @param {string} [cur] */
export const money = (amount, cur) => formatPrice(amount, cur || currency, locale);
/** @param {string} tpl @param {Record<string, string|number>} vars */
export const fill = (tpl, vars) => String(tpl ?? '').replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));

/** Announce a message to screen readers. @param {string} msg */
export function announce(msg) {
  const el = document.querySelector('[data-cart-status]');
  if (!el) return;
  el.textContent = '';
  window.setTimeout(() => (el.textContent = msg), 50);
}

/**
 * @param {string} tag
 * @param {Record<string, string>} [attrs]
 * @param {(Node|string|null|undefined|false)[]} [children]
 */
export function h(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null) continue;
    if (k === 'class') el.className = v;
    else el.setAttribute(k, v);
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return el;
}

const svg = (d) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('width', '16');
  s.setAttribute('height', '16');
  s.setAttribute('fill', 'none');
  s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '1.8');
  s.setAttribute('stroke-linecap', 'round');
  s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d);
  s.append(p);
  return s;
};

const LINE_CONTROLS = ['data-qty-dec', 'data-qty-inc', 'data-remove'];

/** Which line control has the focus, so a re-render can put it back. @param {HTMLElement} list */
function focusedControl(list) {
  const el = document.activeElement;
  if (!(el instanceof HTMLElement) || !list.contains(el)) return null;
  const line = el.closest('[data-key]');
  if (!line) return null;
  return {
    key: line.getAttribute('data-key') || '',
    index: [...list.children].indexOf(line),
    attr: LINE_CONTROLS.find((a) => el.hasAttribute(a)) ?? null,
  };
}

/**
 * Put the focus back on the same control of the same line; if that line is
 * gone (removed), on the same control of the line now in its place; if the
 * list is empty, on `fallback`.
 * @param {HTMLElement} list
 * @param {{key: string, index: number, attr: string|null}|null} f
 * @param {HTMLElement|null} [fallback]
 */
function restoreFocus(list, f, fallback) {
  if (!f) return;
  const esc = (/** @type {string} */ s) => (window.CSS?.escape ? window.CSS.escape(s) : s.replace(/["\\]/g, '\\$&'));
  const line = list.querySelector(`[data-key="${esc(f.key)}"]`) ?? list.children[Math.min(f.index, list.children.length - 1)] ?? null;
  const target = line ? (f.attr ? line.querySelector(`[${f.attr}]`) : line.querySelector('a, button')) : null;
  /** @type {HTMLElement|null} */ (target ?? fallback ?? null)?.focus();
}

/**
 * Render cart lines into a <ul>. Used by the drawer and the cart page.
 * Keyboard users keep their place: a control that had the focus before the
 * re-render (e.g. "+") has it again afterwards.
 * @param {HTMLElement} list
 * @param {import('@portfolio/commerce/cart-math').CartLine[]} lines
 * @param {{showPrice?: (line: import('@portfolio/commerce/cart-math').CartLine) => boolean, focusFallback?: HTMLElement|null}} [options]
 *   showPrice: false for a line whose stored price is not confirmed yet (the
 *   price cell stays empty instead of showing a possibly stale amount)
 *   focusFallback: gets the focus when the focused line was the last one removed
 */
export function renderLines(list, lines, { showPrice = () => true, focusFallback = null } = {}) {
  const focus = focusedControl(list);
  list.replaceChildren(
    ...lines.map((line) => {
      const thumb = line.image
        ? h('img', { src: base + line.image.replace(/^\/+/, ''), alt: '', width: '64', height: '80', loading: 'lazy' })
        : h('span', { class: 'line-thumb-fallback', 'aria-hidden': 'true' }, [line.title.slice(0, 1).toUpperCase()]);
      const title = line.url ? h('a', { href: line.url }, [line.title]) : h('span', {}, [line.title]);
      const label = line.variant_label ? `${line.title} (${line.variant_label})` : line.title;
      const qty = h('div', { class: 'qty', role: 'group', 'aria-label': `${strings.cart_qty}: ${label}` }, [
        h('button', { type: 'button', class: 'qty-btn', 'data-qty-dec': line.key, 'aria-label': `${strings.cart_decrease}: ${label}` }, [svg('M6 12h12')]),
        h('span', { class: 'qty-value', 'aria-live': 'polite' }, [String(line.qty)]),
        h('button', { type: 'button', class: 'qty-btn', 'data-qty-inc': line.key, 'aria-label': `${strings.cart_increase}: ${label}` }, [svg('M12 6v12M6 12h12')]),
      ]);
      return h('li', { class: 'cart-line', 'data-key': line.key }, [
        h('div', { class: 'line-thumb' }, [thumb]),
        h('div', { class: 'line-main' }, [
          h('p', { class: 'line-title' }, [title]),
          line.variant_label ? h('p', { class: 'line-variant' }, [line.variant_label]) : null,
          h('div', { class: 'line-controls' }, [
            qty,
            h('button', { type: 'button', class: 'line-remove', 'data-remove': line.key, 'aria-label': `${strings.cart_remove}: ${label}` }, [
              strings.cart_remove,
            ]),
          ]),
        ]),
        h('p', { class: 'line-price' }, showPrice(line) ? [money(line.price * line.qty, line.currency)] : []),
      ]);
    }),
  );
  restoreFocus(list, focus, focusFallback);
}

/** Delegate qty/remove clicks inside a container. @param {HTMLElement} container */
export function bindLineControls(container) {
  container.addEventListener('click', (e) => {
    const target = /** @type {HTMLElement} */ (e.target).closest('button');
    if (!target) return;
    const items = cart.items();
    const find = (key) => items.find((l) => l.key === key);
    if (target.dataset.qtyDec) {
      const l = find(target.dataset.qtyDec);
      if (l) cart.setQty(l.key, l.qty - 1);
    } else if (target.dataset.qtyInc) {
      const l = find(target.dataset.qtyInc);
      if (l) cart.setQty(l.key, l.qty + 1);
    } else if (target.dataset.remove) {
      cart.remove(target.dataset.remove);
    } else return;
    announce(strings.cart_updated);
  });
}

// ---------------------------------------------------------------- prices
// Stored lines keep the price they had when they were added. Before the drawer
// shows a price, the lines are re-priced once per page view with reconcileLines
// (the same logic as the cart page) against <base>checkout-catalog.json: the
// price list the checkout Worker charges from, built for every store, 1-2 KB,
// with variant prices. Until it has loaded, or when it cannot load (offline,
// error), the drawer keeps every stored line but leaves the price and the
// subtotal empty for lines it cannot confirm (QA-03). Lines added on this page
// count as confirmed: their price comes from this page's own build.
// The drawer does not write the re-priced lines back; the cart page does that
// (and tells the customer when it removes a line).
const onCartPage = Boolean(document.querySelector('[data-cart-page]'));
/** @type {Record<string, import('@portfolio/commerce/cart-math').CatalogEntry>|null} */
let priceList = null;
/** @type {'idle'|'loading'|'ready'|'failed'} */
let priceStatus = 'idle';
/** Unit prices of the lines added on this page, by line key. @type {Map<string, number>} */
const addedHere = new Map();

function loadPrices() {
  if (priceStatus === 'loading' || priceStatus === 'ready') return;
  priceStatus = 'loading';
  fetch(`${base}checkout-catalog.json`, { credentials: 'same-origin' })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      priceList = cartPriceList(data, { store: slug });
      priceStatus = priceList ? 'ready' : 'failed';
    })
    .catch(() => {
      priceStatus = 'failed';
    })
    .finally(refresh);
}

/** @param {import('@portfolio/commerce/cart-math').CartLine} line */
const priceConfirmed = (line) => priceList !== null || addedHere.get(line.key) === line.price;

/**
 * The lines as the badge and the drawer show them: re-priced once the price
 * list is there (lines whose item or variant is gone are left out), else as stored.
 */
function cartView() {
  const stored = cart.items();
  if (!priceList) return { lines: stored, removed: 0 };
  const { lines } = reconcileLines(stored, priceList);
  return { lines, removed: stored.length - lines.length };
}

// ---------------------------------------------------------------- header badge
function updateBadges() {
  const n = countLines(cartView().lines);
  for (const el of document.querySelectorAll('[data-cart-count]')) {
    el.textContent = String(n);
    el.toggleAttribute('hidden', n === 0);
  }
  const words = n === 1 ? strings.cart_items_one : fill(strings.cart_items_many, { n });
  for (const el of document.querySelectorAll('[data-cart-label]')) {
    el.textContent = n ? `${strings.cart} (${words})` : strings.cart;
  }
}

// ---------------------------------------------------------------- drawer
const drawer = /** @type {HTMLDialogElement|null} */ (document.getElementById('cart-drawer'));
const drawerList = /** @type {HTMLElement|null} */ (drawer?.querySelector('[data-cart-lines]') ?? null);
const drawerEmpty = drawer?.querySelector('[data-cart-empty]');
const drawerFoot = drawer?.querySelector('[data-cart-foot]');
const drawerSubtotal = drawer?.querySelector('[data-cart-subtotal]');
// The row around the subtotal ("Zwischensumme ..."), hidden while unconfirmed.
const drawerSubtotalRow = drawerSubtotal?.parentElement ?? null;
// Says so when lines were left out because their item or variant is gone.
const drawerNotice = drawerList ? h('p', { class: 'notice small', role: 'status', hidden: '' }) : null;
if (drawerList && drawerNotice) drawerList.before(drawerNotice);
// Gets the focus when the last line is removed, so it stays inside the dialog.
const drawerClose = /** @type {HTMLElement|null} */ (drawer?.querySelector('[data-cart-close]') ?? null);

function renderDrawer() {
  if (!drawer || !drawerList) return;
  const { lines, removed } = cartView();
  const confirmed = lines.every(priceConfirmed);
  // Lines this page cannot vouch for (e.g. added in another tab): fetch the price list.
  if (!confirmed && priceStatus === 'idle') loadPrices();
  renderLines(drawerList, lines, { showPrice: priceConfirmed, focusFallback: drawerClose });
  if (!confirmed && priceStatus === 'loading') drawerList.setAttribute('aria-busy', 'true');
  else drawerList.removeAttribute('aria-busy');
  drawerEmpty?.toggleAttribute('hidden', lines.length > 0);
  drawerFoot?.toggleAttribute('hidden', lines.length === 0);
  // No total unless every price in it is confirmed.
  drawerSubtotalRow?.toggleAttribute('hidden', !confirmed);
  if (drawerSubtotal) drawerSubtotal.textContent = confirmed ? money(subtotal(lines)) : '';
  if (drawerNotice) {
    drawerNotice.textContent = removed ? strings.cart_removed_items || '' : '';
    drawerNotice.toggleAttribute('hidden', !removed);
  }
}

function refresh() {
  updateBadges();
  if (drawer?.open) renderDrawer();
}

export function openDrawer() {
  if (!drawer || typeof drawer.showModal !== 'function') {
    window.location.href = `${base}cart/`;
    return;
  }
  // Retry a failed price list when the customer opens the drawer again.
  if (priceStatus === 'failed' && !cart.items().every(priceConfirmed)) loadPrices();
  renderDrawer();
  if (!drawer.open) drawer.showModal();
}

if (drawer) {
  bindLineControls(drawer);
  drawer.addEventListener('click', (e) => {
    const t = /** @type {HTMLElement} */ (e.target);
    if (t === drawer || t.closest('[data-cart-close]')) drawer.close();
  });
}

// Header cart button opens the drawer (except on the cart page itself).
for (const a of document.querySelectorAll('[data-cart-open]')) {
  a.addEventListener('click', (e) => {
    if (onCartPage) return;
    e.preventDefault();
    openDrawer();
  });
}

// ---------------------------------------------------------------- add to cart
for (const form of /** @type {NodeListOf<HTMLFormElement>} */ (document.querySelectorAll('form[data-add-to-cart]'))) {
  const item = JSON.parse(form.dataset.item || '{}');
  const select = /** @type {HTMLSelectElement|null} */ (form.querySelector('select[name="variant"]'));
  const priceEl = document.querySelector('[data-product-price] [data-price-display]');
  const button = form.querySelector('button[type="submit"]');
  button?.removeAttribute('disabled');
  const selected = () => {
    const opt = select?.selectedOptions[0];
    // Niton: a variant may carry its own image (colourway), shown in the cart line.
    return opt
      ? {
          variant: opt.value,
          variant_label: opt.dataset.label || opt.textContent || '',
          price: Number(opt.dataset.price),
          ...(opt.dataset.image ? { image: opt.dataset.image } : {}),
        }
      : { variant: null, variant_label: null, price: Number(item.price) };
  };
  select?.addEventListener('change', () => {
    if (priceEl) priceEl.textContent = money(selected().price, item.currency);
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const qtyInput = /** @type {HTMLInputElement|null} */ (form.querySelector('[name="qty"]'));
    const qty = Math.max(1, Number(qtyInput?.value || 1));
    const v = selected();
    // The price comes from this page's build: the drawer may show it right away.
    addedHere.set(lineKey(item.id, v.variant), v.price);
    cart.add({ ...item, ...v }, qty);
    trackEvent('add-to-cart');
    announce(strings.cart_added);
    openDrawer();
  });
}

cart.onChange(refresh);
updateBadges();
// Re-price stored lines once per page view (not on the cart page, which
// re-prices against its own embedded catalog and writes the result back).
if (!onCartPage && cart.items().length) loadPrices();
