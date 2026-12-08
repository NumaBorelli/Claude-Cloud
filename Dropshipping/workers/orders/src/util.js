// Small helpers shared by the orders Worker modules. Web APIs only.

/** Error with an HTTP status and a public message (never internal details or personal data). */
export class HttpError extends Error {
  /** @param {number} status @param {string} message @param {string} [code] short machine code for logs */
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code ?? null;
  }
}

/** @param {number} status @param {unknown} data */
export function json(status, data) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

/**
 * Read the raw body as text, at most `max` bytes. A declared Content-Length
 * over the cap is refused before anything is read. Webhook signatures are
 * computed over these exact bytes, so the body is never re-serialised.
 * @param {Request} request
 * @param {number} max
 */
export async function readBody(request, max) {
  const declared = request.headers.get('Content-Length');
  if (declared !== null && !(Number(declared) <= max)) throw new HttpError(413, 'Request too large.', 'body_too_large');
  if (!request.body) return '';
  const reader = request.body.getReader();
  /** @type {Uint8Array[]} */
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => {});
      throw new HttpError(413, 'Request too large.', 'body_too_large');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

const encoder = new TextEncoder();

/** @param {string} secret */
export function hmacKey(secret, usages = ['sign', 'verify']) {
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, usages);
}

/** @param {string} hex @returns {Uint8Array|null} */
export function hexToBytes(hex) {
  if (typeof hex !== 'string' || hex.length % 2 !== 0 || !/^[0-9a-f]*$/i.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/** @param {ArrayBuffer|Uint8Array} buf */
export function base64url(buf) {
  let s = '';
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** @param {string} s @returns {Uint8Array|null} */
export function fromBase64url(s) {
  if (typeof s !== 'string' || !/^[A-Za-z0-9_-]*$/.test(s)) return null;
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

/**
 * Constant-time string comparison for shared secrets: both values are hashed
 * first, so neither the content nor the length leaks through timing.
 * @param {string} a @param {string} b
 */
export async function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const [ha, hb] = await Promise.all([crypto.subtle.digest('SHA-256', encoder.encode(a)), crypto.subtle.digest('SHA-256', encoder.encode(b))]);
  const x = new Uint8Array(ha);
  const y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/** obj[key] when it is an own property of a plain object, else null. */
export function own(obj, key) {
  return obj && typeof obj === 'object' && Object.hasOwn(obj, key) ? obj[key] : null;
}

/** Current time in unix seconds. */
export const nowSec = (/** @type {number} */ ms = Date.now()) => Math.floor(ms / 1000);
