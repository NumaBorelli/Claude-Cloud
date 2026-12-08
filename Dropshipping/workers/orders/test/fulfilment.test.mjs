// Catalog `fulfilment` blocks: schema, generated map, print-file upload checks,
// product-UID lookup helpers. No network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { buildFulfilmentMap, loadInputs, MODULE_PATH, renderModule, ROOT } from '../scripts/build-fulfilment-map.mjs';
import { candidatesForSize, collectProductUids } from '../scripts/find-gelato-product-uids.mjs';
import { CHUNK_BYTES, planFile, printFiles } from '../scripts/upload-print-files.mjs';
import { CHUNK_BYTES as WORKER_CHUNK_BYTES, FILE_NAME } from '../src/files.js';
import { FULFILMENT } from '../src/fulfilment-map.js';

test('src/fulfilment-map.js is generated from the current catalogs', () => {
  const expected = renderModule(buildFulfilmentMap(loadInputs()));
  assert.equal(readFileSync(MODULE_PATH, 'utf8').replace(/\r\n/g, '\n'), expected, 'run: node workers/orders/scripts/build-fulfilment-map.mjs');
});

test('every listed Niton variant has a fulfilment entry with its print file and the catalog price', () => {
  const catalog = JSON.parse(readFileSync(join(ROOT, 'data/catalog/niton.json'), 'utf8'));
  let n = 0;
  for (const item of catalog.items.filter((i) => i.status === 'listed')) {
    const f = FULFILMENT.niton.items[item.id];
    assert.ok(f, item.id);
    assert.equal(f.supplier, 'gelato');
    for (const v of item.variants) {
      const entry = f.variants[v.id];
      assert.ok(entry, `${item.id}/${v.id} has no fulfilment entry: paid orders of it would wait for the owner`);
      assert.match(entry.print_file, FILE_NAME);
      assert.ok(entry.print_file.endsWith(`_${v.options.format}.png`), `${item.id}/${v.id}: file size matches the variant format`);
      assert.equal(entry.price_minor, Math.round(v.price * 100));
      // null until looked up with scripts/find-gelato-product-uids.mjs; never a guess
      assert.ok(entry.product_uid === null || (typeof entry.product_uid === 'string' && entry.product_uid.length > 0));
      n++;
    }
  }
  assert.ok(n >= 14);
  assert.deepEqual(FULFILMENT.niton.ships_to, ['CH']);
  assert.equal(FULFILMENT.niton.currency, 'CHF');
  assert.ok(printFiles().every((f) => FILE_NAME.test(f)));
});

test('catalog schema: fulfilment is optional and strict', () => {
  const ajv = new Ajv2020({ allErrors: true, strictTypes: false, allowUnionTypes: true });
  addFormats(ajv);
  const dir = join(ROOT, 'schemas');
  for (const f of readdirSync(dir)) ajv.addSchema(JSON.parse(readFileSync(join(dir, f), 'utf8')));
  const validate = ajv.getSchema('catalog.schema.json');
  const niton = JSON.parse(readFileSync(join(ROOT, 'data/catalog/niton.json'), 'utf8'));
  assert.ok(validate(niton), JSON.stringify(validate.errors));
  const item = { id: 'x', research_id: 'x', status: 'listed', title: 'X', price: { amount: 1, currency: 'CHF' }, images: [] };
  const cat = (fulfilment) => ({ updated: '2026-12-08', store: 'shop', items: [{ ...item, fulfilment }] });
  assert.ok(validate(cat(undefined)));
  assert.ok(validate(cat(null)));
  assert.ok(validate(cat({ supplier: 'manual' })));
  assert.ok(validate(cat({ supplier: 'gelato', product_uid: null, print_file: 'x_30x40.png' })));
  for (const bad of [
    {},
    { supplier: 'printful' },
    { supplier: 'gelato', print_file: '../out/x.png' },
    { supplier: 'gelato', print_file: 'products/map-art/out/x.png' },
    { supplier: 'gelato', print_file: 'x.exe' },
    { supplier: 'gelato', product_uid: '' },
    { supplier: 'gelato', variants: { 'Bad Id': { print_file: 'x.png' } } },
    { supplier: 'gelato', variants: { a: { print_file: 'x.png', price: 1 } } },
    { supplier: 'gelato', secret: 'x' },
  ]) {
    assert.equal(validate(cat(bad)), false, JSON.stringify(bad));
  }
});

test('the upload script refuses files that differ from the committed render sidecar', () => {
  const dir = mkdtempSync(join(tmpdir(), 'orders-upload-test-'));
  try {
    const out = join(dir, 'out');
    const side = join(dir, 'previews');
    mkdirSync(out);
    mkdirSync(side);
    const bytes = Buffer.from('fake png bytes');
    writeFileSync(join(out, 'demo_30x40.png'), bytes);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const sidecar = (o) => writeFileSync(join(side, 'demo_30x40.json'), JSON.stringify({ outputs: { print_png: { path: 'out/demo_30x40.png', ...o } } }));
    sidecar({ sha256, bytes: bytes.length });
    assert.deepEqual(planFile('demo_30x40.png', out, side), { file: 'demo_30x40.png', ok: true, size: bytes.length, sha256, chunks: 1 });
    sidecar({ sha256: '0'.repeat(64), bytes: bytes.length });
    assert.equal(planFile('demo_30x40.png', out, side).ok, false);
    assert.equal(planFile('missing_30x40.png', out, side).ok, false);
    assert.equal(planFile('../demo_30x40.png', out, side).ok, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  assert.equal(CHUNK_BYTES, WORKER_CHUNK_BYTES, 'script and Worker agree on the chunk size');
  assert.ok(CHUNK_BYTES < 25 * 1024 * 1024, 'below the KV value limit');
});

test('product UID lookup: UIDs are collected from any response layout and matched by size', () => {
  const response = {
    products: [
      { productUid: 'posters_pf_500x700-mm_pt_200-gsm-test', attributes: { PaperFormat: '500x700-mm' } },
      { productUid: 'posters_pf_300x400-mm_pt_200-gsm-test', attributes: {} },
      { nested: { productUid: 'posters_pf_700x500-mm_test' } },
      { productUid: 'posters_pf_a4_test' },
    ],
  };
  const all = collectProductUids(response);
  assert.equal(all.length, 4);
  assert.deepEqual(candidatesForSize(all, '500x700').map((p) => p.productUid), ['posters_pf_500x700-mm_pt_200-gsm-test', 'posters_pf_700x500-mm_test']);
  assert.deepEqual(candidatesForSize(all, '300x400').length, 1);
});
