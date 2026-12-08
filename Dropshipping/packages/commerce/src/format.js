// Money formatting and minor-unit arithmetic. Isomorphic.
//
// Prices are stored in data/ as numbers in major units (e.g. 24.9 = CHF 24.90).
// All arithmetic happens in minor units (Rappen/cents, integers) to avoid
// floating-point errors. Every currency used by the portfolio (CHF, EUR, USD)
// has two decimal places.

export const DEFAULT_LOCALE = 'de-CH';
export const DEFAULT_CURRENCY = 'CHF';

/**
 * Locale for a store language and market, e.g. ('en', 'CH') -> 'en-CH'.
 * @param {string} [lang]
 * @param {string} [market]
 */
export function localeFor(lang = 'de', market = 'CH') {
  return `${String(lang || 'de').toLowerCase()}-${String(market || 'CH').toUpperCase()}`;
}

/** @type {Map<string, Intl.NumberFormat>} */
const formatters = new Map();

/**
 * Format an amount as a localized currency string using Intl.
 * Returns '' for null/undefined/non-numeric input.
 * @param {number|string|null|undefined} amount  major units
 * @param {string} [currency]  ISO 4217 code
 * @param {string} [locale]    BCP 47 locale, e.g. 'de-CH'
 * @returns {string}
 */
export function formatPrice(amount, currency = DEFAULT_CURRENCY, locale = DEFAULT_LOCALE) {
  if (amount === null || amount === undefined || amount === '') return '';
  const value = Number(amount);
  if (!Number.isFinite(value)) return '';
  const cur = String(currency || DEFAULT_CURRENCY).toUpperCase();
  const key = `${locale}|${cur}`;
  try {
    let nf = formatters.get(key);
    if (!nf) {
      nf = new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: cur,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      formatters.set(key, nf);
    }
    return nf.format(fromMinor(toMinor(value)));
  } catch {
    return `${cur} ${fromMinor(toMinor(value)).toFixed(2)}`;
  }
}

/**
 * Major units to integer minor units with correct decimal rounding
 * (1.005 -> 101, 0.1 + 0.2 issues avoided).
 * @param {number|string} amount
 * @returns {number}
 */
export function toMinor(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return 0;
  const text = String(value);
  if (/e/i.test(text)) return Math.round(value * 100);
  const shifted = Number(`${text}e2`);
  // Math.round rounds -0.5 towards +inf; mirror positive behaviour for negatives.
  return value < 0 ? -Math.round(-shifted) : Math.round(shifted);
}

/**
 * Integer minor units to major units.
 * @param {number} minor
 * @returns {number}
 */
export function fromMinor(minor) {
  return Math.round(Number(minor) || 0) / 100;
}
