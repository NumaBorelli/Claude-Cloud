// Catalog schema: addon_only and bundle fields (R3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { ROOT } from '../lib/common.mjs';

const ajv = new Ajv2020({ allErrors: true, strictTypes: false, allowUnionTypes: true });
addFormats(ajv);
const dir = join(ROOT, 'schemas');
for (const f of readdirSync(dir)) ajv.addSchema(JSON.parse(readFileSync(join(dir, f), 'utf8')));
const validate = ajv.getSchema('catalog.schema.json');

const item = (over = {}) => ({
  id: 'holder',
  research_id: 'thumb-page-holder',
  status: 'listed',
  title: 'Holder',
  price: { amount: 9.9, currency: 'CHF' },
  images: [],
  ...over,
});
const catalog = (items) => ({ updated: '2026-12-08', store: 'shop', items });

test('addon_only and bundle are optional and validate', () => {
  assert.ok(validate(catalog([item()])), JSON.stringify(validate.errors));
  assert.ok(validate(catalog([item({ addon_only: true })])), JSON.stringify(validate.errors));
  const bundle = { items: [{ research_id: 'punch-needle-kit', qty: 1 }, { research_id: 'coaster-kit', qty: 2, label: 'Coaster kit' }] };
  assert.ok(validate(catalog([item({ id: 'set', bundle })])), JSON.stringify(validate.errors));
  assert.ok(validate(catalog([item({ bundle: null })])), JSON.stringify(validate.errors));
});

test('QA-20: images may carry an optional boolean depicts_product', () => {
  const img = { src: 'images/posters/x.webp', alt: 'Poster', kind: 'illustration' };
  assert.ok(validate(catalog([item({ images: [img] })])), JSON.stringify(validate.errors));
  assert.ok(validate(catalog([item({ images: [{ ...img, depicts_product: true }, { ...img, depicts_product: false }] })])), JSON.stringify(validate.errors));
  assert.equal(validate(catalog([item({ images: [{ ...img, depicts_product: 'yes' }] })])), false);
  assert.equal(validate(catalog([item({ images: [{ ...img, depicts_product: 1 }] })])), false);
});

test('malformed addon_only and bundle are rejected', () => {
  assert.equal(validate(catalog([item({ addon_only: 'yes' })])), false);
  assert.equal(validate(catalog([item({ bundle: { items: [] } })])), false);
  assert.equal(validate(catalog([item({ bundle: { items: [{ research_id: 'a', qty: 0 }] } })])), false);
  assert.equal(validate(catalog([item({ bundle: { items: [{ research_id: 'Not A Slug', qty: 1 }] } })])), false);
  assert.equal(validate(catalog([item({ bundle: { items: [{ research_id: 'a', qty: 1, stock: 5 }] } })])), false, 'no stock logic');
});
