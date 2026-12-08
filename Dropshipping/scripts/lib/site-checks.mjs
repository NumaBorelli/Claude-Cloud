// Checks on the built HTML of one store (run by build-all after each build).
// They enforce rules that a fork could otherwise break by editing markup:
//   - preview stores: every page has the preview banner and robots noindex (hard constraint 5)
//   - live stores: no legal placeholder and no preview banner anywhere (launch gate B1)
//   - no aggregateRating / Review in JSON-LD (B6: there are no real reviews)
//   - third-party <script src> only from the configured analytics provider (B4)
//   - the cart page contains the import-charges notice element (B5)

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { analyticsOrigins } from '../../packages/commerce/src/analytics.js';

/** @param {string} dir */
function htmlFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? htmlFiles(p) : p.endsWith('.html') ? [p] : [];
  });
}

/**
 * @param {string} dist  built site folder
 * @param {any} store    store entry (or fixture)
 * @param {{preview: boolean}} opts  whether the build is expected to be in preview mode
 * @returns {string[]} problems
 */
export function checkBuiltStore(dist, store, { preview }) {
  const problems = [];
  const allowed = new Set(analyticsOrigins(store.analytics));
  for (const file of htmlFiles(dist)) {
    const page = relative(dist, file).split(sep).join('/');
    const html = readFileSync(file, 'utf8');
    const hasBanner = html.includes('data-preview-banner');
    const noindex = /<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(html);
    if (preview) {
      if (!hasBanner) problems.push(`${page}: preview banner missing`);
      if (!noindex) problems.push(`${page}: robots noindex missing`);
    } else {
      if (hasBanner) problems.push(`${page}: preview banner present in a live build`);
      if (html.includes('legal-placeholder')) problems.push(`${page}: legal placeholder in a live build`);
    }
    for (const m of html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
      if (/"aggregateRating"|"@type"\s*:\s*"Review"|"review"\s*:/.test(m[1])) problems.push(`${page}: JSON-LD contains ratings or reviews`);
    }
    for (const m of html.matchAll(/<script\b[^>]*\ssrc="([^"]+)"/gi)) {
      let origin = null;
      try {
        origin = /^(https?:)?\/\//i.test(m[1]) ? new URL(m[1], 'https://x.invalid').origin : null;
      } catch {
        origin = m[1];
      }
      if (origin && !allowed.has(origin)) problems.push(`${page}: third-party script not on the allowlist: ${m[1]}`);
    }
  }
  // The checkout Worker charges only for catalogs in mode "live" or "test" (security review S1):
  // a preview build must never publish "live".
  const checkoutCatalog = join(dist, 'checkout-catalog.json');
  if (existsSync(checkoutCatalog)) {
    let mode = null;
    try {
      mode = JSON.parse(readFileSync(checkoutCatalog, 'utf8')).mode ?? null;
    } catch {
      problems.push('checkout-catalog.json is not valid JSON');
    }
    if (!['live', 'test', 'disabled'].includes(mode)) problems.push(`checkout-catalog.json has no valid mode (${mode})`);
    else if (preview && mode === 'live') problems.push('checkout-catalog.json publishes mode "live" in a preview build');
  }
  const cart = join(dist, 'cart', 'index.html');
  if (!existsSync(cart)) problems.push('cart/index.html missing');
  else if (!readFileSync(cart, 'utf8').includes('data-import-notice')) problems.push('cart page lacks the import-charges notice (data-import-notice)');
  return problems;
}
