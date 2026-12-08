#!/usr/bin/env node
// Internal broken-link checker over _site/ (run after build-all).
//
//   node scripts/check-links.mjs [--dir _site] [--external-report]
//
// Checks every href/src/srcset/action in every HTML file:
//   - internal links must stay inside BASE_PREFIX (catches hard-coded root paths)
//   - the target file must exist (dir/ -> dir/index.html, also dir -> dir/index.html)
//   - #fragments must exist as an id in the target page
// External links are not fetched (listed with --external-report).
// BASE_PREFIX and SITE_ORIGIN come from _site/build.json, else from the env.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { normalizeOrigin, normalizePrefix } from '../packages/commerce/src/paths.js';
import { ROOT, gh, log } from './lib/common.mjs';

const args = process.argv.slice(2);
const dirArg = args.includes('--dir') ? args[args.indexOf('--dir') + 1] : '_site';
const SITE = join(ROOT, dirArg);
if (!existsSync(SITE)) {
  log.error(`${dirArg}/ does not exist. Run the build first (npm run build or npm run build:template).`);
  process.exit(1);
}
const info = existsSync(join(SITE, 'build.json')) ? JSON.parse(readFileSync(join(SITE, 'build.json'), 'utf8')) : {};
const prefix = normalizePrefix(info.base_prefix ?? process.env.BASE_PREFIX);
const origin = normalizeOrigin(info.site_origin ?? process.env.SITE_ORIGIN);

/** @param {string} dir @returns {string[]} */
function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = walk(SITE);
const htmlFiles = files.filter((f) => f.endsWith('.html'));

/** URL path of a file in _site. @param {string} file */
function urlPathOf(file) {
  const rel = relative(SITE, file).split(sep).join('/');
  const path = rel.endsWith('index.html') ? rel.slice(0, -'index.html'.length) : rel;
  return `${prefix}/${path}`;
}

/** File for a URL path, or null. @param {string} pathname */
function fileFor(pathname) {
  if (prefix && pathname !== prefix && !pathname.startsWith(`${prefix}/`)) return null;
  const rel = decodeURIComponent(pathname.slice(prefix.length)).replace(/^\/+/, '');
  const candidates = rel === '' || rel.endsWith('/') ? [join(SITE, rel, 'index.html')] : [join(SITE, rel), join(SITE, rel, 'index.html'), join(SITE, `${rel}.html`)];
  return candidates.find((c) => existsSync(c) && statSync(c).isFile()) ?? null;
}

/** @type {Map<string, Set<string>>} */
const idCache = new Map();
/** @param {string} file */
function idsOf(file) {
  let ids = idCache.get(file);
  if (!ids) {
    ids = new Set([...readFileSync(file, 'utf8').matchAll(/\sid\s*=\s*["']([^"']+)["']/g)].map((m) => m[1]));
    idCache.set(file, ids);
  }
  return ids;
}

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const ATTR = /\s(href|src|srcset|action|content)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;

/** @type {{page: string, url: string, problem: string}[]} */
const broken = [];
const external = new Set();
let checked = 0;

for (const file of htmlFiles) {
  const pagePath = urlPathOf(file);
  // Ignore inline scripts and JSON blocks: only real attributes count.
  const html = readFileSync(file, 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (m) => m.slice(0, m.indexOf('>') + 1));
  for (const m of html.matchAll(ATTR)) {
    const attr = m[1].toLowerCase();
    const raw = decode(m[2] ?? m[3] ?? '').trim();
    if (!raw) continue;
    if (attr === 'content' && !/^(https?:)?\/\//i.test(raw) && !raw.startsWith('/')) continue; // meta content that is not a URL
    const values = attr === 'srcset' ? raw.split(',').map((s) => s.trim().split(/\s+/)[0]) : [raw];
    for (const value of values) {
      if (/^(mailto:|tel:|javascript:|data:|blob:)/i.test(value)) continue;
      let url;
      try {
        url = new URL(value, `http://site.invalid${pagePath}`);
      } catch {
        broken.push({ page: pagePath, url: value, problem: 'invalid URL' });
        continue;
      }
      const isLocal = url.origin === 'http://site.invalid' || (origin && url.origin === origin);
      if (!isLocal) {
        external.add(url.href);
        continue;
      }
      if (attr === 'content' && url.origin !== 'http://site.invalid' && !origin) continue;
      checked++;
      if (prefix && url.pathname !== prefix && !url.pathname.startsWith(`${prefix}/`)) {
        broken.push({ page: pagePath, url: value, problem: `outside the base path ${prefix}/ (hard-coded root path?)` });
        continue;
      }
      const target = fileFor(url.pathname);
      if (!target) {
        broken.push({ page: pagePath, url: value, problem: 'target does not exist' });
        continue;
      }
      const hash = decodeURIComponent(url.hash.slice(1));
      if (hash && target.endsWith('.html') && !idsOf(target).has(hash)) {
        broken.push({ page: pagePath, url: value, problem: `#${hash} not found in target page` });
      }
    }
  }
}

if (args.includes('--external-report')) for (const e of [...external].sort()) log.info(`external ${e}`);
for (const b of broken) {
  log.error(`${b.page} -> ${b.url}: ${b.problem}`);
  gh.error(`Broken link on ${b.page}: ${b.url} (${b.problem})`);
}
log.info(
  `\ncheck-links: ${htmlFiles.length} pages, ${checked} internal links checked, ${broken.length} broken, ${external.size} external (not fetched). Base: ${prefix || '/'}`,
);
process.exit(broken.length ? 1 : 0);
