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
 * @property {number|null} price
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
