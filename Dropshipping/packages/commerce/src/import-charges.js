// Swiss import VAT and carrier clearance fees for parcels shipped from abroad
// (dropshipping). Figures are configuration with an "as of" date and sources,
// not hard-coded text: re-check them before relying on them, and override per
// store with stores.json -> policies.import_charges (same shape, partial).
//
// Sources (research/legal/store-compliance-ch-eu.md, A9):
// - Import VAT of CHF 5 or less per assessment is not collected (SR 641.204 Art. 1 lit. d);
//   BAZG: this corresponds to a taxable value of CHF 62 at 8.1 %, shipping included.
// - Carriers set their own clearance fees (Swiss Post example below).

import { toMinor } from './format.js';

export const SWISS_IMPORT_CHARGES = Object.freeze({
  as_of: '2026-12-08',
  vat_rate_pct: 8.1,
  threshold_chf: 62,
  carrier_example: Object.freeze({ carrier: 'Swiss Post', base_fee_chf: 16, percent: 3, origin: 'non-EU' }),
  sources: Object.freeze({
    bazg: 'https://www.bazg.admin.ch/de/postversand-interneteinkauf-kurierverkehr-einfuhr-firmen',
    carrier: 'https://www.post.ch/de/empfangen/importverzollung',
  }),
});

/**
 * Effective import-charge figures for a store (defaults merged with overrides).
 * @param {{import_charges?: Partial<typeof SWISS_IMPORT_CHARGES>}|null|undefined} policies
 */
export function importCharges(policies) {
  const o = policies?.import_charges ?? {};
  return {
    ...SWISS_IMPORT_CHARGES,
    ...o,
    carrier_example: { ...SWISS_IMPORT_CHARGES.carrier_example, ...(o.carrier_example ?? {}) },
    sources: { ...SWISS_IMPORT_CHARGES.sources, ...(o.sources ?? {}) },
  };
}

const DOMESTIC = new Set(['ch', 'switzerland', 'schweiz', 'suisse', 'svizzera']);

/** True unless the store ships from Switzerland. Unknown origin counts as abroad. */
export function shipsFromAbroad(policies) {
  const from = String(policies?.ships_from ?? '').trim().toLowerCase();
  return !DOMESTIC.has(from);
}

/**
 * Whether the import-charges notice applies to a Swiss cart total.
 * @param {number} totalMinor  subtotal plus shipping, minor units (CHF)
 * @param {any} policies
 */
export function importNoticeApplies(totalMinor, policies) {
  if (policies?.duties === 'included' || !shipsFromAbroad(policies)) return false;
  return totalMinor > toMinor(importCharges(policies).threshold_chf);
}
