// Preview gate (docs/ARCHITECTURE.md hard constraint 5, docs/DECISIONS.md D4).
// Isomorphic and pure: unit-tested, used by stores at build time and by
// scripts/build-all.mjs to refuse a `live` store that lacks prerequisites.
//
// A store renders in preview mode (banner, noindex, checkout disabled) unless
// ALL of these hold:
//   - stores.json status is `live`
//   - it is not a demo fixture
//   - a complete operator identity is available (OPERATOR_JSON)
//   - checkout provider is not `none` and its status is `tested`
//     (configured AND verified end-to-end by the owner, per D4)
//   - the store policies needed by the legal pages are filled in, and the
//     rendered legal pages contain no placeholders (pass legalPlaceholders;
//     see legal-status.js)
//   - FORCE_PREVIEW is not set in the environment

/** Checkout statuses that allow a store to go live. */
export const CHECKOUT_LIVE_STATUSES = Object.freeze(['tested']);

/** Checkout providers that may never be used by a live store. */
export const PROVIDERS_BLOCKED_FOR_LIVE = Object.freeze([
  // Deprecated by PayPal; amounts are built in the browser and can be tampered
  // with (research/legal/payments.md 5d, launch gate G6/B8).
  'paypal-standard-cart',
]);

/** Store policy fields the legal pages need before a store may go live. */
export const POLICY_FIELDS_REQUIRED_FOR_LIVE = Object.freeze([
  'ships_to',
  'ships_from',
  'processing_days',
  'delivery_days',
  'shipping_fee',
  'duties',
  'returns_window_days',
  'return_shipping_paid_by',
  'refund_days',
  'return_to',
]);

/**
 * @param {{provider?: string, status?: string}|null|undefined} checkout
 */
export function checkoutReady(checkout) {
  return Boolean(
    checkout &&
      checkout.provider &&
      checkout.provider !== 'none' &&
      CHECKOUT_LIVE_STATUSES.includes(String(checkout.status)),
  );
}

/**
 * @param {Record<string, unknown>|null|undefined} policies
 * @returns {string[]} missing policy fields
 */
export function missingPolicies(policies) {
  const p = policies || {};
  return POLICY_FIELDS_REQUIRED_FOR_LIVE.filter((k) => p[k] === null || p[k] === undefined || p[k] === '');
}

/**
 * ships_to must list exactly the store markets (launch gate B3). Returns a
 * short description of the mismatch, or null.
 * @param {{markets?: string[], policies?: {ships_to?: string[]|null}}} store
 */
export function shipsToMismatch(store) {
  const shipsTo = store?.policies?.ships_to;
  if (!Array.isArray(shipsTo)) return null; // reported as a missing policy
  const a = [...new Set(shipsTo)].sort().join(',');
  const b = [...new Set(store.markets ?? [])].sort().join(',');
  return a === b ? null : `ships_to=[${a}] markets=[${b}]`;
}

/** @param {string|undefined} v */
function truthy(v) {
  return v !== undefined && v !== '' && v !== '0' && String(v).toLowerCase() !== 'false';
}

/**
 * @typedef {object} GateResult
 * @property {boolean} preview        render in preview mode
 * @property {string[]} reasons       every reason the store is in preview (empty when live)
 * @property {boolean} liveRequested  stores.json says `live`
 * @property {string[]} liveBlockers  reasons that make a requested `live` invalid (build must fail)
 */

/**
 * @param {object} input
 * @param {{status?: string, demo?: boolean, checkout?: any, policies?: any}|null|undefined} input.store
 * @param {object|null|undefined} input.operator  a complete operator or null (see operator.js)
 * @param {Record<string, string|undefined>} [input.env]
 * @param {string[]} [input.legalPlaceholders]  placeholder keys left in the rendered legal pages
 * @returns {GateResult}
 */
export function previewGate({ store, operator, env = {}, legalPlaceholders = [] }) {
  if (!store) {
    return { preview: true, reasons: ['store-missing'], liveRequested: false, liveBlockers: [] };
  }
  /** @type {string[]} */
  const blockers = [];
  if (store.demo) blockers.push('demo-store');
  if (!operator) blockers.push('operator-missing');
  if (!checkoutReady(store.checkout)) blockers.push('checkout-not-ready');
  if (PROVIDERS_BLOCKED_FOR_LIVE.includes(store.checkout?.provider)) blockers.push(`checkout-provider-not-allowed-live:${store.checkout.provider}`);
  const mismatch = shipsToMismatch(store);
  if (mismatch) blockers.push(`ships-to-mismatch:${mismatch}`);
  const missing = missingPolicies(store.policies);
  if (missing.length) blockers.push(`policies-incomplete:${missing.join(',')}`);
  if (legalPlaceholders.length) blockers.push(`legal-incomplete:${[...new Set(legalPlaceholders)].join(',')}`);

  const liveRequested = store.status === 'live';
  const reasons = [...blockers];
  if (!liveRequested) reasons.unshift(`status-${store.status ?? 'unknown'}`);
  if (truthy(env.FORCE_PREVIEW)) reasons.push('forced-by-env');

  return {
    preview: reasons.length > 0,
    reasons,
    liveRequested,
    liveBlockers: liveRequested ? blockers : [],
  };
}

/**
 * @param {Parameters<typeof previewGate>[0]['store']} store
 * @param {object|null} operator
 * @param {Record<string, string|undefined>} [env]
 */
export function isPreview(store, operator = null, env = {}) {
  return previewGate({ store, operator, env }).preview;
}

/**
 * Throw if the store is marked `live` but does not meet the prerequisites.
 * @param {Parameters<typeof previewGate>[0]['store'] & {slug?: string}} store
 * @param {object|null} operator
 * @param {string[]} [legalPlaceholders]
 */
export function assertLiveAllowed(store, operator, legalPlaceholders = []) {
  const gate = previewGate({ store, operator, legalPlaceholders });
  if (gate.liveRequested && gate.liveBlockers.length) {
    throw new Error(
      `Store "${store?.slug ?? '?'}" is marked live but is missing: ${gate.liveBlockers.join('; ')}. ` +
        'Set its status back to preview, or provide OPERATOR_JSON, a tested checkout, complete policies and legal pages without placeholders.',
    );
  }
  return gate;
}
