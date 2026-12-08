// Client-side search over a build-time JSON index. Isomorphic and pure.
// Build time: buildSearchIndex(items, ...) -> written to <store>/search-index.json.
// Browser:    searchIndex(index, query) -> ranked entries.

import { markdownToText } from './markdown.js';

/**
 * Lowercase, strip diacritics (ü -> u), collapse whitespace.
 * @param {unknown} text
 */
export function normalize(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * @typedef {object} SearchEntry
 * @property {string} id
 * @property {string} title
 * @property {string} subtitle
 * @property {string} summary
 * @property {string[]} tags
 * @property {number|null} price      the item price (catalog `price`)
 * @property {number|null} price_from lowest variant price when the variants differ in price, else null:
 *                                    show "ab <price_from>" / "from <price_from>" (formatSearchPrice)
 * @property {string} currency
 * @property {string} url       absolute path of the product page
 * @property {string|null} image  absolute path of the first image, or null
 * @property {string|null} imageAlt
 * @property {string} text      normalized searchable text
 */

/**
 * @param {any[]} items  listed catalog items
 * @param {{ itemUrl: (item: any) => string, imageUrl: (src: string) => string }} opts
 * @returns {SearchEntry[]}
 */
export function buildSearchIndex(items, opts) {
  return items.map((item) => {
    const image = (item.images ?? []).find((/** @type {any} */ i) => i.src) ?? null;
    const tags = (item.tags ?? []).filter(Boolean);
    return {
      id: item.id,
      title: item.title ?? '',
      subtitle: item.subtitle ?? '',
      summary: item.summary ?? '',
      tags,
      price: item.price?.amount ?? null,
      price_from: priceFrom(item),
      currency: item.price?.currency ?? 'CHF',
      url: opts.itemUrl(item),
      image: image ? opts.imageUrl(image.src) : null,
      imageAlt: image?.alt ?? null,
      text: normalize(
        [item.title, item.subtitle, item.summary, tags.join(' '), markdownToText(item.description_md)].join(' '),
      ),
    };
  });
}

/**
 * Lowest price over the variants when they differ in price (QA-10), else null.
 * A variant price of null means the item price (catalog schema).
 * @param {any} item
 * @returns {number|null}
 */
export function priceFrom(item) {
  const base = Number(item?.price?.amount);
  const prices = (item?.variants ?? [])
    .map((/** @type {any} */ v) => (v?.price === null || v?.price === undefined ? base : Number(v.price?.amount ?? v.price)))
    .filter((/** @type {number} */ p) => Number.isFinite(p));
  if (prices.length < 2) return null;
  const min = Math.min(...prices);
  return min === Math.max(...prices) ? null : min;
}

/**
 * Price text of a search hit: "ab CHF 34.90" when the variants differ in
 * price, else the item price. Stores pass their own formatter and their own
 * word for "from" (i18n `price_from`: 'ab' / 'from'), the same pair the
 * product cards and the product page use. Without that word the lowest price
 * is never shown bare (it would read as the price of every variant): the item
 * price is shown instead.
 * @param {Pick<SearchEntry, 'price'|'currency'> & {price_from?: number|null}} entry
 * @param {(amount: number, currency: string) => string} format
 * @param {string|null} [fromWord]
 * @returns {string}  '' when the entry has no price
 */
export function formatSearchPrice(entry, format, fromWord) {
  const from = entry.price_from;
  if (fromWord && from !== null && from !== undefined && Number.isFinite(Number(from))) {
    return `${fromWord} ${format(Number(from), entry.currency)}`;
  }
  return entry.price === null || entry.price === undefined ? '' : format(entry.price, entry.currency);
}

/**
 * All query terms must match (prefix match on words). Title hits rank first.
 * @param {SearchEntry[]} index
 * @param {string} query
 * @returns {SearchEntry[]}
 */
export function searchIndex(index, query) {
  const terms = normalize(query).split(' ').filter(Boolean);
  if (!terms.length) return [];
  const scored = [];
  for (const entry of index) {
    const words = ` ${entry.text} `;
    const title = ` ${normalize(entry.title)} `;
    let score = 0;
    let all = true;
    for (const t of terms) {
      if (title.includes(` ${t}`)) score += 3;
      else if (words.includes(` ${t}`)) score += 1;
      else if (words.includes(t)) score += 0.5;
      else {
        all = false;
        break;
      }
    }
    if (all) scored.push({ entry, score });
  }
  return scored.sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title)).map((s) => s.entry);
}
