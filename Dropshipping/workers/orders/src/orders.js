// Order pipeline: Stripe event -> order record -> Gelato draft -> status sync.
//
// Stripe is the retry queue. The shipping address exists only in the signed
// Stripe event (and in Stripe, and at Gelato); it is never stored here. If the
// Gelato draft cannot be created for a temporary reason, the handler answers
// 500 and Stripe delivers the event again (live mode: up to three days with
// exponential backoff, https://docs.stripe.com/webhooks). Permanent problems
// mark the order `failed` and answer 200; the owner finishes those by hand
// with the data in the Stripe dashboard.

import { FULFILMENT } from './fulfilment-map.js';
import { signFileUrl, validFileSecret } from './files.js';
import {
  GelatoError,
  buildOrderPayload,
  confirmDraft,
  createDraftOrder,
  extractTracking,
  findOrderByReference,
  getOrder,
  mapGelatoStatus,
  shippingAddress,
} from './gelato.js';
import { decodeOrderLines } from './lines.js';
import { log } from './log.js';
import { SYNCED } from './states.js';
import { orderRefFor, recipientOf, sessionFacts } from './stripe.js';
import { own } from './util.js';

/** Seconds one invocation may hold the supplier-order lock. */
export const LOCK_TTL_SECONDS = 90;
/** Orders checked with Gelato per cron run (D1 allows 50 queries per invocation on Free). */
export const SYNC_BATCH = 6;
const DEFAULT_FILE_TTL_DAYS = 30;

/** @typedef {'live'|'test'} Mode */
/** @typedef {{status: number, body: Record<string, unknown>}} Outcome */

/** @param {string} result @returns {Outcome} */
const done = (result) => ({ status: 200, body: { received: true, result } });
/** @param {string} code @returns {Outcome} */
const retry = (code) => ({ status: 500, body: { error: 'temporary', code } });

/** Settings that depend on Stripe live/test mode. Test orders never touch the live Gelato account. */
export function modeConfig(/** @type {Record<string, any>} */ env, /** @type {Mode} */ mode) {
  return mode === 'live'
    ? { stripeSecret: env.STRIPE_WEBHOOK_SECRET, gelatoKey: env.GELATO_API_KEY, gelatoWebhookSecret: env.GELATO_WEBHOOK_SECRET }
    : { stripeSecret: env.STRIPE_TEST_WEBHOOK_SECRET, gelatoKey: env.GELATO_TEST_API_KEY, gelatoWebhookSecret: env.GELATO_TEST_WEBHOOK_SECRET };
}

/**
 * Configuration mistakes that would mix test and live: the same secret or key
 * used for both. Returns a short code or null.
 * @param {Record<string, any>} env
 */
export function configProblem(env) {
  const same = (a, b) => typeof a === 'string' && a !== '' && a === b;
  if (same(env.STRIPE_WEBHOOK_SECRET, env.STRIPE_TEST_WEBHOOK_SECRET)) return 'stripe_secrets_identical';
  if (same(env.GELATO_API_KEY, env.GELATO_TEST_API_KEY)) return 'gelato_keys_identical';
  if (same(env.GELATO_WEBHOOK_SECRET, env.GELATO_TEST_WEBHOOK_SECRET)) return 'gelato_webhook_secrets_identical';
  return null;
}

export const autoConfirmOn = (/** @type {Record<string, any>} */ env) => env.GELATO_AUTO_CONFIRM === '1';

/**
 * Catalog data for each line (product UID, print file, price).
 * @param {{id: string, variant: string|null, qty: number}[]|null} decoded
 * @param {any} storeCfg  FULFILMENT[store]
 * @returns {{lines: any[], error: string|null, supplier: string|null}}
 */
