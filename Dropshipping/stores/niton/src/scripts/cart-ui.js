// Cart island: header badge, add-to-cart forms, cart drawer.
// Loaded on every page (via CartDrawer.astro). Vanilla JS, no framework.
// All DOM is built with textContent/attributes (no innerHTML with data).

import { createCart } from '@portfolio/commerce/cart';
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

/**
 * Render cart lines into a <ul>. Used by the drawer and the cart page.
 * @param {HTMLElement} list
 * @param {import('@portfolio/commerce/cart-math').CartLine[]} lines
 */
export function renderLines(list, lines) {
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
        h('p', { class: 'line-price' }, [money(line.price * line.qty, line.currency)]),
      ]);
    }),
  );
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

// ---------------------------------------------------------------- header badge
function updateBadges() {
  const n = cart.count();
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
const drawerList = drawer?.querySelector('[data-cart-lines]');
const drawerEmpty = drawer?.querySelector('[data-cart-empty]');
const drawerFoot = drawer?.querySelector('[data-cart-foot]');
const drawerSubtotal = drawer?.querySelector('[data-cart-subtotal]');

function renderDrawer() {
  if (!drawer || !drawerList) return;
  const lines = cart.items();
  renderLines(/** @type {HTMLElement} */ (drawerList), lines);
  drawerEmpty?.toggleAttribute('hidden', lines.length > 0);
  drawerFoot?.toggleAttribute('hidden', lines.length === 0);
  if (drawerSubtotal) drawerSubtotal.textContent = money(cart.subtotal());
}

export function openDrawer() {
  if (!drawer || typeof drawer.showModal !== 'function') {
    window.location.href = `${base}cart/`;
    return;
  }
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
const onCartPage = Boolean(document.querySelector('[data-cart-page]'));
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
    cart.add({ ...item, ...v }, qty);
    trackEvent('add-to-cart');
    announce(strings.cart_added);
    openDrawer();
  });
}

cart.onChange(() => {
  updateBadges();
  if (drawer?.open) renderDrawer();
});
updateBadges();
