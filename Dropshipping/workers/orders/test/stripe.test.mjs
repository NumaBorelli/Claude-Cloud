// Stripe webhook signature, session parsing and order-line metadata.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { encodeOrderLines } from '../../checkout/src/index.js';
import { decodeOrderLines } from '../src/lines.js';
import { orderRefFor, parseSignatureHeader, recipientOf, sessionFacts, verifyStripeSignature } from '../src/stripe.js';
import { NOW, PERSON, SECRETS, session, stripeSignature } from './helpers.mjs';

const secret = SECRETS.STRIPE_TEST_WEBHOOK_SECRET;
const body = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed' });
const code = async (p) => {
  try {
    await p;
    return 'ok';
  } catch (err) {
    return err.code;
  }
};

test('a valid signature passes; a tampered body or wrong secret fails', async () => {
  assert.equal(await code(verifyStripeSignature(body, stripeSignature(body, secret, NOW), secret, { now: NOW })), 'ok');
  assert.equal(await code(verifyStripeSignature(body.replace('evt_1', 'evt_2'), stripeSignature(body, secret, NOW), secret, { now: NOW })), 'bad_signature');
  assert.equal(await code(verifyStripeSignature(body + ' ', stripeSignature(body, secret, NOW), secret, { now: NOW })), 'bad_signature', 'raw bytes, not re-serialised JSON');
  assert.equal(await code(verifyStripeSignature(body, stripeSignature(body, SECRETS.STRIPE_WEBHOOK_SECRET, NOW), secret, { now: NOW })), 'bad_signature', 'live secret does not verify test events');
  // the timestamp is part of the signed payload
  const sig = stripeSignature(body, secret, NOW).replace(`t=${NOW}`, `t=${NOW + 1}`);
  assert.equal(await code(verifyStripeSignature(body, sig, secret, { now: NOW })), 'bad_signature');
});

test('timestamps outside the 5-minute tolerance are rejected, also with a valid signature', async () => {
  assert.equal(await code(verifyStripeSignature(body, stripeSignature(body, secret, NOW - 300), secret, { now: NOW })), 'ok');
  assert.equal(await code(verifyStripeSignature(body, stripeSignature(body, secret, NOW - 301), secret, { now: NOW })), 'timestamp_outside_tolerance');
  assert.equal(await code(verifyStripeSignature(body, stripeSignature(body, secret, NOW + 3600), secret, { now: NOW })), 'timestamp_outside_tolerance');
  assert.equal(await code(verifyStripeSignature(body, stripeSignature(body, secret, NOW), secret, { now: NOW, tolerance: 0 })), 'bad_tolerance', 'tolerance 0 would disable the check');
});

test('any matching v1 is accepted (secret roll); v0 and unknown entries are ignored', async () => {
  const good = createHmac('sha256', secret).update(`${NOW}.${body}`).digest('hex');
  const other = createHmac('sha256', 'whsec_old').update(`${NOW}.${body}`).digest('hex');
  assert.equal(await code(verifyStripeSignature(body, `t=${NOW},v1=${other},v1=${good}`, secret, { now: NOW })), 'ok');
  assert.equal(await code(verifyStripeSignature(body, `v1=${good},foo=bar,t=${NOW},secret=xyz,destination=we_1`, secret, { now: NOW })), 'ok', 'order and unknown keys do not matter');
  assert.equal(await code(verifyStripeSignature(body, `t=${NOW},v0=${good}`, secret, { now: NOW })), 'no_v1', 'v0 alone is never trusted');
  assert.equal(await code(verifyStripeSignature(body, `t=${NOW},v1=zz${good.slice(2)}`, secret, { now: NOW })), 'bad_signature');
  assert.equal(await code(verifyStripeSignature(body, `t=${NOW},v1=${good.slice(0, 40)}`, secret, { now: NOW })), 'bad_signature');
  assert.equal(await code(verifyStripeSignature(body, null, secret, { now: NOW })), 'missing_header');
  assert.equal(await code(verifyStripeSignature(body, `t=abc,v1=${good}`, secret, { now: NOW })), 'no_v1');
  assert.equal(await code(verifyStripeSignature(body, `t=${NOW},v1=${good}`, undefined, { now: NOW })), 'missing_secret');
  assert.equal(await code(verifyStripeSignature(body, `t=${NOW},v1=${good}`, 'sk_test_123', { now: NOW })), 'missing_secret');
  assert.deepEqual(parseSignatureHeader(`t=1,v1=a,v1=b,v0=c`), { t: 1, v1: ['a', 'b'] });
});

