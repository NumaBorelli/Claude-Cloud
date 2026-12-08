// Checks of one store entry (data/stores.json or the template fixture) that go
// beyond the JSON Schema: provider configs, the checkout the build would
// resolve, analytics and shipping markets. Used by scripts/validate-data.mjs.

import { getProvider, PROVIDERS, resolveCheckout } from '../../packages/commerce/src/checkout/index.js';
import { validateAnalytics } from '../../packages/commerce/src/analytics.js';
import { shipsToMismatch } from '../../packages/commerce/src/preview.js';
import { BUILD_STATUSES } from './common.mjs';

/** @typedef {{level: 'error'|'warning', msg: string}} Finding */

/**
 * @param {any} s  store entry
 * @returns {Finding[]}
 */
export function storeConfigFindings(s) {
  /** @type {Finding[]} */
  const out = [];
  const err = (msg) => out.push({ level: 'error', msg });
  const warn = (msg) => out.push({ level: 'warning', msg });
  const live = s?.status === 'live';
  const c = s?.checkout ?? {};

  /** @type {Set<string>} */
  const reported = new Set();
  if (c.provider && PROVIDERS[c.provider] && ['configured', 'tested'].includes(c.status)) {
    for (const p of getProvider(c.provider).validateConfig(c)) {
      err(`store "${s.slug}": ${p}`);
      reported.add(p);
    }
  }
  // What the build would resolve (packages/commerce/src/checkout resolveCheckout):
  // any problem there keeps checkout disabled. A live store builds with
  // preview: false, every other built status renders in preview mode.
  if (live || BUILD_STATUSES.includes(s?.status)) {
    for (const p of resolveCheckout(s, { preview: !live }).problems) {
      if (reported.has(p)) continue;
      (live ? err : warn)(`store "${s.slug}": ${p} (checkout stays disabled)`);
    }
  }

  for (const p of validateAnalytics(s?.analytics)) err(`store "${s.slug}": ${p}`);
  const mismatch = shipsToMismatch(s);
  if (mismatch) (live ? err : warn)(`store "${s.slug}": policies.ships_to must match markets (${mismatch})`);
  if (live) {
    if (c.status !== 'tested' || c.provider === 'none') err(`store "${s.slug}" is live but checkout is not "tested" (docs/DECISIONS.md D4)`);
    warn(`store "${s.slug}" is live: the build also requires OPERATOR_JSON and complete policies`);
  }
  return out;
}