export function resolveLines(decoded, storeCfg) {
  if (!storeCfg) return { lines: decoded ?? [], error: 'store_not_configured', supplier: null };
  if (!decoded) return { lines: [], error: 'lines_missing', supplier: null };
  const lines = [];
  const suppliers = new Set();
  for (const l of decoded) {
    const item = own(storeCfg.items, l.id);
    const entry = item ? (item.variants ? own(item.variants, l.variant ?? '') : l.variant ? null : item.default) : null;
    if (!item || !entry) return { lines: decoded, error: 'unknown_item', supplier: null };
    suppliers.add(item.supplier);
    lines.push({
      id: l.id,
      variant: l.variant,
      qty: l.qty,
      supplier: item.supplier,
      product_uid: entry.product_uid,
      print_file: entry.print_file,
      price_minor: entry.price_minor,
    });
  }
  const supplier = suppliers.has('gelato') ? 'gelato' : suppliers.size ? 'manual' : null;
  return { lines, error: null, supplier };
}

/**
 * Compare what Stripe charged for the goods with the catalog prices baked into
 * this Worker. A mismatch (price changed between build and deploy, a bug)
 * does not stop the draft, but it disables auto-confirm: the owner looks first.
 * @param {any[]} lines @param {ReturnType<typeof sessionFacts>} facts @param {any} storeCfg
 */
export function amountCheck(lines, facts, storeCfg) {
  if (!lines.length || facts.amountSubtotal === null || !storeCfg) return 'unknown';
  if (storeCfg.currency && facts.currency && storeCfg.currency !== facts.currency) return 'mismatch';
  const expected = lines.reduce((sum, l) => sum + l.price_minor * l.qty, 0);
  return expected === facts.amountSubtotal ? 'ok' : 'mismatch';
}

/**
 * Why a draft needs the owner even with auto-confirm on.
 * @param {any} row  orders row
 * @param {{country: string|null}} [recipient]
 * @param {any} [storeCfg]
 */
export function reviewReasons(row, recipient, storeCfg) {
  const reasons = [];
  if (row.amount_check !== 'ok') reasons.push(`amount_${row.amount_check ?? 'unknown'}`);
  if (row.livemode !== 1 && row.livemode !== true) reasons.push('test_mode');
  if (recipient && storeCfg?.ships_to?.length && !storeCfg.ships_to.includes(recipient.country)) reasons.push('country_not_in_ships_to');
  return reasons;
}

/**
 * @typedef {{
 *   env: Record<string, any>,
 *   store: ReturnType<typeof import('./store.js').createStore>,
 *   mode: Mode,
 *   now: number,
 *   baseUrl: string,
 *   fetch?: typeof fetch,
 *   sleep?: (ms: number) => Promise<void>,
 * }} Deps
 */

/** @param {Deps} deps @param {boolean} livemode */
function gelatoCtx(deps, livemode) {
  const cfg = modeConfig(deps.env, livemode ? 'live' : 'test');
  return { apiKey: cfg.gelatoKey, fetch: deps.fetch, sleep: deps.sleep };
}

/**
 * Handle a verified Stripe event.
 * @param {any} event @param {Deps} deps @returns {Promise<Outcome>}
 */
export async function handleStripeEvent(event, deps) {
  const { store, mode } = deps;
  const id = typeof event?.id === 'string' ? event.id : null;
  const type = typeof event?.type === 'string' ? event.type : null;
  if (!id || !type) return { status: 400, body: { error: 'Malformed event.' } };
  if ((event.livemode === true) !== (mode === 'live')) {
    log('stripe_mode_mismatch', { event_id: id, mode });
    return { status: 400, body: { error: 'Event mode does not match this endpoint.' } };
  }
  if (await store.hasEvent(id)) return done('duplicate_event');

  const obj = event.data?.object;
  /** @type {Outcome} */
  let outcome;
  let orderRef = null;
  switch (type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
    case 'checkout.session.async_payment_failed': {
      orderRef = await orderRefFor(obj);
      outcome = await handleSession(type, obj, orderRef, deps);
      break;
    }
    case 'charge.refunded': {
      const res = await handleRefund(obj, deps);
      orderRef = res.orderRef;
      outcome = res.outcome;
      break;
    }
    default:
      outcome = done('ignored');
  }
  log('stripe_event', { event_id: id, type, order_ref: orderRef, mode, http: outcome.status, code: String(outcome.body.result ?? outcome.body.code ?? '') });
  if (outcome.status === 200) await store.recordEvent(id, type, orderRef, deps.now);
  return outcome;
}

