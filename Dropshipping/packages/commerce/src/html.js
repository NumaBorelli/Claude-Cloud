// HTML escaping helpers. Isomorphic (build time and browser).
//
// `html` is a tagged template: every interpolated value is escaped unless it
// was produced by `raw()` or by another `html` call. Arrays are joined.
// Use it for every HTML string the core generates (legal pages, checkout
// panels), so that data from JSON files or OPERATOR_JSON can never inject markup.

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/**
 * Escape a value for use in HTML text or a double-quoted attribute.
 * `null` and `undefined` become an empty string.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/** Same as escapeHtml; named for readability at attribute call sites. */
export const escapeAttr = escapeHtml;

/** @typedef {{ __html: string }} SafeHtml */

/**
 * Mark a string as trusted HTML (it will not be escaped by `html`).
 * Only pass strings you generated yourself.
 * @param {string} markup
 * @returns {SafeHtml}
 */
export function raw(markup) {
  return { __html: String(markup ?? '') };
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function render(value) {
  if (value === null || value === undefined || value === false) return '';
  if (Array.isArray(value)) return value.map(render).join('');
  if (typeof value === 'object' && value !== null && '__html' in value) {
    return /** @type {SafeHtml} */ (value).__html;
  }
  return escapeHtml(value);
}

/**
 * Tagged template literal producing escaped HTML.
 * @example html`<p>${userText}</p>`  // userText is escaped
 * @param {TemplateStringsArray} strings
 * @param {...unknown} values
 * @returns {SafeHtml}
 */
export function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += render(values[i]) + strings[i + 1];
  return { __html: out };
}

/**
 * Convert a SafeHtml (or plain string, which is escaped) to a string.
 * @param {SafeHtml | string | unknown[]} value
 * @returns {string}
 */
export function toHtml(value) {
  return render(value);
}

const LINE_SEPARATOR = new RegExp(String.fromCharCode(0x2028), "g");
const PARAGRAPH_SEPARATOR = new RegExp(String.fromCharCode(0x2029), "g");

/**
 * Serialize data for an inline <script type="application/json"> or JSON-LD
 * block without allowing `</script>` or HTML comment injection.
 * @param {unknown} data
 * @returns {string}
 */
export function safeJson(data) {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(LINE_SEPARATOR, '\\u2028')
    .replace(PARAGRAPH_SEPARATOR, '\\u2029');
}
