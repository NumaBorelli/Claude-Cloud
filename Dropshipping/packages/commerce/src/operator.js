// Operator identity (the legal seller), injected at build time from the
// OPERATOR_JSON environment variable (a GitHub Actions secret in CI).
// It is never stored in the repository. Never log its value: it contains
// personal data. Error messages below never echo the input.

/**
 * @typedef {object} Operator
 * @property {string} legal_name   Full legal name of the person or company that sells
 * @property {string} street       Street and number
 * @property {string} postal_code
 * @property {string} city
 * @property {string} country      ISO 3166-1 alpha-2 code (e.g. "CH") or country name
 * @property {string} email        Contact email shown in the Impressum (UWG Art. 3 para. 1 lit. s)
 * @property {string|null} phone   Optional
 * @property {string|null} vat_id  Optional, e.g. "CHE-123.456.789 MWST". Absent means not VAT-registered.
 * @property {string|null} legal_form  Optional, e.g. "Einzelunternehmen" (sole proprietorship)
 * @property {string|null} uid     Optional Swiss business identification number (UID), e.g. "CHE-123.456.789"
 * @property {string|null} commercial_register  Optional commercial register entry, if registered
 */

/** Fields that must be present and non-empty. */
export const OPERATOR_REQUIRED = /** @type {const} */ ([
  'legal_name',
  'street',
  'postal_code',
  'city',
  'country',
  'email',
]);

/** Optional fields. */
export const OPERATOR_OPTIONAL = /** @type {const} */ (['phone', 'vat_id', 'legal_form', 'uid', 'commercial_register']);

/**
 * @typedef {object} OperatorResult
 * @property {Operator|null} operator  The operator when complete and valid, otherwise null
 * @property {string[]} missing        Required fields that are missing or invalid
 * @property {string|null} error       Parse error (never contains the input)
 * @property {boolean} provided        Whether OPERATOR_JSON was set at all
 */

/**
 * Parse an OPERATOR_JSON string.
 * @param {string|undefined|null} json
 * @returns {OperatorResult}
 */
export function parseOperator(json) {
  if (json === undefined || json === null || String(json).trim() === '') {
    return { operator: null, missing: [...OPERATOR_REQUIRED], error: null, provided: false };
  }
  let data;
  try {
    data = JSON.parse(String(json));
  } catch {
    return {
      operator: null,
      missing: [...OPERATOR_REQUIRED],
      error: 'OPERATOR_JSON is not valid JSON',
      provided: true,
    };
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return {
      operator: null,
      missing: [...OPERATOR_REQUIRED],
      error: 'OPERATOR_JSON must be a JSON object',
      provided: true,
    };
  }
  /** @type {Record<string, string|null>} */
  const clean = {};
  const missing = [];
  for (const key of OPERATOR_REQUIRED) {
    const value = typeof data[key] === 'string' ? data[key].trim() : '';
    if (!value) missing.push(key);
    clean[key] = value;
  }
  if (clean.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email) && !missing.includes('email')) {
    missing.push('email');
  }
  for (const key of OPERATOR_OPTIONAL) {
    const value = typeof data[key] === 'string' ? data[key].trim() : '';
    clean[key] = value || null;
  }
  if (missing.length) {
    return { operator: null, missing, error: null, provided: true };
  }
  return { operator: /** @type {Operator} */ (/** @type {unknown} */ (clean)), missing: [], error: null, provided: true };
}

/**
 * Read the operator from the environment (default: process.env.OPERATOR_JSON).
 * @param {Record<string, string|undefined>} [env]
 * @returns {OperatorResult}
 */
export function readOperator(env) {
  const source = env ?? (typeof process !== 'undefined' ? process.env : {});
  return parseOperator(source.OPERATOR_JSON);
}

/**
 * One-line postal address, e.g. "Street 1, 8000 Zurich, CH".
 * @param {Operator} op
 * @returns {string}
 */
export function formatOperatorAddress(op) {
  return [op.street, `${op.postal_code} ${op.city}`.trim(), op.country].filter(Boolean).join(', ');
}