/**
 * @param {string} type @param {any} session @param {string} orderRef @param {Deps} deps
 * @returns {Promise<Outcome>}
 */
async function handleSession(type, session, orderRef, deps) {
  const { store, now } = deps;
  const facts = sessionFacts(session);
  if (!facts.sessionId) return { status: 400, body: { error: 'Malformed session.' } };
  if (facts.mode && facts.mode !== 'payment') return done('not_a_payment');
  if (facts.livemode !== (deps.mode === 'live')) return { status: 400, body: { error: 'Session mode does not match this endpoint.' } };

  const failed = type === 'checkout.session.async_payment_failed';
  const paid = !failed && (facts.paymentStatus === 'paid' || facts.paymentStatus === 'no_payment_required');
  let row = await store.getOrderBySession(facts.sessionId);

  if (!row) {
    const storeCfg = facts.store ? own(FULFILMENT, facts.store) : null;
    const { lines, error, supplier } = resolveLines(decodeOrderLines(session.metadata), storeCfg);
    const status = failed ? 'failed' : paid ? 'paid' : 'pending_payment';
    await store.insertOrder(
      {
        order_ref: orderRef,
        store: facts.store ?? 'unknown',
        livemode: facts.livemode,
        stripe_session_id: facts.sessionId,
        stripe_payment_intent: facts.paymentIntent,
        status,
        currency: facts.currency,
        amount_subtotal: facts.amountSubtotal,
        amount_shipping: facts.amountShipping,
        amount_total: facts.amountTotal,
        amount_check: amountCheck(error ? [] : lines, facts, storeCfg),
        lines: JSON.stringify(lines),
        supplier,
        last_error: failed ? 'payment_failed' : error,
      },
      now,
    );
    row = await store.getOrderBySession(facts.sessionId);
    if (!row) return retry('insert_failed'); // reference collision with another session: should not happen
    if (error) log('order_needs_owner', { order_ref: row.order_ref, code: error });
  } else if (failed) {
    const t = await store.transition(row.order_ref, 'failed', { source: 'stripe', note: 'payment_failed', fields: { last_error: 'payment_failed' }, now });
    return done(t.changed ? 'payment_failed' : 'no_change');
  } else if (paid && row.status === 'pending_payment') {
    await store.transition(row.order_ref, 'paid', { source: 'stripe', note: 'payment_succeeded', fields: { stripe_payment_intent: facts.paymentIntent ?? row.stripe_payment_intent }, now });
    row = await store.getOrder(row.order_ref);
  }

  if (failed) return done('payment_failed');
  if (!paid) return done('pending_payment');
  return createSupplierOrder(row, session, deps);
}

/**
 * Create the Gelato draft for a paid order, at most once.
 * @param {any} row @param {any} session @param {Deps} deps @returns {Promise<Outcome>}
 */
