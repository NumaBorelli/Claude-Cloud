// Terms version (launch gate G5): a short content hash of the rendered terms
// in all store languages. It changes only when the terms text changes (not on
// every build), is shown on the terms page and in the cart, and the
// stripe-checkout Worker puts it into the Stripe payment description, which
// appears on the receipt (the order confirmation). Node only (build time).

import { createHash } from 'node:crypto';
import { renderLegalPage } from './legal/index.js';

/**
 * @param {{store: any, operator: any, hosting?: string, preview?: boolean}} input
 * @returns {string} 8 hex characters
 */
export function termsVersion({ store, operator, hosting = 'github-pages', preview = false }) {
  const hash = createHash('sha256');
  for (const lang of store.languages?.length ? store.languages : ['de']) {
    // fixed date and site URL: only the wording counts
    const doc = renderLegalPage('terms', { lang, store, operator, hosting, preview, siteUrl: '/', updated: '2000-01-01' });
    hash.update(`${lang}\n${doc.html}\n`);
  }
  return hash.digest('hex').slice(0, 8);
}
