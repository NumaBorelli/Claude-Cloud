#!/usr/bin/env node
// Upload the print files that the catalog's `fulfilment` blocks name into the
// orders Worker's KV namespace (binding PRINT_FILES), split into chunks below
// KV's 25 MiB value limit. The Worker serves them to Gelato only through
// signed, expiring, order-bound links (src/files.js). The files never go into
// git or onto the public site.
//
//   node workers/orders/scripts/upload-print-files.mjs                 dry run: check files, show the plan
//   node workers/orders/scripts/upload-print-files.mjs --apply         upload (runs `npx wrangler kv key put ... --remote`)
//   node workers/orders/scripts/upload-print-files.mjs --apply --file eiger-moench-jungfrau-contour_50x70.png
//
// Before uploading, every file is checked against the committed render sidecar
// (products/map-art/previews/<name>.json, outputs.print_png.sha256/bytes): a
// stale or partial render is refused. Chunks are written first and the
// `:meta` key last, so the Worker never serves a half-uploaded file.
// Run it from any folder; wrangler runs in workers/orders/ (needs `wrangler login`
// and the KV namespace id in wrangler.toml). KV Free allows 1,000 writes a day;
// a full upload of the Niton files needs about 35.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFulfilmentMap, loadInputs, ROOT } from './build-fulfilment-map.mjs';

export const CHUNK_BYTES = 20 * 1024 * 1024; // keep in sync with src/files.js
const OUT_DIR = join(ROOT, 'products/map-art/out');
const SIDE_DIR = join(ROOT, 'products/map-art/previews');
const WORKER_DIR = join(ROOT, 'workers/orders');
const FILE_NAME = /^[a-z0-9][a-z0-9_-]{0,120}\.(png|pdf|jpg|jpeg|tif|tiff)$/;
const TYPES = { png: 'image/png', pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', tif: 'image/tiff', tiff: 'image/tiff' };

/** Every print file named in the fulfilment map. */
export function printFiles(map = buildFulfilmentMap(loadInputs())) {
  const files = new Set();
  for (const store of Object.values(map)) {
    for (const item of Object.values(store.items)) {
      for (const entry of item.variants ? Object.values(item.variants) : [item.default]) if (entry?.print_file) files.add(entry.print_file);
    }
  }
  return [...files].sort();
}

/**
 * Check a file against its sidecar and plan its chunks.
 * @param {string} file
 * @returns {{file: string, ok: boolean, reason?: string, size?: number, sha256?: string, chunks?: number}}
 */
export function planFile(file, outDir = OUT_DIR, sideDir = SIDE_DIR) {
  if (!FILE_NAME.test(file)) return { file, ok: false, reason: 'bad file name' };
  const path = join(outDir, file);
  if (!existsSync(path)) return { file, ok: false, reason: `missing ${path} (render it with products/map-art first)` };
  const bytes = readFileSync(path);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const sidecarPath = join(sideDir, `${file.replace(/\.[a-z]+$/, '')}.json`);
  if (!existsSync(sidecarPath)) return { file, ok: false, reason: `no sidecar ${sidecarPath}` };
  const outputs = JSON.parse(readFileSync(sidecarPath, 'utf8')).outputs ?? {};
  const expected = Object.values(outputs).find((o) => o && typeof o.path === 'string' && basename(o.path) === file);
  if (!expected) return { file, ok: false, reason: 'sidecar does not list this file' };
  if (expected.sha256 !== sha256 || expected.bytes !== bytes.length) return { file, ok: false, reason: 'file differs from the committed sidecar (stale render?)' };
  return { file, ok: true, size: bytes.length, sha256, chunks: Math.max(1, Math.ceil(bytes.length / CHUNK_BYTES)) };
}

/** @param {string[]} args */
function wrangler(args) {
  // npx is a .cmd on Windows, which needs a shell; every argument is our own (file names are validated).
  const quoted = args.map((a) => (/^[A-Za-z0-9_.:=/-]+$/.test(a) ? a : `"${a}"`));
  const res = spawnSync(`npx wrangler ${quoted.join(' ')}`, { cwd: WORKER_DIR, stdio: 'inherit', shell: true });
  if (res.status !== 0) throw new Error(`wrangler ${args.slice(0, 3).join(' ')} failed`);
}

/** @param {{file: string, size: number, sha256: string, chunks: number}} plan */
function upload(plan) {
  const dir = mkdtempSync(join(tmpdir(), 'print-file-'));
  try {
    const bytes = readFileSync(join(OUT_DIR, plan.file));
    for (let i = 0; i < plan.chunks; i++) {
      const chunkPath = join(dir, `${i}.bin`);
      writeFileSync(chunkPath, bytes.subarray(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES));
      wrangler(['kv', 'key', 'put', `file:${plan.file}:${i}`, '--path', chunkPath, '--binding', 'PRINT_FILES', '--remote']);
    }
    const ext = /** @type {keyof typeof TYPES} */ (plan.file.split('.').pop());
    const metaPath = join(dir, 'meta.json');
    writeFileSync(metaPath, JSON.stringify({ v: 1, size: plan.size, chunks: plan.chunks, sha256: plan.sha256, type: TYPES[ext] }));
    wrangler(['kv', 'key', 'put', `file:${plan.file}:meta`, '--path', metaPath, '--binding', 'PRINT_FILES', '--remote']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
  const apply = process.argv.includes('--apply');
  const only = process.argv.includes('--file') ? process.argv[process.argv.indexOf('--file') + 1] : null;
  const files = printFiles().filter((f) => !only || f === only);
  if (only && !files.length) {
    console.error(`${only} is not a print file in any catalog fulfilment block`);
    process.exit(1);
  }
  const plans = files.map((f) => planFile(f));
  let writes = 0;
  for (const p of plans) {
    if (p.ok) writes += /** @type {number} */ (p.chunks) + 1;
    console.log(p.ok ? `ok    ${p.file}  ${((p.size ?? 0) / 1048576).toFixed(1)} MiB  ${p.chunks} chunk(s)` : `FAIL  ${p.file}  ${p.reason}`);
  }
  const bad = plans.filter((p) => !p.ok);
  console.log(`${plans.length - bad.length}/${plans.length} files ready, ${writes} KV writes`);
  if (bad.length) process.exit(1);
  if (!apply) {
    console.log('dry run: nothing uploaded. Add --apply to upload (wrangler login and the KV id in wrangler.toml first).');
  } else {
    for (const p of plans) {
      console.log(`uploading ${p.file}`);
      upload(/** @type {any} */ (p));
    }
    console.log('done');
  }
}