async function createSupplierOrder(row, session, deps) {
  const { store, now, env } = deps;
  const ref = row.order_ref;
  if (row.gelato_order_id) return done('supplier_order_exists');
  if (row.status !== 'paid') return done(`status_${row.status}`);
  if (['lines_missing', 'unknown_item', 'store_not_configured'].includes(row.last_error)) return done('needs_owner');
  if (row.supplier !== 'gelato') return done(row.supplier === 'manual' ? 'manual_fulfilment' : 'no_fulfilment');

  const lines = JSON.parse(row.lines).filter((/** @type {any} */ l) => l.supplier === 'gelato');
  if (lines.some((/** @type {any} */ l) => !l.product_uid || !l.print_file)) {
    // A deploy with the product UIDs fixes this; Stripe keeps retrying meanwhile.
    await store.update(ref, { last_error: 'config_missing' }, now);
    return retry('config_missing');
  }
  const livemode = row.livemode === 1;
  const gctx = gelatoCtx(deps, livemode);
  if (!gctx.apiKey) {
    if (!livemode) return done('gelato_test_key_not_set'); // test the Stripe side without a Gelato sandbox
    await store.update(ref, { last_error: 'gelato_key_missing' }, now);
    return retry('gelato_key_missing');
  }
  if (!validFileSecret(env.FILE_URL_SECRET)) {
    await store.update(ref, { last_error: 'file_secret_missing' }, now);
    return retry('file_secret_missing');
  }
  const storeCfg = own(FULFILMENT, row.store);
  const recipient = recipientOf(session);

  if (!(await store.acquireLock(ref, now, LOCK_TTL_SECONDS))) return retry('locked');
  log('supplier_order_start', { order_ref: ref, attempt: row.gelato_attempts + 1 });
  try {
    // An earlier attempt may have created the order without us learning its id.
    if (row.gelato_attempts > 0) {
      const found = await findOrderByReference(gctx, ref);
      if (found) {
        log('supplier_order_found', { order_ref: ref });
        return await recordSupplierOrder(row, found, reviewReasons(row, recipient, storeCfg), deps);
      }
    }
    const ttlDays = Math.min(Math.max(Number(env.FILE_URL_TTL_DAYS) || DEFAULT_FILE_TTL_DAYS, 1), 90);
    const exp = now + ttlDays * 86400;
    const items = [];
    for (const l of lines) {
      items.push({ productUid: l.product_uid, qty: l.qty, fileUrl: await signFileUrl({ base: deps.baseUrl, secret: env.FILE_URL_SECRET, orderRef: ref, file: l.print_file, exp }) });
    }
    const payload = buildOrderPayload({
      orderRef: ref,
      currency: storeCfg?.currency ?? row.currency,
      items,
      address: shippingAddress(recipient),
      shipmentMethodUid: typeof env.GELATO_SHIPMENT_METHOD_UID === 'string' && env.GELATO_SHIPMENT_METHOD_UID ? env.GELATO_SHIPMENT_METHOD_UID : null,
    });
    const created = await createDraftOrder(gctx, payload);
    log('supplier_order_created', { order_ref: ref, gelato_status: created.status });
    return await recordSupplierOrder(row, created, reviewReasons(row, recipient, storeCfg), deps);
  } catch (err) {
    if (!(err instanceof GelatoError)) {
      await store.releaseLock(ref, { last_error: 'internal_error' });
      log('supplier_order_error', { order_ref: ref, code: 'internal_error' });
      return retry('internal_error');
    }
    log('supplier_order_error', { order_ref: ref, code: err.code, http: err.status });
    if (err.retryable) {
      await store.releaseLock(ref, { last_error: err.code });
      return retry(err.code);
    }
    await store.releaseLock(ref, { last_error: err.code });
    await store.transition(ref, 'failed', { source: 'worker', note: err.code, now });
    return done('supplier_rejected');
  }
}

/**
 * Store the Gelato order id, then: auto-confirm (switch on, nothing to review)
 * or leave the draft for the owner.
 * @param {any} row @param {{id: string, status: string|null}} gelato @param {string[]} reasons @param {Deps} deps
 * @returns {Promise<Outcome>}
 */
async function recordSupplierOrder(row, gelato, reasons, deps) {
  const { store, now, env } = deps;
  const ref = row.order_ref;
  await store.update(ref, { gelato_order_id: gelato.id, gelato_status: gelato.status ?? 'draft', supplier_created_at: now, lock_until: null, last_error: null }, now);
  const isDraft = gelato.status === null || gelato.status === 'draft';
  if (!isDraft) {
    // found an order the owner has already confirmed
    const target = mapGelatoStatus(gelato.status);
    if (target) await store.transition(ref, target, { source: 'gelato-poll', note: 'found', now });
    return done('supplier_order_recorded');
  }
  if (!autoConfirmOn(env) || reasons.length) {
    await store.transition(ref, 'awaiting_owner', { source: 'worker', note: reasons.length ? reasons.join(',').slice(0, 100) : 'draft', now });
    if (reasons.length) log('draft_needs_review', { order_ref: ref, code: reasons.join(',') });
    return done('draft_awaiting_owner');
  }
  await store.transition(ref, 'draft_created', { source: 'worker', note: 'auto_confirm', now });
  return (await tryConfirm(ref, gelato.id, row.livemode === 1, deps)) ? done('order_confirmed') : done('draft_created_confirm_pending');
}

