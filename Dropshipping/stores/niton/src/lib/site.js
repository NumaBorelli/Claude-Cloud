// Build-time context of the store: config, catalog, preview gate, URLs, i18n.
// Every page and component imports from here. Runs only at build time (Node).

import { listedItems, loadCatalog, loadProducts, loadStore } from '@portfolio/commerce/data';
import { readOperator } from '@portfolio/commerce/operator';
import { assertLiveAllowed, previewGate } from '@portfolio/commerce/preview';
import { resolveCheckout } from '@portfolio/commerce/checkout';
import { formatPrice, localeFor } from '@portfolio/commerce/format';
import { absoluteUrl, normalizeOrigin, withBase } from '@portfolio/commerce/paths';
import { analyticsScripts } from '@portfolio/commerce/analytics';
import { hasEuMarket } from '@portfolio/commerce/legal';
import { legalPlaceholders } from '@portfolio/commerce/legal-status';
import { STORE_SLUG } from '../../store.config.mjs';
import { dictionary, fill } from './i18n.js';
import { termsVersion as computeTermsVersion } from '@portfolio/commerce/terms-version';

export const slug = STORE_SLUG;
export const store = loadStore(slug);

// Operator identity from OPERATOR_JSON (never logged, never stored in the repo).
const operatorResult = readOperator();
export const operator = operatorResult.operator;

/** Hosting provider named in the privacy policy. */
export const hosting = process.env.HOSTING_PROVIDER === 'cloudflare-pages' ? 'cloudflare-pages' : 'github-pages';

// Placeholders left in the legal pages (missing operator data or policies).
export const missingLegal = legalPlaceholders(store, operator, { hosting });

// Refuse to build a `live` store without its prerequisites (defence in depth:
// scripts/build-all.mjs checks this too).
assertLiveAllowed(store, operator, missingLegal);
export const gate = previewGate({ store, operator, env: process.env, legalPlaceholders: missingLegal });
export const preview = gate.preview;
export const demo = Boolean(store.demo);

export const lang = store.languages?.[0] ?? 'en';
export const altLangs = (store.languages ?? []).slice(1).filter((l) => l === 'en' || l === 'de');
export const locale = localeFor(lang, store.markets?.[0] ?? 'CH');
export const t = dictionary(lang);
export { fill };

const rawBase = import.meta.env.BASE_URL || '/';
/** Store base path with trailing slash, e.g. '/Claude-Cloud/my-store/'. */
export const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
/** SITE_ORIGIN, or '' for local builds. */
export const origin = normalizeOrigin(import.meta.env.SITE ?? process.env.SITE_ORIGIN ?? '');

/** Site-relative path -> absolute path under the base. */
export const url = (path = '') => withBase(base, path);
/** Absolute URL when SITE_ORIGIN is known, otherwise an absolute path. */
export const abs = (path = '') => absoluteUrl(origin, url(path));

export const catalog = loadCatalog(slug);

/** Catalog items prepared for rendering (listed only, catalog order = "featured"). */
export const items = listedItems(catalog).map((item, index) => ({
  ...item,
  rank: index,
  variants: (item.variants ?? []).map((v) => ({
    ...v,
    price: v.price === null || v.price === undefined ? item.price.amount : Number(v.price?.amount ?? v.price),
  })),
  images: item.images ?? [],
  tags: item.tags ?? [],
}));

const researchNames = new Map(loadProducts().map((p) => [p.id, p.name]));

/**
 * Components of a bundle item (catalog `bundle`, descriptive only): display
 * name = the part's label, else the listed item with that research_id (linked),
 * else the research product name.
 * @param {any} item
 * @returns {{qty: number, name: string, href: string|null}[]}
 */
export function bundleParts(item) {
  return (item.bundle?.items ?? []).map((part) => {
    const listed = items.find((i) => i.id !== item.id && i.research_id && i.research_id === part.research_id);
    return {
      qty: part.qty,
      name: part.label ?? listed?.title ?? researchNames.get(part.research_id) ?? part.research_id,
      href: listed ? productPath(listed) : null,
    };
  });
}

