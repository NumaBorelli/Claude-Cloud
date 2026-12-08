// PII-safe logging. Worker logs (wrangler tail, the Cloudflare dashboard) must
// never show a customer's name, address, email or phone, and must not echo
// supplier error messages, which can quote the address.
//
// log() accepts only allowlisted keys, and only short machine-like values
// (ids, codes, numbers). Anything else is replaced by "[redacted]". There is
// deliberately no way to log a free-text message from outside this file.

const KEYS = new Set([
  'order_ref',
  'store',
  'mode',
  'event_id',
  'type',
  'status',
  'from',
  'to',
  'code',
  'http',
  'attempt',
  'count',
  'gelato_status',
  'source',
  'file',
]);

// ids and codes: letters, digits, _ . : - and nothing that looks like an email (@), a space or a path
const SAFE = /^[A-Za-z0-9_.:,-]{0,100}$/;

/** @param {unknown} v */
function clean(v) {
  if (typeof v === 'number' || typeof v === 'boolean' || v === null) return v;
  if (typeof v === 'string' && SAFE.test(v)) return v;
  return '[redacted]';
}

/**
 * @param {string} event  a fixed event name from the code, e.g. 'draft_created'
 * @param {Record<string, unknown>} [fields]
 */
export function log(event, fields = {}) {
  const out = { event: clean(event) };
  for (const [k, v] of Object.entries(fields)) if (KEYS.has(k)) out[k] = clean(v);
  console.log(JSON.stringify(out));
}
