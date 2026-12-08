// Orders Worker: receives paid Stripe Checkout orders, creates Gelato draft
// orders, serves print files to Gelato behind signed URLs, and keeps the order
// status in sync. See README.md for setup, routes and the data it keeps.
//
// Routes
//   POST     /stripe/webhook/live   Stripe live-mode events  (STRIPE_WEBHOOK_SECRET)
//   POST     /stripe/webhook/test   Stripe test-mode events  (STRIPE_TEST_WEBHOOK_SECRET)
//   POST     /gelato/webhook/live   Gelato events, main account     (GELATO_WEBHOOK_SECRET)
//   POST     /gelato/webhook/test   Gelato events, sandbox account  (GELATO_TEST_WEBHOOK_SECRET)
//   GET|HEAD /f/<order>/<file>?e=&s=  print file for Gelato (signed, expiring, order-bound)
//   cron     status sync with Gelato, retention

import { fileResponse, orderAllowsFile, verifyFileUrl } from './files.js';
import { log } from './log.js';
import { configProblem, handleGelatoEvent, handleStripeEvent, modeConfig, syncOrders } from './orders.js';
import { createStore } from './store.js';
import { SignatureError, verifyStripeSignature } from './stripe.js';
import { HttpError, json, nowSec, readBody, timingSafeEqualStr } from './util.js';

const MAX_STRIPE_BODY = 256 * 1024;
const MAX_GELATO_BODY = 64 * 1024;
const DEFAULT_GELATO_HEADER = 'x-webhook-token';

/**
 * @param {Request} request
 * @param {Record<string, any>} env
 * @param {{fetch?: typeof fetch, now?: number, sleep?: (ms: number) => Promise<void>, waitUntil?: (p: Promise<unknown>) => void}} [deps]
 */
export async function handleRequest(request, env, deps = {}) {
  const url = new URL(request.url);
  const now = deps.now ?? nowSec();
  try {
    const stripe = /^\/stripe\/webhook\/(live|test)$/.exec(url.pathname);
    if (stripe) return await stripeWebhook(request, env, /** @type {'live'|'test'} */ (stripe[1]), url, now, deps);
    const gelato = /^\/gelato\/webhook\/(live|test)$/.exec(url.pathname);
    if (gelato) return await gelatoWebhook(request, env, /** @type {'live'|'test'} */ (gelato[1]), now, deps);
    if (url.pathname.startsWith('/f/')) return await printFile(request, env, url, now, deps);
    return json(404, { error: 'Not found.' });
  } catch (err) {
    if (err instanceof HttpError) return json(err.status, { error: err.message });
    log('unhandled_error', { code: 'internal_error' });
    return json(500, { error: 'Internal error.' });
  }
}

/** @param {Record<string, any>} env */
function requireDb(env) {
  if (!env.DB) throw new HttpError(500, 'Order store is not configured.', 'db_missing');
  return createStore(env.DB);
}

/**
 * @param {Request} request @param {Record<string, any>} env @param {'live'|'test'} mode @param {URL} url @param {number} now
 * @param {{fetch?: typeof fetch, sleep?: (ms: number) => Promise<void>}} deps
 */
async function stripeWebhook(request, env, mode, url, now, deps) {
  if (request.method !== 'POST') return json(405, { error: 'Method not allowed.' });
  const problem = configProblem(env);
  if (problem) {
    log('config_error', { code: problem });
    return json(500, { error: 'Configuration error.' });
  }
  const raw = await readBody(request, MAX_STRIPE_BODY);
  try {
    await verifyStripeSignature(raw, request.headers.get('Stripe-Signature'), modeConfig(env, mode).stripeSecret, { now });
  } catch (err) {
    const code = err instanceof SignatureError ? err.code : 'signature_error';
    log('stripe_signature_rejected', { mode, code });
    // missing secret = our configuration: 500 so that Stripe retries once it is set
    return code === 'missing_secret' ? json(500, { error: 'Webhook secret is not configured.' }) : json(400, { error: 'Invalid signature.' });
  }
  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    // never log the parse error: its message quotes the input
    return json(400, { error: 'Invalid JSON.' });
  }
  const store = requireDb(env);
  const baseUrl = typeof env.PUBLIC_BASE_URL === 'string' && /^https:\/\/[^/]+$/.test(env.PUBLIC_BASE_URL) ? env.PUBLIC_BASE_URL : url.origin;
  const out = await handleStripeEvent(event, { env, store, mode, now, baseUrl, fetch: deps.fetch, sleep: deps.sleep });
  return json(out.status, out.body);
}

