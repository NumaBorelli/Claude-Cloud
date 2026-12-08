// D1 order store. Statements use the D1 client API only
// (prepare().bind().first()/run()/all(), https://developers.cloudflare.com/d1/worker-api/),
// so the tests run the same code against node:sqlite.
//
// No personal data is written here (see migrations/0001_orders.sql).

import { canTransition } from './states.js';
import { nowSec } from './util.js';

/** Columns update() may set. Keys never come from outside, but the allowlist keeps SQL fixed. */
const UPDATABLE = new Set([
  'stripe_payment_intent',
  'currency',
  'amount_subtotal',
  'amount_shipping',
  'amount_total',
  'amount_refunded',
  'amount_check',
  'lines',
  'supplier',
  'gelato_order_id',
  'gelato_status',
  'lock_until',
  'tracking',
  'last_error',
  'paid_at',
  'supplier_created_at',
  'shipped_at',
  'delivered_at',
  'synced_at',
]);

/** Timestamp column set when an order enters a status. */
const STAMP = { paid: 'paid_at', shipped: 'shipped_at', delivered: 'delivered_at' };

/** @param {unknown} v */
const sqlValue = (v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v);

/** @param {any} db  a D1Database binding */
export function createStore(db) {
  const one = (sql, ...args) => db.prepare(sql).bind(...args.map(sqlValue)).first();
  const run = async (sql, ...args) => (await db.prepare(sql).bind(...args.map(sqlValue)).run())?.meta?.changes ?? 0;
  const all = async (sql, ...args) => (await db.prepare(sql).bind(...args.map(sqlValue)).all())?.results ?? [];

  const store = {
    /** @param {string} ref */
    getOrder: (ref) => one('SELECT * FROM orders WHERE order_ref = ?', ref),
    /** @param {string} id */
    getOrderBySession: (id) => one('SELECT * FROM orders WHERE stripe_session_id = ?', id),
    /** @param {string} pi */
    getOrderByPaymentIntent: (pi) => one('SELECT * FROM orders WHERE stripe_payment_intent = ? ORDER BY created_at LIMIT 1', pi),

    /**
     * Insert a new order. Returns false when the reference or the session already exists.
     * @param {{order_ref: string, store: string, livemode: boolean, stripe_session_id: string, status: string,
     *   stripe_payment_intent?: string|null, currency?: string|null, amount_subtotal?: number|null,
     *   amount_shipping?: number|null, amount_total?: number|null, amount_check?: string|null,
     *   lines: string, supplier?: string|null, last_error?: string|null}} o
     * @param {number} [now]
     */
    async insertOrder(o, now = nowSec()) {
      const changes = await run(
        `INSERT INTO orders (order_ref, store, livemode, stripe_session_id, stripe_payment_intent, status, currency,
           amount_subtotal, amount_shipping, amount_total, amount_check, lines, supplier, last_error,
           created_at, updated_at, paid_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT DO NOTHING`,
        o.order_ref,
        o.store,
        o.livemode ? 1 : 0,
        o.stripe_session_id,
        o.stripe_payment_intent ?? null,
        o.status,
        o.currency ?? null,
        o.amount_subtotal ?? null,
        o.amount_shipping ?? null,
        o.amount_total ?? null,
        o.amount_check ?? null,
        o.lines,
        o.supplier ?? null,
        o.last_error ?? null,
        now,
        now,
        o.status === 'paid' ? now : null,
      );
      if (changes) await store.addEvent(o.order_ref, null, o.status, 'stripe', null, now);
      return changes === 1;
    },

    /**
     * Set columns (allowlisted) without changing the status.
     * @param {string} ref @param {Record<string, unknown>} fields @param {number} [now]
     */
    async update(ref, fields, now = nowSec()) {
      const keys = Object.keys(fields).filter((k) => UPDATABLE.has(k));
      if (!keys.length) return 0;
      return run(`UPDATE orders SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = ? WHERE order_ref = ?`, ...keys.map((k) => fields[k]), now, ref);
    },

    /**
     * Move an order to `to` if the state machine allows it. Compare-and-set on
     * the current status, so two concurrent updates cannot both apply.
     * @param {string} ref
     * @param {string} to
     * @param {{source: string, note?: string|null, fields?: Record<string, unknown>, now?: number}} opts
     * @returns {Promise<{changed: boolean, from: string|null}>}
     */
    async transition(ref, to, opts) {
      const now = opts.now ?? nowSec();
      const row = await store.getOrder(ref);
      if (!row) return { changed: false, from: null };
      const from = row.status;
      if (!canTransition(from, to)) return { changed: false, from };
      const fields = { ...(opts.fields ?? {}) };
      const stamp = STAMP[to];
      if (stamp && row[stamp] == null) fields[stamp] = now;
      const keys = Object.keys(fields).filter((k) => UPDATABLE.has(k));
      const sets = ['status = ?', 'updated_at = ?', ...keys.map((k) => `${k} = ?`)];
      const changes = await run(`UPDATE orders SET ${sets.join(', ')} WHERE order_ref = ? AND status = ?`, to, now, ...keys.map((k) => fields[k]), ref, from);
      if (!changes) return { changed: false, from };
      await store.addEvent(ref, from, to, opts.source, opts.note ?? null, now);
      return { changed: true, from };
    },

    /** @param {string} ref @param {string|null} from @param {string} to @param {string} source @param {string|null} note @param {number} now */
    addEvent: (ref, from, to, source, note, now) =>
      run('INSERT INTO order_events (order_ref, at, from_status, to_status, source, note) VALUES (?, ?, ?, ?, ?, ?)', ref, now, from, to, source, note),

    /**
     * Take the supplier-order lock: only one invocation creates the Gelato order.
     * Succeeds only for a paid order without a Gelato id whose lock is free or expired.
     * @param {string} ref @param {number} now @param {number} ttl seconds
     * @returns {Promise<boolean>}
     */
    async acquireLock(ref, now, ttl) {
      const changes = await run(
        `UPDATE orders SET lock_until = ?, gelato_attempts = gelato_attempts + 1, updated_at = ?
         WHERE order_ref = ? AND status = 'paid' AND gelato_order_id IS NULL AND (lock_until IS NULL OR lock_until <= ?)`,
        now + ttl,
        now,
        ref,
        now,
      );
      return changes === 1;
    },

    /** @param {string} ref @param {Record<string, unknown>} [fields] */
    releaseLock: (ref, fields = {}) => store.update(ref, { ...fields, lock_until: null }),

    /** @param {string} id */
    hasEvent: async (id) => (await one('SELECT event_id FROM stripe_events WHERE event_id = ?', id)) !== null,
    /** @param {string} id @param {string} type @param {string|null} ref @param {number} [now] */
    recordEvent: (id, type, ref, now = nowSec()) =>
      run('INSERT INTO stripe_events (event_id, type, order_ref, received_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING', id, type, ref, now),

    /**
     * Count a print-file download (measures when Gelato fetches files).
     * @param {string} ref @param {number} [now]
     */
    countFileFetch: (ref, now = nowSec()) =>
      run('UPDATE orders SET file_fetches = file_fetches + 1, first_file_fetch_at = COALESCE(first_file_fetch_at, ?) WHERE order_ref = ?', now, ref),

    /**
     * Orders the cron job checks with Gelato, least recently checked first.
     * @param {string[]} statuses @param {number} limit
     */
    listForSync: (statuses, limit) =>
      all(
        `SELECT * FROM orders WHERE gelato_order_id IS NOT NULL AND status IN (${statuses.map(() => '?').join(', ')})
         ORDER BY COALESCE(synced_at, 0) ASC, created_at ASC LIMIT ?`,
        ...statuses,
        limit,
      ),

    /** Paid orders still without a supplier order, older than `before`. @param {number} before */
    listStuck: (before) => all(`SELECT order_ref, store, last_error FROM orders WHERE status = 'paid' AND supplier = 'gelato' AND created_at < ? LIMIT 20`, before),

    /** Idempotency records are only needed while Stripe can still retry (3 days). @param {number} before */
    pruneEvents: (before) => run('DELETE FROM stripe_events WHERE received_at < ?', before),

    /**
     * Delete closed orders older than `before` (only when ORDER_RETENTION_DAYS is set).
     * @param {number} before
     */
    async pruneOrders(before) {
      const closed = "status IN ('delivered', 'cancelled', 'refunded', 'failed')";
      await run(`DELETE FROM order_events WHERE order_ref IN (SELECT order_ref FROM orders WHERE ${closed} AND updated_at < ?)`, before);
      return run(`DELETE FROM orders WHERE ${closed} AND updated_at < ?`, before);
    },
  };
  return store;
}