/** @param {string} ref @param {string} gelatoId @param {boolean} livemode @param {Deps} deps */
async function tryConfirm(ref, gelatoId, livemode, deps) {
  try {
    const res = await confirmDraft(gelatoCtx(deps, livemode), gelatoId);
    await deps.store.transition(ref, 'in_production', { source: 'worker', note: 'auto_confirmed', fields: { gelato_status: res.status ?? 'created', last_error: null }, now: deps.now });
    log('draft_confirmed', { order_ref: ref });
    return true;
  } catch (err) {
    const code = err instanceof GelatoError ? err.code : 'internal_error';
    await deps.store.update(ref, { last_error: `confirm_${code}`.slice(0, 60) }, deps.now);
    log('draft_confirm_failed', { order_ref: ref, code });
    return false;
  }
}

/**
 * charge.refunded: a full refund closes the order and revokes its file URLs.
 * The Gelato order is NOT cancelled automatically (the owner decides; see README).
 * @param {any} charge @param {Deps} deps
 */
async function handleRefund(charge, deps) {
  const pi = typeof charge?.payment_intent === 'string' ? charge.payment_intent : null;
  if (!pi) return { orderRef: null, outcome: done('no_payment_intent') };
  const row = await deps.store.getOrderByPaymentIntent(pi);
  if (!row) return { orderRef: null, outcome: done('unknown_order') };
  const refunded = Number.isInteger(charge.amount_refunded) ? charge.amount_refunded : null;
  if (refunded !== null) await deps.store.update(row.order_ref, { amount_refunded: refunded }, deps.now);
  if (charge.refunded !== true) {
    log('partial_refund', { order_ref: row.order_ref });
    return { orderRef: row.order_ref, outcome: done('partial_refund') };
  }
  const t = await deps.store.transition(row.order_ref, 'refunded', { source: 'stripe', note: 'refunded', now: deps.now });
  if (t.changed && row.gelato_order_id) log('refund_check_supplier_order', { order_ref: row.order_ref, status: row.status });
  return { orderRef: row.order_ref, outcome: done(t.changed ? 'refunded' : 'no_change') };
}

/**
 * Apply a Gelato status and tracking to an order (webhook or polling).
 * @param {any} row @param {unknown} gelatoStatus @param {{code: string, url: string|null, carrier: string|null}[]} tracking
 * @param {string} source @param {Deps} deps @param {{statusIsForOrder?: boolean}} [opts]
 */
export async function applyGelatoUpdate(row, gelatoStatus, tracking, source, deps, opts = {}) {
  const { store, now } = deps;
  const raw = typeof gelatoStatus === 'string' && /^[a-z_]{1,40}$/i.test(gelatoStatus) ? gelatoStatus.toLowerCase() : null;
  /** @type {Record<string, unknown>} */
  const fields = {};
  if (tracking.length) {
    let known = [];
    try {
      known = JSON.parse(row.tracking ?? '[]');
    } catch {
      known = [];
    }
    const merged = [...known];
    for (const t of tracking) if (!merged.some((k) => k.code === t.code)) merged.push(t);
    if (merged.length !== known.length) fields.tracking = JSON.stringify(merged.slice(0, 10));
  }
  const statusIsForOrder = opts.statusIsForOrder !== false;
  if (raw && statusIsForOrder) fields.gelato_status = raw;
  let target = raw && statusIsForOrder ? mapGelatoStatus(raw) : null;
  // A draft reported while auto-confirm is still pending stays draft_created (the cron confirms it).
  if (target === 'awaiting_owner' && row.status === 'draft_created') target = null;
  let changed = false;
  if (target && target !== row.status) {
    const t = await store.transition(row.order_ref, target, { source, note: raw, fields, now });
    changed = t.changed;
    // a late or repeated status (e.g. "printed" after "shipped") does not overwrite the newer one
    if (!changed) delete fields.gelato_status;
  }
  if (!changed && Object.keys(fields).length) await store.update(row.order_ref, fields, now);
  if (changed) log('order_status', { order_ref: row.order_ref, from: row.status, to: target, source, gelato_status: raw });
  return changed;
}

