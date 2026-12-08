// Cart page island: full cart, totals, checkout hand-over.
// Re-prices the stored lines against the catalog embedded at build time, so a
// stale or edited localStorage entry can never set its own price.

import { canCheckout, beginCheckout } from '@portfolio/commerce/checkout';
import { reconcileLines, shippingMinor, subtotalMinor } from '@portfolio/commerce/cart-math';
import { fromMinor } from '@portfolio/commerce/format';
import { announce, base, bindLineControls, cart, money, renderLines, slug, strings } from './cart-ui.js';

const page = document.querySelector('[data-cart-page]');
const readJson = (id) => {
  try {
    return JSON.parse(document.getElementById(id)?.textContent || 'null');
  } catch {
    return null;
  }
};
const catalog = readJson('catalog-data') ?? {};
const config = readJson('cart-config') ?? {};

if (page) {
  const list = /** @type {HTMLElement} */ (page.querySelector('[data-cart-lines]'));
  const empty = page.querySelector('[data-cart-empty]');
  const summary = page.querySelector('[data-cart-summary]');
  const subtotalEl = page.querySelector('[data-cart-subtotal]');
  const shippingEl = page.querySelector('[data-cart-shipping]');
  const totalEl = page.querySelector('[data-cart-total]');
  const button = /** @type {HTMLButtonElement|null} */ (page.querySelector('[data-checkout]'));
  const message = page.querySelector('[data-checkout-message]');
  const flash = page.querySelector('[data-cart-flash]');
  const importNotice = page.querySelector('[data-import-notice]');

  const showFlash = (text) => {
    if (!flash || !text) return;
    flash.textContent = text;
    flash.removeAttribute('hidden');
  };

  // Re-price once on load.
  const { lines: fresh, changed } = reconcileLines(cart.items(), catalog);
  if (changed) {
    const removed = fresh.length < cart.items().length;
    cart.replace(fresh);
    if (removed) showFlash(strings.cart_removed_items);
  }

  // Return from the payment provider.
  const status = new URLSearchParams(window.location.search).get('checkout');
  if (status === 'success') {
    cart.clear();
    showFlash(`${strings.checkout_success} ${config.termsNote ?? ''}`.trim());
  } else if (status === 'cancelled') {
    showFlash(strings.checkout_cancelled);
  }

  const shippingFor = (sub) => shippingMinor(sub, config.policies);

  function render() {
    const lines = cart.items();
    renderLines(list, lines);
    empty?.toggleAttribute('hidden', lines.length > 0);
    summary?.toggleAttribute('hidden', lines.length === 0);
    const sub = subtotalMinor(lines);
    const ship = shippingFor(sub);
    if (subtotalEl) subtotalEl.textContent = money(fromMinor(sub));
    if (shippingEl) shippingEl.textContent = ship === null ? strings.cart_shipping_later : ship === 0 ? strings.cart_shipping_free : money(fromMinor(ship));
    if (totalEl) totalEl.textContent = money(fromMinor(sub + (ship ?? 0)));
    // Swiss import VAT / clearance-fee notice above the threshold (launch gate G4/B5).
    const over = Boolean(config.importNotice?.applies) && sub + (ship ?? 0) > Number(config.importNotice.thresholdMinor);
    importNotice?.toggleAttribute('hidden', !over);
    if (button && config.checkout?.enabled) {
      const check = canCheckout(config.checkout, lines);
      button.disabled = !check.ok;
      if (message) {
        message.textContent = check.ok ? '' : check.message || '';
        message.toggleAttribute('hidden', check.ok);
      }
    }
  }

  bindLineControls(list);
  cart.onChange(render);
  render();

  button?.addEventListener('click', async () => {
    const lines = cart.items();
    const sub = subtotalMinor(lines);
    button.disabled = true;
    const result = await beginCheckout(config.checkout, lines, {
      store: slug,
      siteUrl: new URL(base, window.location.origin).toString(),
      currency: config.currency,
      lang: document.documentElement.lang,
      shippingMinor: shippingFor(sub),
    });
    if (!result.ok) {
      button.disabled = false;
      if (message) {
        message.textContent = result.message || '';
        message.removeAttribute('hidden');
      }
      announce(result.message || '');
    }
  });
}
