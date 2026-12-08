// Test helpers for the orders Worker: a D1 stand-in on node:sqlite that runs
// the real migration, a KV stand-in, a Stripe-Signature signer, a Gelato API
// mock and synthetic fixtures.
//
// FIXTURES ARE SYNTHETIC. No account exists, so nothing was recorded from
// Stripe or Gelato. The objects are built from the documented shapes:
// - Checkout Session: https://docs.stripe.com/api/checkout/sessions/object
//   (collected_information.shipping_details since 2025-03-31.basil;
//   customer_details; metadata; client_reference_id; payment_status)
// - Event: https://docs.stripe.com/api/events/object
// - Charge (refunded, amount_refunded, payment_intent): https://docs.stripe.com/api/charges/object
// - Gelato order_status_updated webhook: id, event, orderId, orderReferenceId,
//   fulfillmentStatus, items[].fulfillments[] {trackingCode, trackingUrl, shipmentMethodName}
// The person and address are invented.

import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const MIGRATION = readFileSync(join(HERE, '../migrations/0001_orders.sql'), 'utf8');

/** @type {any} */
let sqlite = null;
try {
  sqlite = await import('node:sqlite');
} catch {
  sqlite = null;
}
/** Set when node:sqlite is missing: tests that need the order store are skipped. */
export const NO_SQLITE = sqlite ? false : 'node:sqlite is not available in this Node version';

/**
 * A D1Database stand-in: prepare().bind().first()/run()/all() on an in-memory
 * SQLite database with the real migration applied. Like D1, binding
 * `undefined` is an error.
 */
export function createD1() {
  const db = new sqlite.DatabaseSync(':memory:');
  db.exec(MIGRATION);
  const plain = (row) => (row ? { ...row } : null);
  const statement = (sql, args) => ({
    bind: (...a) => {
      for (const v of a) if (v === undefined || typeof v === 'boolean' || (typeof v === 'object' && v !== null)) throw new TypeError(`D1_TYPE_ERROR: cannot bind ${typeof v}`);
      return statement(sql, a);
    },
    async first() {
      return plain(db.prepare(sql).get(...args));
    },
    async run() {
      const r = db.prepare(sql).run(...args);
      return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) }, results: [] };
    },
    async all() {
      return { success: true, meta: {}, results: db.prepare(sql).all(...args).map(plain) };
    },
  });
  return { prepare: (sql) => statement(sql, []), sqlite: db };
}

/** Every row of every table, as one string (for "no personal data stored" checks). */
export function dumpD1(d1) {
  const tables = d1.sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all();
  return JSON.stringify(tables.map((t) => d1.sqlite.prepare(`SELECT * FROM "${t.name}"`).all()));
}

/** A KVNamespace stand-in (get with text/json/arrayBuffer/stream). */
export function createKv(entries = {}) {
  const map = new Map(Object.entries(entries));
  const enc = new TextEncoder();
  return {
    map,
    reads: [],
    async get(key, opts) {
      this.reads.push(key);
      const type = typeof opts === 'string' ? opts : (opts?.type ?? 'text');
      if (!map.has(key)) return null;
      const v = map.get(key);
      const bytes = typeof v === 'string' ? enc.encode(v) : v;
      if (type === 'text') return new TextDecoder().decode(bytes);
      if (type === 'json') return JSON.parse(new TextDecoder().decode(bytes));
      if (type === 'arrayBuffer') return bytes.slice().buffer;
      if (type === 'stream') return new Blob([bytes]).stream();
      throw new Error(`bad type ${type}`);
    },
  };
}

/** Put a file into the fake KV the way scripts/upload-print-files.mjs does. */
export function putChunkedFile(kv, name, bytes, chunkBytes) {
  const chunks = Math.max(1, Math.ceil(bytes.length / chunkBytes));
  for (let i = 0; i < chunks; i++) kv.map.set(`file:${name}:${i}`, bytes.subarray(i * chunkBytes, (i + 1) * chunkBytes));
  kv.map.set(`file:${name}:meta`, JSON.stringify({ v: 1, size: bytes.length, chunks, sha256: '0'.repeat(64), type: 'image/png' }));
}

/** Stripe-Signature header value for a body (scheme from https://docs.stripe.com/webhooks). */
export function stripeSignature(body, secret, t, extra = '') {
  const v1 = createHmac('sha256', secret).update(`${t}.${body}`).digest('hex');
  return `t=${t},v1=${v1}${extra}`;
}

export const NOW = 1_796_000_000; // fixed clock: 2026-11-30T00:53:20Z
export const SECRETS = {
  STRIPE_WEBHOOK_SECRET: 'whsec_live_' + 'a'.repeat(32),
  STRIPE_TEST_WEBHOOK_SECRET: 'whsec_test_' + 'b'.repeat(32),
  GELATO_API_KEY: 'gelato-live-key-' + 'c'.repeat(20),
  GELATO_TEST_API_KEY: 'gelato-test-key-' + 'd'.repeat(20),
  GELATO_WEBHOOK_SECRET: 'gw-live-' + 'e'.repeat(40),
  GELATO_TEST_WEBHOOK_SECRET: 'gw-test-' + 'f'.repeat(40),
  FILE_URL_SECRET: 'file-url-secret-' + 'g'.repeat(40),
};