/**
 * Gelato webhook body (already authenticated).
 * Events: order_status_updated (whole order) and order_item_status_updated (one item: tracking only).
 * @param {any} body @param {Deps} deps @returns {Promise<Outcome>}
 */
export async function handleGelatoEvent(body, deps) {
  const ref = typeof body?.orderReferenceId === 'string' ? body.orderReferenceId : null;
  if (!ref || !/^[a-z0-9][a-z0-9-]{2,63}$/.test(ref)) return done('ignored');
  const row = await deps.store.getOrder(ref);
  if (!row || (row.livemode === 1) !== (deps.mode === 'live')) {
    log('gelato_unknown_order', { mode: deps.mode });
    return done('unknown_order');
  }
  const gid = typeof body.orderId === 'string' && /^[A-Za-z0-9-]{1,80}$/.test(body.orderId) ? body.orderId : null;
  if (row.gelato_order_id && gid && row.gelato_order_id !== gid) {
    log('gelato_order_id_mismatch', { order_ref: ref });
    return done('order_id_mismatch');
  }
  if (!row.gelato_order_id && gid) {
    await deps.store.update(ref, { gelato_order_id: gid, lock_until: null }, deps.now);
    row.gelato_order_id = gid;
  }
  const event = typeof body.event === 'string' ? body.event : 'order_status_updated';
  const changed = await applyGelatoUpdate(row, body.fulfillmentStatus, extractTracking(body), 'gelato-webhook', deps, {
    statusIsForOrder: event !== 'order_item_status_updated',
  });
  return done(changed ? 'updated' : 'recorded');
}

/**
 * Cron: check open Gelato orders, retry auto-confirm, prune, flag stuck orders.
 * @param {Omit<Deps, 'mode'|'baseUrl'>} deps
 */
export async function syncOrders(deps) {
  const { store, now, env } = deps;
  const full = /** @type {Deps} */ ({ ...deps, mode: 'live', baseUrl: '' });
  let checked = 0;
  for (const row of await store.listForSync([...SYNCED], SYNC_BATCH)) {
    const livemode = row.livemode === 1;
    const gctx = gelatoCtx(full, livemode);
    if (!gctx.apiKey) continue;
    checked += 1;
    try {
      if (row.status === 'draft_created') {
        if (autoConfirmOn(env) && reviewReasons(row).length === 0) {
          await tryConfirm(row.order_ref, row.gelato_order_id, livemode, full);
        } else {
          await store.transition(row.order_ref, 'awaiting_owner', { source: 'worker', note: 'auto_confirm_off', now });
        }
      } else {
        const data = await getOrder(gctx, row.gelato_order_id);
        await applyGelatoUpdate(row, data?.fulfillmentStatus, extractTracking(data), 'gelato-poll', full);
      }
    } catch (err) {
      log('sync_error', { order_ref: row.order_ref, code: err instanceof GelatoError ? err.code : 'internal_error' });
    }
    await store.update(row.order_ref, { synced_at: now }, now);
  }
  for (const s of await store.listStuck(now - 3 * 86400)) log('order_stuck_paid', { order_ref: s.order_ref, code: s.last_error });
  await store.pruneEvents(now - 35 * 86400);
  const days = Number(env.ORDER_RETENTION_DAYS);
  if (Number.isInteger(days) && days >= 30) await store.pruneOrders(now - days * 86400);
  log('sync_done', { count: checked });
  return checked;
}
