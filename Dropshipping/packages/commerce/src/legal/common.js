// Shared helpers for the legal page templates (build time; dependency-free).
//
// Every page template receives a helper object `h` created by createHelpers().
// The helpers escape all values (store data and OPERATOR_JSON are untrusted)
// and turn missing values into visible placeholders that are also collected in
// `h.placeholders`, so the build and the preview gate can report them.

import { html } from '../html.js';

/** EU member states (27) plus the EEA states Iceland, Liechtenstein and Norway (ISO 3166-1 alpha-2). */
export const EU_EEA_COUNTRIES = Object.freeze([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE',
  'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
  'IS', 'LI', 'NO',
]);

/**
 * True if any market is an EU/EEA country. Also accepts 'EL' (EU code for Greece) and 'EU'.
 * @param {unknown} markets
 * @returns {boolean}
 */
export function hasEuMarket(markets) {
  if (!Array.isArray(markets)) return false;
  return markets.some((m) => {
    const code = String(m ?? '').trim().toUpperCase();
    return code === 'EU' || code === 'EL' || EU_EEA_COUNTRIES.includes(code);
  });
}

/**
 * @param {unknown} v
 * @returns {boolean}
 */
function isBlank(v) {
  return v === null || v === undefined || (typeof v === 'string' && v.trim() === '');
}

/**
 * Render a day range such as "10-18" as "10–18".
 * @param {unknown} v
 * @returns {string}
 */
function dayRange(v) {
  return String(v).replace(/(\d)\s*-\s*(\d)/g, '$1–$2');
}

/**
 * @typedef {object} Dict
 * @property {string} missingWord
 * @property {string} storeNameFallback  used in plain text (meta descriptions) when the store has no name
 * @property {Record<string, string>} placeholderLabels
 */

/**
 * Create the helper object used by the page templates.
 * @param {any} ctx   LegalContext with a normalized `lang`
 * @param {Dict} dict Language dictionary
 */
