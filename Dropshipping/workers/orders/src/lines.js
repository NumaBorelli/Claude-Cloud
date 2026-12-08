// Order lines in Stripe Checkout Session metadata.
//
// The checkout Worker (workers/checkout, encodeOrderLines) writes the priced
// lines into the session's metadata when it creates the session with its
// secret key. The browser cannot change them. Stripe returns the metadata in
// the signed checkout.session.* events (https://docs.stripe.com/metadata), so
// the orders Worker needs no Stripe API key to learn what was bought.
//
// Format: `lines_parts` = number of parts; `lines_0` … `lines_<n-1>` hold
// comma-separated tokens `<item id>[/<variant id>]*<qty>`. Ids are kebab-case
// ([a-z0-9-]), so "/", "*" and "," never occur inside them. Each part stays
// within Stripe's 500-character metadata value limit.

const TOKEN = /^([a-z0-9][a-z0-9-]{0,79})(?:\/([a-z0-9][a-z0-9-]{0,39}))?\*([1-9][0-9]{0,2})$/;
export const MAX_PARTS = 10;

/**
 * @param {Record<string, unknown>|null|undefined} metadata  session.metadata
 * @returns {{id: string, variant: string|null, qty: number}[]|null}  null when missing or malformed
 */
export function decodeOrderLines(metadata) {
  if (!metadata || typeof metadata !== 'object') return null;
  const parts = Number(metadata.lines_parts);
  if (!Number.isInteger(parts) || parts < 1 || parts > MAX_PARTS) return null;
  const tokens = [];
  for (let i = 0; i < parts; i++) {
    const v = metadata[`lines_${i}`];
    if (typeof v !== 'string' || v === '' || v.length > 500) return null;
    tokens.push(...v.split(','));
  }
  const lines = [];
  for (const t of tokens) {
    const m = TOKEN.exec(t);
    if (!m) return null;
    lines.push({ id: m[1], variant: m[2] ?? null, qty: Number(m[3]) });
  }
  return lines.length ? lines : null;
}
