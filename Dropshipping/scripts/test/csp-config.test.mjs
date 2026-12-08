// Pins the Content-Security-Policy sources of every store (stores/*/csp.config.mjs,
// security review S7). The expected values are the output before the stores
// switched to analyticsConnectOrigins() from @portfolio/commerce/analytics; any
// change here is a change of the live policy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyticsConnectOrigins } from '../../packages/commerce/src/analytics.js';

const STORES = ['_template', 'fadenabend', 'niton'];
const WORKER = 'https://checkout.example.workers.dev';
const GC = 'https://niton-shop.goatcounter.com';
const CF_TOKEN = '0123456789abcdef0123456789abcdef';
const ch = (extra) => ({ markets: ['CH'], analytics: { provider: 'none' }, checkout: { provider: 'none', status: 'awaiting-configuration' }, ...extra });
const self = { script: ["'self'"], connect: "'self'", img: "'self'", form: "'self'" };

/** [name, store config, expected cspSources()] */
const CASES = [
  ['none', ch({ contact: { form_endpoint: null } }), self],
  ['goatcounter', ch({ analytics: { provider: 'goatcounter', code: 'niton-shop' } }), { script: ["'self'", 'https://gc.zgo.at'], connect: `'self' ${GC}`, img: `'self' ${GC}`, form: "'self'" }],
  [
    'cloudflare',
    ch({ analytics: { provider: 'cloudflare-web-analytics', token: CF_TOKEN } }),
    { script: ["'self'", 'https://static.cloudflareinsights.com'], connect: "'self' https://cloudflareinsights.com", img: "'self' https://cloudflareinsights.com", form: "'self'" },
  ],
  ['EU market (no analytics)', ch({ markets: ['CH', 'DE'], analytics: { provider: 'goatcounter', code: 'niton-shop' } }), self],
  ['EU market, cloudflare', ch({ markets: ['CH', 'AT'], analytics: { provider: 'cloudflare-web-analytics', token: CF_TOKEN } }), self],
  ['invalid goatcounter code', ch({ analytics: { provider: 'goatcounter', code: 'Bad Code!' } }), self],
  ['invalid cloudflare token', ch({ analytics: { provider: 'cloudflare-web-analytics', token: 'nope' } }), self],
  ['stripe https', ch({ checkout: { provider: 'stripe-checkout', status: 'configured', endpoint: `${WORKER}/checkout` } }), { ...self, connect: `'self' ${WORKER}` }],
  ['stripe http (refused)', ch({ checkout: { provider: 'stripe-checkout', status: 'configured', endpoint: 'http://checkout.example.workers.dev/checkout' } }), self],
  ['paypal sandbox', ch({ checkout: { provider: 'paypal-standard-cart', status: 'configured', sandbox: true, merchant_id: 'ABCDEFGHJKLMN' } }), { ...self, form: "'self' https://www.sandbox.paypal.com" }],
  ['paypal live', ch({ checkout: { provider: 'paypal-standard-cart', status: 'configured', merchant_id: 'ABCDEFGHJKLMN' } }), { ...self, form: "'self' https://www.paypal.com" }],
  ['form endpoint', ch({ contact: { form_endpoint: 'https://formspree.io/f/abcdwxyz' } }), { ...self, form: "'self' https://formspree.io" }],
  ['form endpoint over http (refused)', ch({ contact: { form_endpoint: 'http://formspree.io/f/abcdwxyz' } }), self],
  [
    'combined',
    ch({ analytics: { provider: 'goatcounter', code: 'niton-shop' }, checkout: { provider: 'stripe-checkout', endpoint: `${WORKER}/checkout` }, contact: { form_endpoint: 'https://formspree.io/f/abcdwxyz' } }),
    { script: ["'self'", 'https://gc.zgo.at'], connect: `'self' ${WORKER} ${GC}`, img: `'self' ${GC}`, form: "'self' https://formspree.io" },
  ],
];

for (const slug of STORES) {
  test(`S7: stores/${slug}/csp.config.mjs keeps its policy for every tested config`, async () => {
    const { cspSources } = await import(`../../stores/${slug}/csp.config.mjs`);
    for (const [name, store, expected] of CASES) assert.deepEqual(cspSources(store), expected, `${slug}: ${name}`);
  });
}

test('analyticsConnectOrigins: the collector origins of what analyticsScripts loads', () => {
  assert.deepEqual(analyticsConnectOrigins({ provider: 'goatcounter', code: 'niton-shop' }), [GC]);
  assert.deepEqual(analyticsConnectOrigins({ provider: 'cloudflare-web-analytics', token: CF_TOKEN }), ['https://cloudflareinsights.com']);
  for (const cfg of [undefined, null, { provider: 'none' }, { provider: 'goatcounter', code: 'Bad Code!' }, { provider: 'cloudflare-web-analytics' }, { provider: 'other' }]) {
    assert.deepEqual(analyticsConnectOrigins(cfg), [], JSON.stringify(cfg));
  }
});
