// Print files for the supplier: stored in Workers KV, served by this Worker
// only behind an expiring, order-bound HMAC signature.
//
// Why KV: R2 needs an R2 subscription added through a checkout flow (a card),
// Pages/Workers static assets are public and capped at 25 MiB per file, and
// D1 rows are far too small. KV is on the Workers Free plan without a card
// (1 GB storage, 1,000 writes/day), but one value is at most 25 MiB, so files
// are split into chunks (scripts/upload-print-files.mjs):
//
//   file:<name>:meta  {"v":1,"size":<bytes>,"chunks":<n>,"sha256":"<hex>","type":"image/png"}
//   file:<name>:<i>   raw bytes of chunk i (i = 0 … n-1), each <= CHUNK_BYTES
//
// A URL is valid for one order and one file until its expiry, and only while
// the order is open (FILE_ALLOWED). Revoking: refund/cancel the order.

import { FILE_ALLOWED } from './states.js';
import { base64url, fromBase64url, hmacKey } from './util.js';

export const CHUNK_BYTES = 20 * 1024 * 1024; // below KV's 25 MiB value limit
export const FILE_NAME = /^[a-z0-9][a-z0-9_-]{0,120}\.(png|pdf|jpg|jpeg|tif|tiff)$/;
const ORDER_REF = /^[a-z0-9][a-z0-9-]{2,63}$/;
const TYPES = { png: 'image/png', pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', tif: 'image/tiff', tiff: 'image/tiff' };

const encoder = new TextEncoder();
/** @param {string} orderRef @param {string} file @param {number} exp */
const message = (orderRef, file, exp) => encoder.encode(`print-file:v1:${orderRef}:${file}:${exp}`);

/** @param {unknown} secret */
export function validFileSecret(secret) {
  return typeof secret === 'string' && secret.length >= 32;
}

/**
 * @param {{base: string, secret: string, orderRef: string, file: string, exp: number}} p  exp in unix seconds
 */
export async function signFileUrl({ base, secret, orderRef, file, exp }) {
  if (!validFileSecret(secret)) throw new Error('file_secret_missing');
  if (!ORDER_REF.test(orderRef) || !FILE_NAME.test(file)) throw new Error('bad_file_ref');
  const key = await hmacKey(secret, ['sign']);
  const sig = base64url(await crypto.subtle.sign('HMAC', key, message(orderRef, file, exp)));
  return `${base.replace(/\/+$/, '')}/f/${orderRef}/${file}?e=${exp}&s=${sig}`;
}

/**
 * Check a signed file URL. Returns {orderRef, file} or a short reason code.
 * @param {URL} url @param {string} secret @param {number} now unix seconds
 * @returns {Promise<{ok: true, orderRef: string, file: string} | {ok: false, reason: string}>}
 */
export async function verifyFileUrl(url, secret, now) {
  const m = /^\/f\/([^/]+)\/([^/]+)$/.exec(url.pathname);
  if (!m || !ORDER_REF.test(m[1]) || !FILE_NAME.test(m[2])) return { ok: false, reason: 'bad_path' };
  const exp = url.searchParams.get('e');
  const sig = fromBase64url(url.searchParams.get('s') ?? '');
  if (!exp || !/^\d{9,11}$/.test(exp) || !sig || sig.length !== 32) return { ok: false, reason: 'bad_params' };
  if (!validFileSecret(secret)) return { ok: false, reason: 'not_configured' };
  const key = await hmacKey(secret, ['verify']);
  // constant-time comparison inside crypto.subtle.verify
  if (!(await crypto.subtle.verify('HMAC', key, sig, message(m[1], m[2], Number(exp))))) return { ok: false, reason: 'bad_signature' };
  if (Number(exp) < now) return { ok: false, reason: 'expired' };
  return { ok: true, orderRef: m[1], file: m[2] };
}

/**
 * May this order still download this file?
 * @param {any} order  orders row or null
 * @param {string} file
 */
export function orderAllowsFile(order, file) {
  if (!order || !FILE_ALLOWED.includes(order.status)) return false;
  let lines;
  try {
    lines = JSON.parse(order.lines);
  } catch {
    return false;
  }
  return Array.isArray(lines) && lines.some((l) => l && l.print_file === file);
}

/**
 * Stream a chunked file from KV. Returns null when it is not stored.
 *
 * The chunks are piped stream to stream (KV `type: 'stream'`), so a file is
 * never buffered whole in memory and the code never touches its bytes. (Whether
 * a 35 MB download stays within the Free plan's 10 ms CPU per request is not
 * documented; the first test order shows it, see README.) In Workers the output
 * is a FixedLengthStream, which sends Content-Length and errors if the stored
 * chunks do not add up to the recorded size
 * (https://developers.cloudflare.com/workers/runtime-apis/streams/transformstream/).
 * @param {any} kv  KVNamespace
 * @param {string} file
 * @param {{head?: boolean, waitUntil?: (p: Promise<unknown>) => void}} [opts]
 */
export async function fileResponse(kv, file, opts = {}) {
  const meta = await kv.get(`file:${file}:meta`, { type: 'json' });
  const n = Number(meta?.chunks);
  const size = Number(meta?.size);
  if (!meta || !Number.isInteger(n) || n < 1 || n > 64 || !Number.isInteger(size) || size < 1) return null;
  const ext = /** @type {keyof typeof TYPES} */ (file.split('.').pop());
  const headers = {
    'Content-Type': TYPES[ext] ?? 'application/octet-stream',
    'Content-Length': String(size),
    'Content-Disposition': `attachment; filename="${file}"`,
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Content-Type-Options': 'nosniff',
    ...(typeof meta.sha256 === 'string' && /^[0-9a-f]{64}$/.test(meta.sha256) ? { 'X-Checksum-Sha256': meta.sha256 } : {}),
  };
  if (opts.head) return new Response(null, { status: 200, headers });
  // Check that chunk 0 exists before committing to a 200.
  const first = await kv.get(`file:${file}:0`, { type: 'stream' });
  if (!first) return null;
  // FixedLengthStream is a Workers runtime global; the tests (Node) use a TransformStream.
  const FLS = /** @type {any} */ (globalThis).FixedLengthStream;
  const { readable, writable } = typeof FLS === 'function' ? new FLS(size) : new TransformStream();
  const pump = (async () => {
    for (let i = 0; i < n; i++) {
      const part = i === 0 ? first : await kv.get(`file:${file}:${i}`, { type: 'stream' });
      if (!part) throw new Error('chunk_missing');
      await part.pipeTo(writable, { preventClose: true });
    }
    await writable.close();
  })().catch((err) => writable.abort(err).catch(() => {}));
  opts.waitUntil?.(pump);
  return new Response(readable, { status: 200, headers });
}