test('shipping recipient: collected_information (API 2025-03-31.basil and later) and the older shipping_details', () => {
  assert.deepEqual(recipientOf(session()), { ...PERSON, state: null });
  const legacy = session({ collected_information: null, shipping_details: { name: 'Max Muster', address: { line1: 'Weg 1', city: 'Bern', postal_code: '3000', country: 'ch' } } });
  const r = recipientOf(legacy);
  assert.equal(r.name, 'Max Muster');
  assert.equal(r.country, 'CH');
  assert.equal(r.line2, null);
  assert.equal(recipientOf({}).line1, null);
});

test('session facts keep amounts and references, no personal data', () => {
  const f = sessionFacts(session());
  assert.deepEqual(f, {
    sessionId: 'cs_test_a1B2c3',
    store: 'niton',
    livemode: false,
    paymentStatus: 'paid',
    status: 'complete',
    mode: 'payment',
    paymentIntent: 'pi_test_123',
    currency: 'CHF',
    amountSubtotal: 5490,
    amountShipping: 0,
    amountTotal: 5490,
  });
});

test('order reference: client_reference_id, else a stable one derived from the session id', async () => {
  assert.equal(await orderRefFor(session()), 'niton-1a2b3c4d');
  const a = await orderRefFor(session({ client_reference_id: null }));
  assert.match(a, /^niton-s[0-9a-f]{10}$/);
  assert.equal(await orderRefFor(session({ client_reference_id: 'Bad Ref!' })), a, 'same session, same reference');
  assert.notEqual(await orderRefFor(session({ client_reference_id: null, id: 'cs_test_other' })), a);
});

test('order lines survive the round trip checkout Worker -> metadata -> orders Worker', () => {
  const lines = [
    { id: 'hoehenlinien-eiger-moench-jungfrau', variant: '50x70-nachtblau', qty: 2 },
    { id: 'seetiefen-thunersee', variant: '30x40', qty: 1 },
    { id: 'mug', variant: null, qty: 10 },
  ];
  assert.deepEqual(decodeOrderLines(encodeOrderLines(lines)), lines);
  const many = Array.from({ length: 20 }, (_, i) => ({ id: `item-${i}-${'x'.repeat(70)}`, variant: `v-${'y'.repeat(35)}`, qty: 9 }));
  assert.deepEqual(decodeOrderLines(encodeOrderLines(many)), many);
});

test('malformed line metadata is refused as a whole', () => {
  for (const md of [
    null,
    {},
    { lines_parts: '0' },
    { lines_parts: '1' },
    { lines_parts: '2', lines_0: 'a*1' },
    { lines_parts: '1', lines_0: 'a*0' },
    { lines_parts: '1', lines_0: 'a*1.5' },
    { lines_parts: '1', lines_0: 'A*1' },
    { lines_parts: '1', lines_0: 'a/b/c*1' },
    { lines_parts: '1', lines_0: 'a*1,' },
    { lines_parts: '1', lines_0: 'a*1,../x*1' },
    { lines_parts: '11', lines_0: 'a*1' },
  ]) {
    assert.equal(decodeOrderLines(/** @type {any} */ (md)), null, JSON.stringify(md));
  }
});
