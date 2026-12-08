// Completeness of a store's legal pages (build time). Used by the preview
// gate: a store may only be live when no legal page contains a placeholder.

import { LEGAL_PAGES, renderLegalPage } from './legal/index.js';

/**
 * Placeholder keys left in any legal page of the store, in every store language.
 * @param {any} store
 * @param {import('./operator.js').Operator|null} operator
 * @param {{hosting?: string}} [opts]
 * @returns {string[]} unique keys, e.g. ['operator.legal_name', 'policies.duties']
 */
export function legalPlaceholders(store, operator, opts = {}) {
  const langs = (store?.languages ?? ['en']).filter((l) => l === 'en' || l === 'de');
  const keys = new Set();
  for (const lang of langs.length ? langs : ['en']) {
    for (const page of LEGAL_PAGES) {
      const doc = renderLegalPage(page, {
        lang,
        store,
        operator,
        siteUrl: '/',
        hosting: /** @type {any} */ (opts.hosting ?? 'github-pages'),
        preview: false,
        updated: '2000-01-01',
      });
      for (const k of doc.placeholders) keys.add(k);
    }
  }
  return [...keys];
}