/** Invented customer: the tests check that none of these strings leaks into logs, D1 or responses. */
export const PERSON = {
  name: 'Erika Beispielfrau',
  line1: 'Testgässli 42',
  line2: 'c/o Zweitname',
  city: 'Nirgendwil',
  postal_code: '9999',
  country: 'CH',
  email: 'erika.beispiel@example.com',
  phone: '+41790000000',
};
export const PII = [PERSON.name, 'Beispielfrau', PERSON.line1, 'Testgässli', PERSON.line2, PERSON.city, PERSON.email, PERSON.phone];

/**
 * A Checkout Session as delivered in checkout.session.* events.
 * @param {Record<string, any>} [over]
 */
export function session(over = {}) {
  return {
    id: 'cs_test_a1B2c3',
    object: 'checkout.session',
    mode: 'payment',
    status: 'complete',
    payment_status: 'paid',
    livemode: false,
    client_reference_id: 'niton-1a2b3c4d',
    currency: 'chf',
    amount_subtotal: 5490,
    amount_total: 5490,
    total_details: { amount_discount: 0, amount_shipping: 0, amount_tax: 0 },
    payment_intent: 'pi_test_123',
    metadata: { store: 'niton', terms_version: 'abcd1234', lines_parts: '1', lines_0: 'hoehenlinien-eiger-moench-jungfrau/50x70-papier*1' },
    customer_details: { name: PERSON.name, email: PERSON.email, phone: PERSON.phone, address: { country: 'CH' } },
    collected_information: {
      shipping_details: {
        name: PERSON.name,
        address: { line1: PERSON.line1, line2: PERSON.line2, city: PERSON.city, postal_code: PERSON.postal_code, state: null, country: PERSON.country },
      },
    },
    ...over,
  };
}

/** @param {string} type @param {any} object @param {Record<string, any>} [over] */
export function event(type, object, over = {}) {
  return { id: `evt_${type.replace(/\W/g, '_')}_1`, object: 'event', type, livemode: object?.livemode === true, created: NOW, api_version: '2026-11-17.clover', data: { object }, ...over };
}

/** Signed webhook request for the orders Worker. */
export function stripeRequest(evt, { mode = evt.livemode ? 'live' : 'test', secret, t = NOW, header } = {}) {
  const body = JSON.stringify(evt);
  const key = secret ?? (mode === 'live' ? SECRETS.STRIPE_WEBHOOK_SECRET : SECRETS.STRIPE_TEST_WEBHOOK_SECRET);
  return new Request(`https://orders.example.workers.dev/stripe/webhook/${mode}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Stripe-Signature': header ?? stripeSignature(body, key, t) },
    body,
  });
}

/** Gelato webhook request. */
export function gelatoRequest(body, { mode = 'test', token } = {}) {
  return new Request(`https://orders.example.workers.dev/gelato/webhook/${mode}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-webhook-token': token ?? (mode === 'live' ? SECRETS.GELATO_WEBHOOK_SECRET : SECRETS.GELATO_TEST_WEBHOOK_SECRET) },
    body: JSON.stringify(body),
  });
}

/**
 * Gelato API mock. `routes` maps "METHOD /path" (exact match only) to a
 * function returning a Response (or rejecting, for network errors).
 * Unmatched calls fail the test loudly with 599.
 */
export function gelatoMock(routes = {}) {
  const calls = [];
  const fn = async (url, init = {}) => {
    const u = new URL(String(url));
    const key = `${init.method ?? 'GET'} ${u.pathname}`;
    calls.push({ key, url: String(url), headers: init.headers, body: init.body ? JSON.parse(init.body) : undefined });
    const handler = Object.hasOwn(routes, key) ? routes[key] : null;
    if (!handler) return new Response('unexpected', { status: 599 });
    return handler(calls[calls.length - 1], calls);
  };
  return { fetch: fn, calls };
}

/** Capture console output while running fn. */
export async function captureLogs(fn) {
  const lines = [];
  const orig = { log: console.log, error: console.error, warn: console.warn, info: console.info };
  for (const k of Object.keys(orig)) console[k] = (...a) => lines.push(a.map(String).join(' '));
  try {
    const result = await fn();
    return { result, lines };
  } finally {
    Object.assign(console, orig);
  }
}

/** Base env for the Worker (test mode keys + secrets + bindings). */
export function baseEnv(over = {}) {
  return { ...SECRETS, GELATO_AUTO_CONFIRM: '0', FILE_URL_TTL_DAYS: '30', GELATO_WEBHOOK_HEADER: 'x-webhook-token', PUBLIC_BASE_URL: '', ...over };
}

/**
 * The Worker logs one JSON line per step; keep test output readable. Set
 * ORDERS_TEST_LOGS=1 to see them. captureLogs() still records everything.
 */
export function silenceLogs() {
  if (!process.env.ORDERS_TEST_LOGS) console.log = () => {};
}
