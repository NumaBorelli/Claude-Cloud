#!/usr/bin/env node
// Lighthouse-like mobile timing in headless Chrome (Lighthouse is not installed).
// Emulates Lighthouse's default mobile profile with APPLIED throttling:
// 412x823 @ DPR 1.75, 150 ms RTT, 1.6 Mbit/s down, 750 kbit/s up, CPU 4x slower.
// Reports FCP, LCP (element + resource), CLS, long-task time (TBT proxy) and
// bytes per page, cold cache. Note: the local server does not gzip, while
// GitHub Pages does, so text bytes here are an upper bound.
//
//   npm run build && node research/qa/tools/perf.mjs [--site <copy of _site>] [--runs 2] [--json out.json]

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from './cdp.mjs';
import { serveSite } from './static-server.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const runs = Number(opt('--runs', 2));
const jsonOut = opt('--json');
const PORT = 4397;
const SITE = opt('--site', join(ROOT, '_site'));
const prefix = JSON.parse(readFileSync(join(SITE, 'build.json'), 'utf8')).base_prefix || '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PAGES = {
  niton: ['', 'shop/', 'motive/gipfel/', 'products/hoehenlinien-eiger-moench-jungfrau/', 'products/seetiefen-thunersee/', 'cart/', 'privacy/'],
  fadenabend: ['', 'shop/', 'shop/punch-needle/', 'products/punch-needle-starter-kit/', 'products/cozy-reading-set-bundle/', 'cart/', 'privacy/'],
};

const server = await serveSite(SITE, PORT);
const browser = await launch({ port: 9335 });
const out = [];
try {
  for (const [slug, paths] of Object.entries(PAGES)) {
    for (const path of paths) {
      const samples = [];
      for (let r = 0; r < runs; r++) {
        const p = await browser.newPage();
        await p.send('Network.setCacheDisabled', { cacheDisabled: true });
        await p.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
        await p.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        await p.viewport(412, 823, 1.75, true);
        await p.send('Page.addScriptToEvaluateOnNewDocument', {
          source: `window.__qa = { lcp: null, lcpEl: null, lcpUrl: null, cls: 0, long: 0 };
            new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__qa.lcp = e.startTime; window.__qa.lcpEl = e.element ? e.element.tagName.toLowerCase() + (e.element.className ? '.' + String(e.element.className).split(' ')[0] : '') : null; window.__qa.lcpUrl = e.url ? e.url.split('/').pop() : null; } }).observe({ type: 'largest-contentful-paint', buffered: true });
            new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__qa.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
            new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__qa.long += Math.max(0, e.duration - 50); }).observe({ type: 'longtask', buffered: true });`,
        });
        const t0 = Date.now();
        await p.goto(`http://localhost:${PORT}${prefix}/${slug}/${path}`);
        const loadMs = Date.now() - t0;
        await sleep(2500);
        const m = await p.eval(`(() => ({ ...window.__qa, fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null }))()`);
        const bytes = p.network().reduce((n, x) => n + (x.bytes || 0), 0);
        samples.push({ ...m, loadMs, kb: Math.round(bytes / 1024) });
        await p.close();
      }
      const med = (k) => {
        const v = samples.map((s) => s[k]).filter((x) => typeof x === 'number').sort((a, b) => a - b);
        return v.length ? v[Math.floor((v.length - 1) / 2)] : null;
      };
      const row = { slug, path: `/${path}`, fcp: Math.round(med('fcp')), lcp: Math.round(med('lcp')), cls: Number(med('cls').toFixed(3)), long_ms: Math.round(med('long')), kb: med('kb'), lcpEl: samples.at(-1).lcpEl, lcpUrl: samples.at(-1).lcpUrl };
      out.push(row);
      console.log(`${slug} ${row.path}: FCP ${row.fcp} ms, LCP ${row.lcp} ms (${row.lcpEl}${row.lcpUrl ? ' ' + row.lcpUrl : ''}), CLS ${row.cls}, long tasks ${row.long_ms} ms, ${row.kb} KB`);
    }
  }
} finally {
  await browser.close();
  server.close();
}
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(out, null, 2));
