// Tests for the store checks of validate-data (scripts/lib/store-config.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storeConfigFindings } from '../lib/store-config.mjs';

const base = {
  slug: 's',
  markets: ['CH'],
  policies: { ships_to: ['CH'] },
  analytics: { provider: 'none' },
};
const store = (status, checkout) => ({ ...base, status, checkout });
const levels = (findings, re) => findings.filter((f) => re.test(f.msg)).map((f) => f.level);

test('a preview store without checkout has no findings', () => {
  for (const status of ['building', 'preview']) {
    assert.deepEqual(storeConfigFindings(store(status, { provider: 'none', status: 'awaiting-configuration' })), [], status);
  }
});

test('resolveCheckout problems: warning while the store is in preview', () => {
  // awaiting-configuration: the provider-level check is skipped, resolveCheckout still reports
  const f = storeConfigFindings(store('preview', { provider: 'stripe-checkout', status: 'awaiting-configuration' }));
  assert.deepEqual(levels(f, /checkout\.endpoint is missing/), ['warning']);
  assert.match(f[0].msg, /^store "s": checkout\.endpoint is missing .*\(checkout stays disabled\)$/);
  // a preview store in test mode with live credentials (security review S1)
  const paypal = storeConfigFindings(
    store('building', { provider: 'paypal-standard-cart', status: 'configured', test_mode: true, merchant_id: 'ABCDEFGHJKLMN', sandbox: false }),
  );
  assert.deepEqual(levels(paypal, /needs checkout\.sandbox: true/), ['warning']);
  const links = storeConfigFindings(
    store('preview', { provider: 'stripe-payment-links', status: 'configured', test_mode: true, payment_links: { mug: 'https://buy.stripe.com/abc' } }),
  );
  assert.deepEqual(levels(links, /test-mode Payment Links/), ['warning']);
});

test('resolveCheckout problems: error when the store status is live', () => {
  const f = storeConfigFindings(store('live', { provider: 'stripe-checkout', status: 'awaiting-configuration', endpoint: 'http://worker.example/checkout' }));
  assert.deepEqual(levels(f, /checkout\.endpoint must be an https:\/\/ URL/), ['error']);
  assert.deepEqual(levels(f, /is live but checkout is not "tested"/), ['error']);
});

test('a problem already reported by the provider check is not repeated', () => {
  const f = storeConfigFindings(store('preview', { provider: 'stripe-checkout', status: 'configured' }));
  assert.deepEqual(levels(f, /checkout\.endpoint is missing/), ['error']);
});

test('stores that are not built (planned, paused, retired) get no resolveCheckout findings', () => {
  for (const status of ['planned', 'paused', 'retired']) {
    const f = storeConfigFindings(store(status, { provider: 'stripe-checkout', status: 'awaiting-configuration' }));
    assert.deepEqual(f, [], status);
  }
});

test('a correctly configured live store only gets the OPERATOR_JSON reminder', () => {
  const f = storeConfigFindings(store('live', { provider: 'stripe-checkout', status: 'tested', endpoint: 'https://worker.example/checkout' }));
  assert.deepEqual(f, [{ level: 'warning', msg: 'store "s" is live: the build also requires OPERATOR_JSON and complete policies' }]);
});

test('analytics and ships_to checks are unchanged', () => {
  const bad = { ...store('preview', { provider: 'none', status: 'awaiting-configuration' }), analytics: { provider: 'goatcounter', code: 'Bad Code' }, policies: { ships_to: ['DE'] } };
  const f = storeConfigFindings(bad);
  assert.deepEqual(levels(f, /analytics\.code/), ['error']);
  assert.deepEqual(levels(f, /ships_to must match markets/), ['warning']);
  assert.deepEqual(levels(storeConfigFindings({ ...bad, status: 'live' }), /ships_to must match markets/), ['error']);
});
