// @portfolio/commerce — isomorphic entry point (safe for browser bundles).
// Build-time-only modules have their own entry points:
//   @portfolio/commerce/data   (node:fs)
//   @portfolio/commerce/legal
// Browser-only: @portfolio/commerce/cart, @portfolio/commerce/checkout (beginCheckout).

export { formatPrice, localeFor, toMinor, fromMinor, DEFAULT_CURRENCY, DEFAULT_LOCALE } from './format.js';
export { previewGate, isPreview, assertLiveAllowed, checkoutReady, missingPolicies } from './preview.js';
export { computeStoreBase, withBase, absoluteUrl, normalizePrefix, normalizeOrigin, SLUG_PATTERN } from './paths.js';
export { escapeHtml, html, raw, toHtml, safeJson } from './html.js';
export { renderMarkdown, markdownToText } from './markdown.js';
export { buildSeo, depictsProduct, productJsonLd, truncate } from './seo.js';
export { analyticsScripts, validateAnalytics, ANALYTICS_PROVIDERS } from './analytics.js';
export { normalize, buildSearchIndex, searchIndex, priceFrom, formatSearchPrice } from './search.js';
export * as cartMath from './cart-math.js';