/**
 * Gelato signs nothing; its webhook settings let the owner add an
 * authorization header (or query parameter). We use a header with a long random
 * value and compare it in constant time.
 * @param {Request} request @param {Record<string, any>} env @param {'live'|'test'} mode @param {number} now
 * @param {{fetch?: typeof fetch, sleep?: (ms: number) => Promise<void>}} deps
 */
async function gelatoWebhook(request, env, mode, now, deps) {
  if (request.method !== 'POST') return json(405, { error: 'Method not allowed.' });
  const secret = modeConfig(env, mode).gelatoWebhookSecret;
  if (typeof secret !== 'string' || secret.length < 32 || configProblem(env)) {
    log('config_error', { code: 'gelato_webhook_secret', mode });
    return json(500, { error: 'Webhook secret is not configured.' });
  }
  const headerName = typeof env.GELATO_WEBHOOK_HEADER === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(env.GELATO_WEBHOOK_HEADER) ? env.GELATO_WEBHOOK_HEADER : DEFAULT_GELATO_HEADER;
  if (!(await timingSafeEqualStr(request.headers.get(headerName) ?? '', secret))) {
    log('gelato_auth_rejected', { mode });
    return json(401, { error: 'Unauthorized.' });
  }
  const raw = await readBody(request, MAX_GELATO_BODY);
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: 'Invalid JSON.' });
  }
  const store = requireDb(env);
  const out = await handleGelatoEvent(body, { env, store, mode, now, baseUrl: '', fetch: deps.fetch, sleep: deps.sleep });
  return json(out.status, out.body);
}

/**
 * @param {Request} request @param {Record<string, any>} env @param {URL} url @param {number} now
 * @param {{waitUntil?: (p: Promise<unknown>) => void}} deps
 */
async function printFile(request, env, url, now, deps) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return json(405, { error: 'Method not allowed.' });
  const notFound = () => new Response('Not found.', { status: 404, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
  const check = await verifyFileUrl(url, env.FILE_URL_SECRET, now);
  if (!check.ok) {
    log('file_denied', { code: check.reason });
    return check.reason === 'expired' ? new Response('Link expired.', { status: 410, headers: { 'Cache-Control': 'no-store' } }) : notFound();
  }
  const store = requireDb(env);
  const order = await store.getOrder(check.orderRef);
  if (!orderAllowsFile(order, check.file)) {
    log('file_denied', { order_ref: check.orderRef, code: 'order_closed_or_file_not_in_order' });
    return notFound();
  }
  if (!env.PRINT_FILES) return json(500, { error: 'File store is not configured.' });
  const head = request.method === 'HEAD';
  const res = await fileResponse(env.PRINT_FILES, check.file, { head, waitUntil: deps.waitUntil });
  if (!res) {
    log('file_missing', { order_ref: check.orderRef, file: check.file });
    return notFound();
  }
  if (!head) {
    await store.countFileFetch(check.orderRef, now);
    log('file_served', { order_ref: check.orderRef, file: check.file });
  }
  return res;
}

export default {
  /** @param {Request} request @param {Record<string, any>} env @param {{waitUntil: (p: Promise<unknown>) => void}} ctx */
  fetch(request, env, ctx) {
    return handleRequest(request, env, { waitUntil: (p) => ctx.waitUntil(p) });
  },
  /** @param {unknown} controller @param {Record<string, any>} env @param {{waitUntil: (p: Promise<unknown>) => void}} ctx */
  async scheduled(controller, env, ctx) {
    if (!env.DB) return;
    ctx.waitUntil(syncOrders({ env, store: createStore(env.DB), now: nowSec() }).catch(() => log('sync_failed', { code: 'internal_error' })));
  },
};
