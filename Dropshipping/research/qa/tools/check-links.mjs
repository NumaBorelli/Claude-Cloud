#!/usr/bin/env node
// QA link and asset checker for ONE built store, at any base path.
// Wider than scripts/check-links.mjs: it also follows URLs in data-* attributes,
// inline JSON (catalog-data, data-item, JSON-LD), CSS url(), sitemap.xml,
// search-index.json and string literals in the JS bundles, and it accepts any
// absolute dist folder (the platform checker only reads folders under the repo).
//
//   node research/qa/tools/check-links.mjs <dist> --base /Claude-Cloud/niton/ [--origin https://numaborelli.github.io] [--json]
//
// Base examples: GitHub Pages "/Claude-Cloud/<slug>/", local "/<slug>/",
// Cloudflare Pages (STORE_BASE=/) "/".
// Exit code 1 when a problem is found.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep, dirname, posix } from 'node:path';
import { all, parse } from './html.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const dist = args[0];
const base = (() => {
  let b = opt('--base', '/');
  if (!b.startsWith('/')) b = `/${b}`;
  return b.endsWith('/') ? b : `${b}/`;
})();
const origin = (opt('--origin', '') || '').replace(/\/+$/, '');
const asJson = args.includes('--json');
if (!dist || !existsSync(dist)) {
  console.error('usage: check-links.mjs <dist> --base /prefix/slug/ [--origin https://host]');
  process.exit(2);
}

const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
const files = walk(dist);
const relOf = (f) => relative(dist, f).split(sep).join('/');
const pageUrl = (f) => {
  const r = relOf(f);
  return base + (r.endsWith('index.html') ? r.slice(0, -10) : r);
};

/** @type {{source:string, url:string, problem:string}[]} */
const problems = [];
let checked = 0;
const external = new Set();

function fileForPath(pathname) {
  if (!pathname.startsWith(base) && `${pathname}/` !== base) return { outside: true };
  const rel = decodeURIComponent(pathname.slice(base.length));
  const cands = rel === '' || rel.endsWith('/') ? [join(dist, rel, 'index.html')] : [join(dist, rel), join(dist, rel, 'index.html')];
  const hit = cands.find((c) => existsSync(c) && statSync(c).isFile());
  return { file: hit ?? null };
}