export function createHelpers(ctx, dict) {
  const lang = ctx.lang;
  const locale = lang === 'de' ? 'de-CH' : 'en-CH';
  const store = ctx.store ?? {};
  const operator = ctx.operator ?? null;
  const policies = store.policies ?? {};
  /** @type {string[]} */
  const placeholders = [];

  let siteUrl = typeof ctx.siteUrl === 'string' && ctx.siteUrl !== '' ? ctx.siteUrl : '/';
  if (!siteUrl.endsWith('/')) siteUrl += '/';

  /** @param {string} key */
  function missing(key) {
    if (!placeholders.includes(key)) placeholders.push(key);
    const label = dict.placeholderLabels[key] ?? key;
    return html`<mark class="legal-placeholder" data-placeholder="${key}">[${dict.missingWord}: ${label}]</mark>`;
  }

  /** @param {string} code */
  function country(code) {
    const value = String(code ?? '').trim();
    if (/^[A-Za-z]{2}$/.test(value)) {
      try {
        const name = new Intl.DisplayNames([locale], { type: 'region' }).of(value.toUpperCase());
        if (name) return name;
      } catch {
        /* fall through */
      }
    }
    return value;
  }

  /** @param {string} code */
  function language(code) {
    const value = String(code ?? '').trim();
    try {
      const name = new Intl.DisplayNames([locale], { type: 'language' }).of(value);
      if (name) return name;
    } catch {
      /* fall through */
    }
    return value;
  }

  /** @param {string[]} names */
  function list(names) {
    try {
      return new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(names);
    } catch {
      return names.join(', ');
    }
  }

  const h = {
    lang,
    locale,
    store,
    operator,
    policies,
    placeholders,
    siteUrl,
    eu: hasEuMarket(store.markets),
    hosting: ctx.hosting === 'cloudflare-pages' ? 'cloudflare-pages' : 'github-pages',
    checkoutProvider: String(store.checkout?.provider ?? 'none'),
    // 'orders-worker' when paid orders go through workers/orders (D9); only with stripe-checkout.
    orderService: store.checkout?.provider === 'stripe-checkout' && store.checkout?.order_service === 'orders-worker' ? 'orders-worker' : 'none',
    analyticsProvider: String(store.analytics?.provider ?? 'none'),
    contact: store.contact ?? {},
    missing,
    country,
    language,
    list,

    /** Store name or placeholder. */
    storeName() {
      return isBlank(store.name) ? missing('store.name') : html`${store.name}`;
    },

    /** Store name as plain text, for meta descriptions (no markup, no placeholder). */
    storeNameText() {
      return isBlank(store.name) ? dict.storeNameFallback : String(store.name).trim();
    },

    /**
     * Operator field or placeholder. Country codes are shown as country names.
     * @param {'legal_name'|'street'|'postal_code'|'city'|'country'|'email'} field
     */
    op(field) {
      const v = operator?.[field];
      if (isBlank(v)) return missing(`operator.${field}`);
      if (field === 'country') return html`${country(v)}`;
      return html`${v}`;
    },

    /** Postal address block of the operator (with placeholders). */
    address() {
      return html`${h.op('legal_name')}<br>${h.op('street')}<br>${h.op('postal_code')} ${h.op('city')}<br>${h.op('country')}`;
    },

    /** One-line address of the operator (with placeholders). */
    addressLine() {
      return html`${h.op('legal_name')}, ${h.op('street')}, ${h.op('postal_code')} ${h.op('city')}, ${h.op('country')}`;
    },

    /** Operator email as a mailto link, or placeholder. */
    mail() {
      const v = operator?.email;
      if (isBlank(v)) return missing('operator.email');
      return html`<a href="mailto:${v}">${v}</a>`;
    },

    /** Optional operator field (phone, vat_id): value or null. */
    optional(field) {
      const v = operator?.[field];
      return isBlank(v) ? null : String(v);
    },

    /**
     * Policy value or placeholder. Numbers (including 0) are valid values.
     * @param {string} field
     */
    pol(field) {
      const v = policies[field];
      if (isBlank(v)) return missing(`policies.${field}`);
      return html`${typeof v === 'string' ? dayRange(v) : v}`;
    },

    /** Raw policy value (undefined becomes null). */
    policy(field) {
      const v = policies[field];
      return isBlank(v) ? null : v;
    },

    /**
     * Format a {amount, currency} object with Intl.
     * @param {{amount:number, currency?:string}} money
     */
    money(money) {
      const currency = String(money?.currency || store.currency || 'CHF').toUpperCase();
      const amount = Number(money?.amount);
      try {
        return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount);
      } catch {
        return `${currency} ${amount.toFixed(2)}`;
      }
    },

    /** Delivery countries (policies.ships_to, else store.markets) as names, or placeholder. */
    shipsTo() {
      const raw = Array.isArray(policies.ships_to) && policies.ships_to.length ? policies.ships_to : store.markets;
      if (!Array.isArray(raw) || raw.length === 0) return missing('policies.ships_to');
      return html`${list(raw.map(country))}`;
    },

    /** Contract languages from store.languages (default: the page language). */
    languages() {
      const langs = Array.isArray(store.languages) && store.languages.length ? store.languages : [lang];
      return html`${list(langs.map(language))}`;
    },

    /**
     * Link to a sibling page of the store, e.g. h.page('privacy') -> '/base/slug/privacy/'.
     * @param {string} slug
     */
    page(slug) {
      return `${siteUrl}${slug}/`;
    },

    /**
     * Anchor element (escaped).
     * @param {string} href
     * @param {unknown} text
     */
    link(href, text) {
      return html`<a href="${href}">${text}</a>`;
    },

    /**
     * Format a YYYY-MM-DD date for display.
     * @param {string} iso
     */
    date(iso) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
      if (!m) return String(iso);
      const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
      try {
        return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
      } catch {
        return String(iso);
      }
    },
  };
  return h;
}

/** Links to third-party privacy statements used by the templates. */
export const PRIVACY_LINKS = Object.freeze({
  'github-pages': 'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement',
  'cloudflare-pages': 'https://www.cloudflare.com/privacypolicy/',
  'cloudflare-web-analytics': 'https://www.cloudflare.com/privacypolicy/',
  goatcounter: 'https://www.goatcounter.com/help/privacy',
  'paypal-standard-cart': 'https://www.paypal.com/ch/legalhub/privacy-full',
  'stripe-payment-links': 'https://stripe.com/privacy',
  fdpic: 'https://www.edoeb.admin.ch/',
});
