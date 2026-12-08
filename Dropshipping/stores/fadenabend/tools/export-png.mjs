#!/usr/bin/env node
// Exports every SVG in public/images/illustrations/ as a 1080x1350 PNG next
// to it (for the video renderer, Open Graph cards and JSON-LD, which need
// raster images). Uses headless Chrome; nothing is downloaded or installed.
//
//   node stores/fadenabend/tools/export-png.mjs [--chrome <path>] [--only <name>]
//
// Chrome path: --chrome, else $CHROME, else the default Windows install path.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'images', 'illustrations');
const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const chrome = opt('--chrome') ?? process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const only = opt('--only');
const W = 1080;
const H = 1350;

if (!existsSync(chrome)) {
  console.error(`Chrome not found at ${chrome} (use --chrome <path> or $CHROME)`);
  process.exit(1);
}

const work = mkdtempSync(join(tmpdir(), 'fadenabend-png-'));
let failed = 0;
try {
  for (const file of readdirSync(DIR).filter((f) => f.endsWith('.svg'))) {
    const name = file.replace(/\.svg$/, '');
    if (only && name !== only) continue;
    const page = join(work, `${name}.html`);
    const out = join(DIR, `${name}.png`);
    writeFileSync(
      page,
      `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#F6EFE4}img{display:block;width:${W}px;height:${H}px}</style></head>` +
        `<body><img src="${pathToFileURL(join(DIR, file)).href}" alt=""></body></html>`,
    );
    const res = spawnSync(
      chrome,
      [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        '--allow-file-access-from-files',
        `--user-data-dir=${join(work, 'profile')}`,
        `--window-size=${W},${H}`,
        `--screenshot=${out}`,
        pathToFileURL(page).href,
      ],
      { encoding: 'utf8', timeout: 60000 },
    );
    if (res.status !== 0 || !existsSync(out)) {
      failed++;
      console.error(`${name}: failed (${res.status}) ${res.stderr?.slice(0, 400) ?? ''}`);
      continue;
    }
    console.log(`${name}.png  ${(statSync(out).size / 1024).toFixed(0)} KB`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