const idCache = new Map();
function idsOf(file) {
  if (!idCache.has(file)) idCache.set(file, new Set([...readFileSync(file, 'utf8').matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  return idCache.get(file);
}

/**
 * @param {string} raw  URL as written
 * @param {string} from URL path of the referring document (for relative resolution)
 * @param {string} source label for the report
 */
function check(raw, from, source) {
  const value = String(raw ?? '').trim();
  if (!value || /^(mailto:|tel:|javascript:|data:|blob:|#$)/i.test(value)) return;
  let u;
  try {
    u = new URL(value, `http://local.invalid${from}`);
  } catch {
    problems.push({ source, url: value, problem: 'invalid URL' });
    return;
  }
  const local = u.origin === 'http://local.invalid' || (origin && u.origin === origin);
  if (!local) {
    external.add(u.origin + u.pathname);
    return;
  }
  checked++;
  const r = fileForPath(u.pathname);
  if (r.outside) {
    problems.push({ source, url: value, problem: `outside the store base ${base} (hard-coded root or prefix?)` });
    return;
  }
  if (!r.file) {
    problems.push({ source, url: value, problem: 'target does not exist' });
    return;
  }
  const hash = decodeURIComponent(u.hash.slice(1));
  if (hash && r.file.endsWith('.html') && !idsOf(r.file).has(hash)) problems.push({ source, url: value, problem: `#${hash} not found in target` });
}

/** Asset given relative to public/ (joined with base in the browser: `base + src`). */
const checkPublicRel = (src, source) => {
  if (!src) return;
  if (/^(https?:)?\/\//.test(src)) return check(src, base, source);
  if (src.startsWith('/')) return check(src, base, `${source} (absolute path in a base-relative field)`);
  check(base + src, base, source);
};

const URL_ATTRS = ['href', 'src', 'action', 'poster', 'cite', 'formaction'];
const looksLikeUrl = (v) => /^(\/|\.\.?\/|https?:\/\/)/.test(v) || /\.(webp|png|jpe?g|svg|avif|woff2?|css|js|json|xml|html)(\?|#|$)/i.test(v);

for (const f of files.filter((x) => x.endsWith('.html'))) {
  const html = readFileSync(f, 'utf8');
  const from = pageUrl(f);
  const doc = parse(html);
  for (const el of all(doc)) {
    for (const [k, v] of Object.entries(el.attrs)) {
      const label = `${relOf(f)} <${el.tag} ${k}>`;
      if (URL_ATTRS.includes(k)) check(v, from, label);
      else if (k === 'srcset') for (const part of v.split(',')) check(part.trim().split(/\s+/)[0], from, label);
      else if (k === 'content' && el.tag === 'meta' && /^(https?:\/\/|\/)/.test(v)) check(v, from, label);
      else if (k === 'data-item') {
        try {
          const item = JSON.parse(v);
          if (item.url) check(item.url, from, `${label}.url`);
          if (item.image) checkPublicRel(item.image, `${label}.image`);
        } catch {
          problems.push({ source: label, url: '', problem: 'data-item is not valid JSON' });
        }
      } else if (k === 'data-image') checkPublicRel(v, label);
      else if (k.startsWith('data-') && looksLikeUrl(v) && !/^data-(price|label|format|colour|tags|title|rank)$/.test(k)) check(v, from, label);
    }
    if (el.tag === 'script' && /json/.test(el.attrs.type ?? '')) {
      const body = el.children[0]?.text ?? '';
      let data;
      try {
        data = JSON.parse(body);
      } catch {
        problems.push({ source: `${relOf(f)} <script id=${el.attrs.id ?? '?'}>`, url: '', problem: 'inline JSON does not parse' });
        continue;
      }
      const label = `${relOf(f)} <script ${el.attrs.id ? `#${el.attrs.id}` : el.attrs.type}>`;
      if (el.attrs.id === 'catalog-data') {
        for (const [id, item] of Object.entries(data)) {
          if (item.url) check(item.url, from, `${label} ${id}.url`);
          if (item.image) checkPublicRel(item.image, `${label} ${id}.image`);
          for (const [vid, v] of Object.entries(item.variants ?? {})) if (v.image) checkPublicRel(v.image, `${label} ${id}/${vid}.image`);
        }
      } else if (/ld\+json/.test(el.attrs.type)) {
        const walkLd = (o) => {
          if (Array.isArray(o)) return o.forEach(walkLd);
          if (!o || typeof o !== 'object') return;
          for (const [k, v] of Object.entries(o)) {
            if ((k === 'url' || k === 'image' || k === 'item' || k === 'logo') && typeof v === 'string') check(v, from, `${label}.${k}`);
            else walkLd(v);
          }
        };
        walkLd(data);
      }
    }
  }
}

// CSS url(...)
for (const f of files.filter((x) => x.endsWith('.css'))) {
  const css = readFileSync(f, 'utf8');
  const from = base + relOf(f);
  for (const m of css.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) check(m[2], from, `${relOf(f)} url()`);
}
// inline <style> url(...) too
for (const f of files.filter((x) => x.endsWith('.html'))) {
  const html = readFileSync(f, 'utf8');
  for (const s of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g))
    for (const m of s[1].matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) if (!m[2].startsWith('data:')) check(m[2], pageUrl(f), `${relOf(f)} <style> url()`);
}

// sitemap.xml
const sitemap = join(dist, 'sitemap.xml');
let sitemapLocs = [];
if (existsSync(sitemap)) {
  sitemapLocs = [...readFileSync(sitemap, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  for (const loc of sitemapLocs) {
    if (!/^https?:\/\//.test(loc)) problems.push({ source: 'sitemap.xml', url: loc, problem: 'sitemap <loc> is not an absolute URL (needs SITE_ORIGIN)' });
    check(loc, base, 'sitemap.xml <loc>');
  }
}

// search-index.json
const si = join(dist, 'search-index.json');
if (existsSync(si)) {
  const idx = JSON.parse(readFileSync(si, 'utf8'));
  for (const e of Array.isArray(idx) ? idx : idx.items ?? []) {
    if (e.url) check(e.url, base, `search-index.json ${e.id ?? ''}.url`);
    if (e.image) check(e.image, base, `search-index.json ${e.id ?? ''}.image`);
  }
}

// JS bundles: absolute string literals that bypass the base.
const jsRootLiterals = [];
for (const f of files.filter((x) => x.endsWith('.js'))) {
  const js = readFileSync(f, 'utf8');
  for (const m of js.matchAll(/["'`](\/(?!\/)[A-Za-z0-9_\-./]*)["'`]/g)) {
    const s = m[1];
    // `dataset.base || '/'` is a harmless fallback (the base always comes from <html data-base>).
    if (s === '/' && /dataset\.base\s*\|\|\s*$/.test(js.slice(Math.max(0, m.index - 20), m.index))) continue;
    if (s === '/' || /^\/(images|fonts|cart|shop|products|search|brand|_astro|Claude-Cloud)/.test(s)) jsRootLiterals.push({ file: relOf(f), literal: s });
  }
}

// Text occurrences of the GitHub prefix in builds that should not contain it.
const prefixLeaks = [];
if (!base.startsWith('/Claude-Cloud/')) {
  for (const f of files.filter((x) => /\.(html|js|css|json|xml|txt|webmanifest)$/.test(x))) {
    const c = readFileSync(f, 'utf8');
    if (c.includes('/Claude-Cloud')) prefixLeaks.push(relOf(f));
  }
}

const result = {
  dist,
  base,
  origin: origin || null,
  pages: files.filter((x) => x.endsWith('.html')).length,
  checked,
  sitemap_locs: sitemapLocs.length,
  problems,
  js_root_literals: jsRootLiterals,
  prefix_leaks: prefixLeaks,
  external: [...external].sort(),
};
if (asJson) console.log(JSON.stringify(result, null, 2));
else {
  console.log(`check-links: ${result.pages} pages, ${checked} local URLs checked, ${problems.length} problem(s), base ${base}${origin ? `, origin ${origin}` : ''}`);
  for (const p of problems) console.log(`  PROBLEM ${p.source} -> ${p.url}: ${p.problem}`);
  for (const l of jsRootLiterals) console.log(`  JS root literal in ${l.file}: ${l.literal}`);
  for (const l of prefixLeaks) console.log(`  "/Claude-Cloud" appears in ${l}`);
  console.log(`  sitemap <loc>: ${sitemapLocs.length}; external origins/paths referenced: ${external.size}`);
}
process.exit(problems.length || jsRootLiterals.length || prefixLeaks.length ? 1 : 0);