/** Distinct tags, sorted, for the shop filter. */
export const tags = [...new Set(items.flatMap((i) => i.tags))].sort((a, b) => a.localeCompare(b, lang));

/** @param {number|null|undefined} amount @param {string} [currency] */
export const money = (amount, currency = store.currency) => formatPrice(amount, currency, locale);
/** @param {{id: string}} item */
export const productPath = (item) => url(`products/${item.id}/`);
/** @param {string} src  path relative to public/ */
export const assetPath = (src) => url(src);

/** Lowest and highest price over the variants of an item. */
export function priceRange(item) {
  const prices = item.variants.length ? item.variants.map((v) => v.price) : [item.price.amount];
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

export const checkout = resolveCheckout(store, { preview });
// EU/EEA visitors need consent before analytics loads; the template has no
// consent UI, so stores with an EU market load no analytics at all.
export const analytics = hasEuMarket(store.markets) ? [] : analyticsScripts(store.analytics);
export const policies = store.policies ?? {};
export const vatRegistered = Boolean(operator?.vat_id);

/** Terms version (content hash), shown on the terms page and in the cart (G5). */
export const termsVersion = computeTermsVersion({ store, operator, hosting, preview });

/** Last-updated date shown on legal pages: the build date (YYYY-MM-DD). */
export const buildDate = new Date().toISOString().slice(0, 10);

/** Main navigation (Niton: by motif, then the brand story). */
export const nav = [
  { href: url('shop/'), label: t.nav_shop, key: 'shop' },
  { href: url('motive/gipfel/'), label: t.nav_peaks, key: 'gipfel' },
  { href: url('motive/seen/'), label: t.nav_lakes, key: 'seen' },
  { href: url('motive/relief/'), label: t.nav_relief, key: 'relief' },
  { href: url('about/'), label: t.nav_about, key: 'about' },
];

/** Payment-provider display name (only when checkout is enabled). */
export const paymentProvider = checkout.enabled ? checkout.label : null;

/** Compact policy facts for trust sections and product pages. */
export const facts = {
  shipsTo: (policies.ships_to ?? store.markets ?? []).join(', '),
  shipsFrom: policies.ships_from ?? null,
  deliveryDays: policies.delivery_days ?? null,
  returnsDays: policies.returns_window_days ?? null,
};

export const describeDelivery = () =>
  facts.deliveryDays ? fill(t.product_delivery, { days: facts.deliveryDays }) : t.product_shipping_unknown;

/**
 * Shipping included in the prices? Derived from the store policy (one source
 * of truth): shipping_fee 0 means "Versand inklusive"; unknown or a fee means
 * "zzgl. Versand".
 */
export const shippingIncluded = Boolean(policies.shipping_fee) && Number(policies.shipping_fee.amount) === 0;
// VAT note only once the operator is VAT-registered, combined with the shipping
// note (QA-06): never "inkl. MWST, zzgl. Versand" while shipping is included.
export const priceNote = vatRegistered
  ? shippingIncluded
    ? t.price_note_vat_included
    : t.price_note_vat
  : shippingIncluded
    ? t.price_note_included
    : t.price_note;

/** First image of an item, preferring a small card rendition when the catalog has one. */
export function cardImage(item) {
  const img = item.images?.[0];
  if (!img) return null;
  return img.thumb ? { ...img, src: img.thumb.src, width: img.thumb.width, height: img.thumb.height, full: img } : img;
}

/** Image src (relative to public/) used for cart lines: the small rendition when present. */
export const cartImageSrc = (item) => cardImage(item)?.src ?? null;

/** Format and price per size, lead size first (catalog variant order). */
export function sizePrices(item) {
  const seen = new Map();
  for (const v of item.variants) {
    const f = v.options?.format;
    if (f && !seen.has(f)) seen.set(f, { format: f, label: v.label.split(' · ')[0], price: v.price });
  }
  return [...seen.values()];
}
