// Gelato Order API v4 client (fetch only, injectable for tests).
//
// Sources (checked 2026-12-08; details and the unverified points in README.md):
// - Base URL https://order.gelatoapis.com, header X-API-KEY, JSON bodies
//   (Gelato API reference, mirrored at https://apis.io/apis/gelato/gelato-orders-api/;
//   the reference itself, dashboard.gelato.com/docs, refused our fetcher with 403).
// - POST /v4/orders with orderType "draft": a draft is not produced until it is
//   converted, in the dashboard or with PATCH /v4/orders/{id} {"orderType":"order"}
//   (same flow in Odoo 18's sale_gelato module:
//   https://github.com/odoo/odoo/blob/18.0/addons/sale_gelato/models/sale_order.py).
// - Required order fields: orderReferenceId, customerReferenceId, items
//   (itemReferenceId, productUid, files[{type, url}], quantity), shippingAddress.
// - POST /v4/orders:search, GET /v4/orders/{id}.
//
// The client never logs and never returns Gelato's error text: Gelato can quote
// the shipping address back in a validation message.

export const GELATO_ORDER_API = 'https://order.gelatoapis.com';

export class GelatoError extends Error {
  /**
   * @param {string} code  short machine code, safe to log and store
   * @param {{status?: number|null, retryable: boolean, maybeCreated?: boolean}} info
   */
  constructor(code, info) {
    super(code);
    this.code = code;
    this.status = info.status ?? null;
    this.retryable = info.retryable;
    // The request may have reached Gelato and created the order (timeout, 5xx):
    // the next attempt must look the order up before creating it again.
    this.maybeCreated = info.maybeCreated ?? false;
  }
}

/**
 * Classify a failed response. 400/404/422 are definite rejections (no order).
 * 401/403 are a key problem the owner fixes; the request was not processed.
 * 409 may mean the reference already exists, 5xx may have created the order.
 * @param {number} status
 */
export function classifyStatus(status) {
  if (status === 401 || status === 403) return new GelatoError(`gelato_auth_${status}`, { status, retryable: true });
  if (status === 429) return new GelatoError('gelato_rate_limited', { status, retryable: true });
  if (status === 409) return new GelatoError('gelato_conflict', { status, retryable: true, maybeCreated: true });
  if (status >= 500) return new GelatoError(`gelato_${status}`, { status, retryable: true, maybeCreated: true });
  return new GelatoError(`gelato_rejected_${status}`, { status, retryable: false });
}

/**
 * @typedef {{apiKey: string, fetch?: typeof fetch, baseUrl?: string, timeoutMs?: number, sleep?: (ms: number) => Promise<void>}} GelatoCtx
 */

/**
 * One request. Throws GelatoError; never includes the response text.
 * @param {GelatoCtx} ctx
 * @param {string} method
 * @param {string} path
 * @param {unknown} [body]
 */
