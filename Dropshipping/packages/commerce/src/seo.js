// SEO helpers (build time, isomorphic): title, description, canonical, robots,
// Open Graph and JSON-LD Product. No aggregateRating or review unless real,
// verifiable reviews exist (they do not: the portfolio has no reviews).

import { absoluteUrl } from './paths.js';
import { fromMinor, toMinor } from './format.js';

/**
 * Shorten text to `max` characters at a word boundary, adding an ellipsis.
 * @param {string|null|undefined} text
 * @param {number} [max]
 */
export function truncate(text, max = 160) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const at = cut.lastIndexOf(' ');
  return `${(at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[\s.,;:!?-]+$/, '')}…`;
}

/**
 * @typedef {object} SeoInput
 * @property {string} siteName
 * @property {string} [title]        page title without the site name
 * @property {string} [description]
 * @property {string} path           absolute path of the page, e.g. '/Claude-Cloud/shop/products/x/'
 * @property {string} origin         normalized SITE_ORIGIN or ''
 * @property {string|null} [image]   absolute path or URL of a share image
 * @property {'website'|'product'|'article'} [type]
 * @property {boolean} preview
 * @property {string} [locale]       e.g. 'en_CH'
 */

/**
 * @param {SeoInput} input
 */
export function buildSeo(input) {
  const fullTitle = input.title && input.title !== input.siteName ? `${input.title} · ${input.siteName}` : input.siteName;
  const description = truncate(input.description ?? '', 160);
  const canonical = input.origin ? absoluteUrl(input.origin, input.path) : null;
  const image = input.image ? absoluteUrl(input.origin, input.image) : null;
  /** @type {{property: string, content: string}[]} */
  const og = [
    { property: 'og:title', content: input.title || input.siteName },
    { property: 'og:site_name', content: input.siteName },
    { property: 'og:type', content: input.type === 'product' ? 'product' : 'website' },
  ];
  if (description) og.push({ property: 'og:description', content: description });
  if (canonical) og.push({ property: 'og:url', content: canonical });
  if (image && /^https?:/.test(image)) og.push({ property: 'og:image', content: image });
  if (input.locale) og.push({ property: 'og:locale', content: input.locale });
  return {
    title: fullTitle,
    description,
    canonical,
    // Preview stores must not be indexed (ARCHITECTURE hard constraint 5).
    robots: input.preview ? 'noindex, nofollow' : 'index, follow',
    og,
  };
}

/**
 * Whether a catalog image shows the item sold, so it may go into Product
 * JSON-LD: kind "product" (a photo of the actual item), or `depicts_product:
 * true` (an exact digital view of the item, such as the flat render of the
 * actual print file; never a mockup or an illustration of a kit). QA-20.
 * @param {any} image  catalog image
 */
export function depictsProduct(image) {
  return Boolean(image?.src) && (image.kind === 'product' || image.depicts_product === true);
}

/**
 * JSON-LD Product for a catalog item. Only images that show the item sold are
 * included (depictsProduct); illustrations, mockups and lifestyle pictures are
 * not. No ratings, no reviews, no availability claim (stock levels are unknown
 * in dropshipping).
 * @param {any} item       catalog item
 * @param {{storeName: string, url: string|null, currency: string, origin: string, imageUrl: (src: string) => string, preview: boolean}} ctx
 */
export function productJsonLd(item, ctx) {
  /** @type {Record<string, unknown>} */
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: item.title,
    sku: item.id,
    brand: { '@type': 'Brand', name: ctx.storeName },
  };
  const description = item.summary || item.subtitle;
  if (description) data.description = truncate(description, 500);
  const images = (item.images ?? [])
    .filter(depictsProduct)
    .map((/** @type {any} */ i) => absoluteUrl(ctx.origin, ctx.imageUrl(i.src)));
  if (images.length) data.image = images;
  if (ctx.url) data.url = ctx.url;
  // Offers only when the store can actually take orders.
  if (!ctx.preview && item.price && Number.isFinite(Number(item.price.amount))) {
    data.offers = {
      '@type': 'Offer',
      price: fromMinor(toMinor(item.price.amount)).toFixed(2),
      priceCurrency: item.price.currency || ctx.currency,
      ...(ctx.url ? { url: ctx.url } : {}),
    };
  }
  return data;
}
