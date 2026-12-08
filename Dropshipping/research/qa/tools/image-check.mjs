#!/usr/bin/env node
// Image QA for one built store: real pixel size and bytes of every image file,
// and whether each <img> width/height attribute pair has the file's aspect
// ratio (a mismatch distorts the image or causes layout shift).
// Uses sharp from the root node_modules (already installed for the brand tools).
//
//   node research/qa/tools/image-check.mjs <dist> --base /Claude-Cloud/niton/

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import sharp from 'sharp';
import { byTag, parse } from './html.mjs';

const args = process.argv.slice(2);
const dist = args[0];
let base = args.includes('--base') ? args[args.indexOf('--base') + 1] : '/';
if (!base.endsWith('/')) base += '/';
const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
const files = walk(dist);
const rel = (f) => relative(dist, f).split(sep).join('/');
const meta = new Map();
for (const f of files.filter((x) => /\.(webp|png|jpe?g|svg|avif)$/i.test(x))) {
  const m = await sharp(f).metadata().catch(() => ({}));
  meta.set(rel(f), { w: m.width, h: m.height, bytes: statSync(f).size, format: m.format });
}
console.log(`# images in ${dist}`);
console.log('file | px | KB');
for (const [f, m] of [...meta].sort((a, b) => b[1].bytes - a[1].bytes)) console.log(`${f} | ${m.w}x${m.h} | ${(m.bytes / 1024).toFixed(1)}`);

const seen = new Set();
const problems = [];
for (const f of files.filter((x) => x.endsWith('.html'))) {
  for (const img of byTag(parse(readFileSync(f, 'utf8')), 'img')) {
    const src = img.attrs.src ?? '';
    if (!src.startsWith(base)) continue;
    const key = rel(join(dist, src.slice(base.length)));
    const m = meta.get(key);
    const tag = `${key} @ ${rel(f)}`;
    if (!m) {
      problems.push(`missing file ${tag}`);
      continue;
    }
    const w = Number(img.attrs.width);
    const h = Number(img.attrs.height);
    if (!w || !h) {
      problems.push(`no width/height ${tag}`);
      continue;
    }
    const sig = `${key}|${w}x${h}`;
    if (seen.has(sig)) continue;
    seen.add(sig);
    const dev = Math.abs(w / h - m.w / m.h) / (m.w / m.h);
    if (dev > 0.02) problems.push(`aspect mismatch ${key}: attrs ${w}x${h} vs file ${m.w}x${m.h} (${(dev * 100).toFixed(1)} %) @ ${rel(f)}`);
    for (const part of (img.attrs.srcset ?? '').split(',').map((s) => s.trim()).filter(Boolean)) {
      const [u, d] = part.split(/\s+/);
      const k2 = rel(join(dist, u.slice(base.length)));
      const m2 = meta.get(k2);
      if (!m2) problems.push(`srcset file missing ${u} @ ${rel(f)}`);
      else if (d?.endsWith('w') && Number(d.slice(0, -1)) !== m2.w) problems.push(`srcset descriptor ${d} but file is ${m2.w}px wide: ${k2}`);
    }
  }
}
console.log(`\n${problems.length} problem(s)`);
for (const p of problems) console.log(`  ${p}`);