export async function gelatoRequest(ctx, method, path, body) {
  if (typeof ctx.apiKey !== 'string' || ctx.apiKey.length < 8) throw new GelatoError('gelato_key_missing', { retryable: true });
  const doFetch = ctx.fetch ?? fetch;
  let res;
  try {
    res = await doFetch(`${ctx.baseUrl ?? GELATO_ORDER_API}${path}`, {
      method,
      headers: { 'X-API-KEY': ctx.apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(ctx.timeoutMs ?? 8000),
    });
  } catch {
    // network error or timeout: the order may or may not exist now
    throw new GelatoError('gelato_network', { retryable: true, maybeCreated: method === 'POST' });
  }
  if (!res.ok) {
    await res.body?.cancel().catch(() => {});
    throw classifyStatus(res.status);
  }
  try {
    return await res.json();
  } catch {
    throw new GelatoError('gelato_bad_json', { status: res.status, retryable: true, maybeCreated: method === 'POST' });
  }
}

/**
 * Idempotent reads and the draft confirmation are retried a few times inside
 * one invocation. Order creation is NOT (see createDraftOrder).
 * @param {GelatoCtx} ctx
 * @param {string} method
 * @param {string} path
 * @param {unknown} [body]
 * @param {number} [tries]
 */
export async function gelatoRequestWithRetry(ctx, method, path, body, tries = 3) {
  const sleep = ctx.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  for (let attempt = 1; ; attempt++) {
    try {
      return await gelatoRequest(ctx, method, path, body);
    } catch (err) {
      const again = err instanceof GelatoError && err.retryable && !/^gelato_auth|gelato_key_missing/.test(err.code) && attempt < tries;
      if (!again) throw err;
      await sleep(250 * 2 ** (attempt - 1));
    }
  }
}

/**
 * Split "Anna Maria Muster" into first and last name. Gelato requires a first
 * name; with a single word it is used for both fields.
 * @param {string|null} full
 */
export function splitName(full) {
  const parts = String(full ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: null, lastName: null };
  if (parts.length === 1) return { firstName: parts[0], lastName: parts[0] };
  return { firstName: parts.slice(0, -1).join(' '), lastName: parts[parts.length - 1] };
}

/**
 * Gelato shippingAddress from the Stripe recipient (recipientOf()). Throws when
 * a required field is missing. The object is sent to Gelato and then dropped.
 * @param {ReturnType<typeof import('./stripe.js').recipientOf>} r
 */
export function shippingAddress(r) {
  const { firstName, lastName } = splitName(r.name);
  const missing = ['line1', 'city', 'postal_code', 'country'].filter((k) => !r[k]);
  if (!firstName || missing.length) throw new GelatoError('address_incomplete', { retryable: false });
  /** @type {Record<string, string>} */
  const out = {
    firstName,
    lastName: /** @type {string} */ (lastName),
    addressLine1: /** @type {string} */ (r.line1),
    city: /** @type {string} */ (r.city),
    postCode: /** @type {string} */ (r.postal_code),
    country: /** @type {string} */ (r.country),
  };
  if (r.line2) out.addressLine2 = r.line2;
  if (r.state) out.state = r.state;
  if (r.email) out.email = r.email;
  if (r.phone) out.phone = r.phone;
  return out;
}

/**
 * The create-order body.
 * @param {{
 *   orderRef: string,
 *   currency: string|null,
 *   items: {productUid: string, fileUrl: string, qty: number}[],
 *   address: Record<string, string>,
 *   shipmentMethodUid?: string|null,
 * }} p
 */
export function buildOrderPayload(p) {
  /** @type {Record<string, unknown>} */
  const body = {
    orderType: 'draft',
    orderReferenceId: p.orderRef,
    // Gelato wants a reference to the customer in our system. We keep no customer
    // records, and the reference must not identify a person: the order reference is used.
    customerReferenceId: p.orderRef,
    items: p.items.map((it, i) => ({
      itemReferenceId: `${p.orderRef}-${i + 1}`,
      productUid: it.productUid,
      files: [{ type: 'default', url: it.fileUrl }],
      quantity: it.qty,
    })),
    shippingAddress: p.address,
  };
  if (p.currency) body.currency = p.currency;
  if (p.shipmentMethodUid) body.shipmentMethodUid = p.shipmentMethodUid;
  return body;
}

/**
 * Create the draft. Exactly one POST: a retry inside the same invocation could
 * create a second order when the first one succeeded but its response was lost.
 * The caller records `maybeCreated` and looks the order up before trying again.
 * @param {GelatoCtx} ctx
 * @param {Record<string, unknown>} payload
 * @returns {Promise<{id: string, status: string|null}>}
 */
export async function createDraftOrder(ctx, payload) {
  const data = await gelatoRequest(ctx, 'POST', '/v4/orders', payload);
  const id = typeof data?.id === 'string' && data.id ? data.id : null;
  if (!id) throw new GelatoError('gelato_no_id', { retryable: true, maybeCreated: true });
  return { id, status: typeof data.fulfillmentStatus === 'string' ? data.fulfillmentStatus : null };
}

/**
 * Find an order by our reference (after an unknown outcome). The v4 search
 * takes a free-text `search` that matches orderReferenceId among others, so
 * the results are filtered for an exact match.
 * @param {GelatoCtx} ctx
 * @param {string} orderRef
 * @returns {Promise<{id: string, status: string|null}|null>}
 */
export async function findOrderByReference(ctx, orderRef) {
  const data = await gelatoRequestWithRetry(ctx, 'POST', '/v4/orders:search', { search: orderRef, limit: 20, offset: 0 });
  const list = Array.isArray(data?.orders) ? data.orders : Array.isArray(data?.data) ? data.data : [];
  const hit = list.find((o) => o && o.orderReferenceId === orderRef && typeof o.id === 'string');
  return hit ? { id: hit.id, status: typeof hit.fulfillmentStatus === 'string' ? hit.fulfillmentStatus : null } : null;
}

/** @param {GelatoCtx} ctx @param {string} id */
export async function getOrder(ctx, id) {
  return gelatoRequestWithRetry(ctx, 'GET', `/v4/orders/${encodeURIComponent(id)}`);
}

/**
 * Turn a draft into a real (paid, produced) order. Only drafts can be patched,
 * so repeating it cannot create a second order.
 * @param {GelatoCtx} ctx @param {string} id
 */
export async function confirmDraft(ctx, id) {
  const data = await gelatoRequestWithRetry(ctx, 'PATCH', `/v4/orders/${encodeURIComponent(id)}`, { orderType: 'order' });
  return { status: typeof data?.fulfillmentStatus === 'string' ? data.fulfillmentStatus : null };
}

/**
 * Gelato fulfillmentStatus -> our order status (null = record only).
 * Values from the v4 orders:search filter list and Gelato's help article on
 * order statuses, plus the webhook values Odoo's sale_gelato handles
 * (in_transit, delivered, returned). Unknown values are only recorded.
 * @param {unknown} s
 */
export function mapGelatoStatus(s) {
  switch (String(s ?? '').toLowerCase()) {
    case 'draft':
    case 'pending_approval':
      return 'awaiting_owner';
    case 'created':
    case 'uploading':
    case 'passed':
    case 'in_production':
    case 'printed':
    case 'on_hold':
      return 'in_production';
    case 'shipped':
    case 'in_transit':
      return 'shipped';
    case 'delivered':
      return 'delivered';
    case 'canceled':
    case 'cancelled':
      return 'cancelled';
    case 'failed':
    case 'returned':
      return 'failed';
    default:
      return null;
  }
}

/**
 * Tracking entries from a webhook body or an order response:
 * items[].fulfillments[] {trackingCode, trackingUrl, shipmentMethodName}.
 * Only https tracking links are kept; codes are limited to safe characters.
 * @param {any} obj
 * @returns {{code: string, url: string|null, carrier: string|null}[]}
 */
export function extractTracking(obj) {
  const out = [];
  const seen = new Set();
  for (const item of Array.isArray(obj?.items) ? obj.items : []) {
    for (const f of Array.isArray(item?.fulfillments) ? item.fulfillments : []) {
      const code = typeof f?.trackingCode === 'string' && /^[A-Za-z0-9._-]{3,64}$/.test(f.trackingCode) ? f.trackingCode : null;
      if (!code || seen.has(code)) continue;
      seen.add(code);
      let url = null;
      try {
        const u = new URL(String(f.trackingUrl ?? ''));
        if (u.protocol === 'https:' && u.href.length <= 500) url = u.href;
      } catch {
        /* no or bad URL */
      }
      const carrier = typeof f?.shipmentMethodName === 'string' ? f.shipmentMethodName.slice(0, 80) : null;
      out.push({ code, url, carrier });
    }
  }
  return out;
}
