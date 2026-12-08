// Cart page island: full cart, totals, checkout hand-over.
// Re-prices the stored lines against the catalog embedded at build time, so a
// stale or edited localStorage entry can never set its own price.

import { canCheckout, beginCheckout } from '@portfolio/commerce/checkout';
import { addonRule, reconcileLines, shippingMinor, subtotalMinor } from '@portfolio/commerce/cart-math';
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
  const addonNotice = page.querySelector('[data-addon-notice]');
  const addonText = (lines) => {
    const rule = addonRule(lines);
    return rule.ok ? '' : String(strings.cart_addon_only || '').replace('{items}', rule.addons.map((l) => l.title).join(', '));
  };

  const showFlash = (text) => {
    if (!flash || !text) return;
    flash.textContent = text;
    flash.removeAttribute('hidden');
  };

  // Re-price once on load.
  const reconciled = reconcileLines(cart.items(), catalog);
  // Niton: reconcileLines resets the image to the item image; a colourway
  // variant has its own (catalog-data variants[].image).
  // Own properties only: ids come from localStorage (security review S9).
  const own = (obj, key) => (obj && typeof obj === 'object' && Object.hasOwn(obj, key) ? obj[key] : null);
  const fresh = reconciled.lines.map((l) => {
    const img = l.variant ? own(own(own(catalog, l.id), 'variants'), l.variant)?.image : null;
    return img ? { ...l, image: img } : l;
  });
  const changed = reconciled.changed || fresh.some((l, i) => l.image !== cart.items()[i]?.image);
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
    // Add-on items need a main item in the cart (catalog addon_only); honest notice, no checkout.
    const addonMsg = addonText(lines);
    if (addonNotice) {
      addonNotice.textContent = addonMsg;
      addonNotice.toggleAttribute('hidden', !addonMsg);
    }
    if (button && config.checkout?.enabled) {
      const check = canCheckout(config.checkout, lines);
      button.disabled = !check.ok;
      const text = check.ok || check.code === 'addon-only' ? '' : check.message || '';
      if (message) {
        message.textContent = text;
        message.toggleAttribute('hidden', !text);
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
      if (result.code === 'addon-only') result.message = addonText(lines) || result.message;
      button.disabled = result.code === 'addon-only';
      if (message) {
        message.textContent = result.message || '';
        message.removeAttribute('hidden');
      }
      announce(result.message || '');
    }
  });
}
