// Stripe webhook verification and Checkout Session parsing (Web Crypto only).
//
// Signature scheme (https://docs.stripe.com/webhooks, "Webhook-Signaturen
// manuell verifizieren", checked 2026-12-08):
//   Stripe-Signature: t=<unix>,v1=<hex>[,v1=<hex>][,v0=...][,secret=...,destination=...,payload=...]
//   signed_payload = `${t}.${raw body}`; expected = HMAC-SHA256(endpoint secret, signed_payload)
//   - accept if ANY v1 matches (several during a secret roll, up to 7 days);
//   - ignore every scheme other than v1 (v0 only exists for sandbox events; downgrade attacks);
//   - ignore unknown entries, do not depend on their order;
//   - compare in constant time, then reject a timestamp outside the tolerance
//     (Stripe's libraries default to 5 minutes; 0 would disable the check).

import { hexToBytes, hmacKey } from './util.js';

export const DEFAULT_TOLERANCE_SECONDS = 300;

export class SignatureError extends Error {
  /** @param {string} code */
  constructor(code) {
    super(code);
    this.code = code;
  }
}

/**
 * @param {string|null} header
 * @returns {{t: number|null, v1: string[]}}
 */
export function parseSignatureHeader(header) {
  const out = { t: /** @type {number|null} */ (null), v1: /** @type {string[]} */ ([]) };
  if (typeof header !== 'string') return out;
  for (const item of header.split(',')) {
    const i = item.indexOf('=');
    if (i <= 0) continue;
    const k = item.slice(0, i).trim();
    const v = item.slice(i + 1).trim();
    if (k === 't' && /^\d{1,12}$/.test(v)) out.t = Number(v);
    else if (k === 'v1') out.v1.push(v);
  }
  return out;
}

/**
 * Verify a Stripe webhook. Throws SignatureError (code: missing_secret,
 * missing_header, no_v1, bad_signature, timestamp_outside_tolerance).
 * @param {string} rawBody  the exact request body
 * @param {string|null} header  Stripe-Signature
 * @param {string|undefined} secret  the endpoint's whsec_... signing secret
 * @param {{now?: number, tolerance?: number}} [opts]  now in unix seconds
 */
export async function verifyStripeSignature(rawBody, header, secret, opts = {}) {
  const tolerance = opts.tolerance ?? DEFAULT_TOLERANCE_SECONDS;
  if (!(tolerance > 0)) throw new SignatureError('bad_tolerance');
  if (typeof secret !== 'string' || !secret.startsWith('whsec_')) throw new SignatureError('missing_secret');
  if (!header) throw new SignatureError('missing_header');
  const { t, v1 } = parseSignatureHeader(header);
  if (t === null || v1.length === 0) throw new SignatureError('no_v1');
  const key = await hmacKey(secret, ['verify']);
  const data = new TextEncoder().encode(`${t}.${rawBody}`);
  let ok = false;
  for (const sig of v1) {
    const bytes = hexToBytes(sig);
    if (!bytes || bytes.length !== 32) continue;
    // crypto.subtle.verify compares the MAC in constant time.
    if (await crypto.subtle.verify('HMAC', key, bytes, data)) ok = true;
  }
  if (!ok) throw new SignatureError('bad_signature');
  const now = opts.now ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - t) > tolerance) throw new SignatureError('timestamp_outside_tolerance');
}

const REF = /^[a-z0-9][a-z0-9-]{2,63}$/;

/**
 * The order reference: the checkout Worker's client_reference_id
 * ("<store>-<8 hex>"), else one derived from the session id. It is also
 * Gelato's orderReferenceId, so it must be stable across webhook retries.
 * @param {any} session
 */
export async function orderRefFor(session) {
  const ref = session?.client_reference_id;
  if (typeof ref === 'string' && REF.test(ref)) return ref;
  const store = typeof session?.metadata?.store === 'string' && /^[a-z0-9-]{1,40}$/.test(session.metadata.store) ? session.metadata.store : 'order';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(session?.id ?? '')));
  const hex = [...new Uint8Array(digest)].slice(0, 5).map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${store}-s${hex}`;
}

/** @param {unknown} v */
const str = (v) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
/** @param {unknown} v */
const int = (v) => (Number.isInteger(v) ? /** @type {number} */ (v) : null);

/**
 * Shipping recipient from a completed session. Stripe moved shipping_details
 * into collected_information in API version 2025-03-31.basil
 * (https://docs.stripe.com/changelog/basil/2025-03-31/checkout-session-remove-shipping-details);
 * the event's shape follows the webhook endpoint's API version, so both are read.
 * The result is passed to Gelato and NEVER stored or logged.
 * @param {any} session
 */
export function recipientOf(session) {
  const ship = session?.collected_information?.shipping_details ?? session?.shipping_details ?? null;
  const a = ship?.address ?? null;
  return {
    name: str(ship?.name) ?? str(session?.customer_details?.name),
    line1: str(a?.line1),
    line2: str(a?.line2),
    city: str(a?.city),
    postal_code: str(a?.postal_code),
    state: str(a?.state),
    country: str(a?.country)?.toUpperCase() ?? null,
    email: str(session?.customer_details?.email),
    phone: str(session?.customer_details?.phone),
  };
}

/**
 * Non-personal order facts from a Checkout Session (what may be stored).
 * @param {any} session
 */
export function sessionFacts(session) {
  return {
    sessionId: str(session?.id),
    store: str(session?.metadata?.store),
    livemode: session?.livemode === true,
    paymentStatus: str(session?.payment_status),
    status: str(session?.status),
    mode: str(session?.mode),
    paymentIntent: typeof session?.payment_intent === 'string' ? session.payment_intent : str(session?.payment_intent?.id),
    currency: str(session?.currency)?.toUpperCase() ?? null,
    amountSubtotal: int(session?.amount_subtotal),
    amountShipping: int(session?.total_details?.amount_shipping),
    amountTotal: int(session?.amount_total),
  };
}
