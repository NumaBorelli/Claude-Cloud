// Order state machine. One status per order (orders.status in D1).
//
//   pending_payment ──> paid ──> draft_created ──> in_production ──> shipped ──> delivered
//                         │            │                ^
//                         └──> awaiting_owner ──────────┘   (the owner confirms the Gelato draft)
//
//   from any open status: failed, cancelled, refunded
//
// - pending_payment: Checkout completed, payment not final yet (delayed methods).
// - paid:            payment confirmed; no supplier order yet (or creating it failed and will be retried).
// - draft_created:   Gelato draft exists; auto-confirm is on but has not succeeded yet (the cron retries).
// - awaiting_owner:  Gelato draft exists; the owner reviews and confirms it in the Gelato dashboard.
// - in_production:   Gelato accepted a real order (owner confirmed, or auto-confirm).
// - shipped / delivered: from Gelato (webhook or polling), with tracking.
// - failed:          needs the owner (supplier rejected the order, payment failed, parcel returned, ...).
// - cancelled:       cancelled at Gelato or by the owner.
// - refunded:        fully refunded in Stripe (terminal).
//
// Supplier statuses can arrive late, twice or out of order (webhook and polling
// both report). Forward moves along the main line may skip steps; backward
// moves are ignored, so a stale "printed" never overwrites "shipped".

export const STATUSES = Object.freeze([
  'pending_payment',
  'paid',
  'draft_created',
  'awaiting_owner',
  'in_production',
  'shipped',
  'delivered',
  'failed',
  'cancelled',
  'refunded',
]);

/** Position on the main line. draft_created and awaiting_owner are alternatives at the same step. */
const RANK = Object.freeze({
  pending_payment: 0,
  paid: 1,
  draft_created: 2,
  awaiting_owner: 2,
  in_production: 3,
  shipped: 4,
  delivered: 5,
});

/** Statuses that end the supplier flow. */
export const TERMINAL = Object.freeze(['delivered', 'cancelled', 'refunded']);

/** Statuses in which Gelato may still need the print file. */
export const FILE_ALLOWED = Object.freeze(['paid', 'draft_created', 'awaiting_owner', 'in_production']);

/** Statuses the cron job keeps in sync with Gelato. */
export const SYNCED = Object.freeze(['draft_created', 'awaiting_owner', 'in_production', 'shipped']);

/**
 * May an order move from `from` to `to`?
 * @param {string} from
 * @param {string} to
 */
export function canTransition(from, to) {
  if (!STATUSES.includes(from) || !STATUSES.includes(to) || from === to) return false;
  if (from === 'refunded') return false;
  if (to === 'refunded') return true; // a refund can follow any status, also after delivery
  if (from === 'cancelled') return false;
  if (to === 'cancelled') return from !== 'delivered';
  if (to === 'failed') return from !== 'delivered';
  if (from === 'failed') return false; // the owner resolves failed orders by hand (refund or manual order)
  if (from === 'draft_created' && to === 'awaiting_owner') return true; // auto-confirm switched off meanwhile
  if (from === 'awaiting_owner' && to === 'draft_created') return false;
  return RANK[to] > RANK[from];
}
