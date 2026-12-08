// Legal pages: Impressum, privacy policy, terms, shipping, returns and warranty.
// Build time only, dependency-free. Swiss law first (UWG, FADP/revDSG, PBV, CO),
// with EU/EEA sections added when the store's markets include an EU/EEA country.
//
// Usage (in a store page):
//   import { renderLegalPage } from '@portfolio/commerce/legal';
//   const page = renderLegalPage('privacy', { lang, store, operator, siteUrl, hosting, preview, updated });
//   <h1>{page.title}</h1> <Fragment set:html={page.html} />   (page.description: meta description)
//
// Missing operator data (OPERATOR_JSON) or store policies render as visible
// <mark class="legal-placeholder"> elements and are listed in `placeholders`.
// The texts are templates and have not been reviewed by a lawyer; in preview
// mode every page says so.

import { toHtml, html } from '../html.js';
import { createHelpers, EU_EEA_COUNTRIES, hasEuMarket } from './common.js';
import * as en from './en.js';
import * as de from './de.js';

export { EU_EEA_COUNTRIES, hasEuMarket };

/** @typedef {'impressum'|'privacy'|'terms'|'shipping'|'returns'} LegalPageId */
/** @typedef {'en'|'de'} LegalLang */

/**
 * @typedef {object} LegalContext
 * @property {LegalLang} [lang]           Page language; unknown values fall back to 'en'
 * @property {object} store               Entry of data/stores.json (or the DEMO fixture)
 * @property {import('../operator.js').Operator|null} [operator]  Null renders placeholders
 * @property {string} [siteUrl]           Store root URL or base path with trailing slash
 * @property {'github-pages'|'cloudflare-pages'} [hosting]  Default 'github-pages'
 * @property {boolean} [preview]          Adds the "template, not yet reviewed" note
 * @property {string} [updated]           'YYYY-MM-DD' shown as "Last updated"
 */

/**
 * @typedef {object} LegalPage
 * @property {LegalPageId} page
 * @property {LegalLang} lang
 * @property {string} title
 * @property {string} description         Plain-text meta description (generic, names the store)
 * @property {string} updated
 * @property {string} html                Semantic HTML, headings start at <h2>
 * @property {{id: string, heading: string}[]} toc
 * @property {string[]} placeholders      Keys of missing values, e.g. 'operator.legal_name'
 */

export const LEGAL_PAGES = /** @type {const} */ (['impressum', 'privacy', 'terms', 'shipping', 'returns']);
export const LEGAL_LANGS = /** @type {const} */ (['en', 'de']);

const DICTS = { en, de };

/**
 * @param {unknown} lang
 * @returns {LegalLang}
 */
function normalizeLang(lang) {
  const code = String(lang ?? '').toLowerCase().split(/[-_]/)[0];
  return /** @type {LegalLang} */ (LEGAL_LANGS.includes(/** @type {any} */ (code)) ? code : 'en');
}

/**
 * Title of a legal page in the given language.
 * @param {LegalPageId} page
 * @param {string} [lang]
 * @returns {string}
 */
export function legalTitle(page, lang) {
  const dict = DICTS[normalizeLang(lang)];
  const title = dict.titles[/** @type {LegalPageId} */ (page)];
  if (!title) throw new Error(`Unknown legal page: ${page}`);
  return title;
}

/**
 * Render one legal page.
 * @param {LegalPageId} page
 * @param {LegalContext} ctx
 * @returns {LegalPage}
 */
export function renderLegalPage(page, ctx) {
  if (!LEGAL_PAGES.includes(/** @type {any} */ (page))) {
    throw new Error(`Unknown legal page: ${page}`);
  }
  const context = ctx ?? /** @type {any} */ ({});
  const lang = normalizeLang(context.lang);
  const dict = DICTS[lang];
  const updated =
    typeof context.updated === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(context.updated)
      ? context.updated
      : new Date().toISOString().slice(0, 10);

  const h = createHelpers({ ...context, lang }, dict);
  const sections = dict.pages[page](h).filter(Boolean);

  const parts = [];
  if (context.preview) parts.push(html`<p class="legal-note">${dict.previewNote}</p>`);
  for (const s of sections) {
    parts.push(
      html`<section class="legal-section" aria-labelledby="${s.id}">\n<h2 id="${s.id}">${s.heading}</h2>\n${s.body}\n</section>`,
    );
  }
  parts.push(html`<p>${dict.lastUpdated}: <time datetime="${updated}">${h.date(updated)}</time></p>`);

  return {
    page,
    lang,
    title: dict.titles[page],
    description: dict.descriptions[page](h),
    updated,
    html: parts.map((p) => toHtml(p)).join('\n'),
    toc: sections.map((s) => ({ id: s.id, heading: s.heading })),
    placeholders: [...h.placeholders],
  };
}
