// Tests for the post-build HTML checks (scripts/lib/site-checks.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkBuiltStore } from '../lib/site-checks.mjs';

function site(pages) {
  const dir = mkdtempSync(join(tmpdir(), 'site-checks-'));
  for (const [path, html] of Object.entries(pages)) {
    mkdirSync(join(dir, path, '..'), { recursive: true });
    writeFileSync(join(dir, path), html);
  }
  return dir;
}
const head = (extra = '') => `<html><head><meta name="robots" content="noindex, nofollow">${extra}</head><body><div data-preview-banner></div>`;
const store = { slug: 's', analytics: { provider: 'none' } };

test('a correct preview build passes', () => {
  const dir = site({ 'index.html': head(), 'cart/index.html': `${head()}<p data-import-notice hidden></p>` });
  assert.deepEqual(checkBuiltStore(dir, store, { preview: true }), []);
  rmSync(dir, { recursive: true, force: true });
});

test('missing banner/noindex, ratings, foreign scripts and missing import notice are reported', () => {
  const dir = site({
    'index.html': '<html><head></head><body></body></html>',
    'p/index.html': `${head('<script type="application/ld+json">{"@type":"Product","aggregateRating":{"ratingValue":5}}</script><script src="https://tracker.example/t.js"></script>')}`,
    'cart/index.html': head(),
  });
  const problems = checkBuiltStore(dir, store, { preview: true }).join('\n');
  assert.match(problems, /index.html: preview banner missing/);
  assert.match(problems, /index.html: robots noindex missing/);
  assert.match(problems, /ratings or reviews/);
  assert.match(problems, /not on the allowlist: https:\/\/tracker.example/);
  assert.match(problems, /import-charges notice/);
  rmSync(dir, { recursive: true, force: true });
});

test('live builds may not contain the banner or legal placeholders; configured analytics is allowed', () => {
  const live = { slug: 's', analytics: { provider: 'goatcounter', code: 'shop' } };
  const ok = site({
    'index.html': '<html><head><script async src="https://gc.zgo.at/count.js"></script></head><body></body></html>',
    'cart/index.html': '<p data-import-notice hidden></p>',
  });
  assert.deepEqual(checkBuiltStore(ok, live, { preview: false }), []);
  const bad = site({ 'index.html': head('<mark class="legal-placeholder">x</mark>'), 'cart/index.html': '<p data-import-notice></p>' });
  const problems = checkBuiltStore(bad, live, { preview: false }).join('\n');
  assert.match(problems, /preview banner present in a live build/);
  assert.match(problems, /legal placeholder in a live build/);
  rmSync(ok, { recursive: true, force: true });
  rmSync(bad, { recursive: true, force: true });
});

test('a preview build must not publish checkout mode "live" (security review S1)', () => {
  const cart = { 'index.html': head(), 'cart/index.html': `${head()}<p data-import-notice hidden></p>` };
  for (const [mode, ok] of [['disabled', true], ['test', true], ['live', false], [undefined, false]]) {
    const dir = site({ ...cart, 'checkout-catalog.json': JSON.stringify({ store: 's', mode }) });
    const problems = checkBuiltStore(dir, store, { preview: true });
    assert.equal(problems.length === 0, ok, `mode ${mode}: ${problems.join('; ')}`);
    rmSync(dir, { recursive: true, force: true });
  }
});
