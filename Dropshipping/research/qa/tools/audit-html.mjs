#!/usr/bin/env node
// Static QA audit of ONE built store: SEO, accessibility, content and weight.
// Reads the built HTML (no browser) and cross-checks it against data/.
//
//   node research/qa/tools/audit-html.mjs <dist> --slug niton --base /Claude-Cloud/niton/ [--json out.json]
//
// Prints a per-page table plus a list of findings. Heuristic checks (English
// leftovers, forbidden claims) print their context so a human can judge them.

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { accessibleText, all, ancestor, byTag, isHidden, norm, parse, text } from './html.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const dist = args[0];
const slug = opt('--slug');
let base = opt('--base', `/${slug}/`);
if (!base.endsWith('/')) base += '/';
const jsonOut = opt('--json');

const catalog = JSON.parse(readFileSync(join(ROOT, 'data', 'catalog', `${slug}.json`), 'utf8'));
const storeEntry = JSON.parse(readFileSync(join(ROOT, 'data', 'stores.json'), 'utf8')).stores.find((s) => s.slug === slug);
const listed = catalog.items.filter((i) => i.status === 'listed');

const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
const files = walk(dist);
const rel = (f) => relative(dist, f).split(sep).join('/');
const size = (f) => (existsSync(f) ? statSync(f).size : 0);
const gz = (f) => (existsSync(f) ? gzipSync(readFileSync(f)).length : 0);
const fileOf = (u) => {
  if (!u || /^(https?:|data:|mailto:|tel:|#)/.test(u)) return null;
  const p = u.split(/[?#]/)[0];
  if (!p.startsWith(base)) return null;
  const f = join(dist, decodeURIComponent(p.slice(base.length)));
  return existsSync(f) && statSync(f).isFile() ? f : existsSync(join(f, 'index.html')) ? join(f, 'index.html') : null;
};

// ---------------------------------------------------------------- price model
const chf = (n) => Math.round(Number(n) * 100);
const fmt = (n) => new Intl.NumberFormat('de-CH', { style: 'currency', currency: 'CHF', minimumFractionDigits: 2 }).format(n);
const itemPrices = new Map(
  listed.map((i) => [
    i.id,
    {
      base: chf(i.price.amount),
      variants: new Map((i.variants ?? []).map((v) => [v.id, chf(v.price === null || v.price === undefined ? i.price.amount : (v.price.amount ?? v.price))])),
    },
  ]),
);
const knownPrices = new Set([...itemPrices.values()].flatMap((p) => [p.base, ...p.variants.values()]));

/** @type {{sev:string, page:string, check:string, detail:string}[]} */
const findings = [];
const add = (sev, page, check, detail) => findings.push({ sev, page, check, detail });

// Patterns that must not appear (fake urgency, reference prices, ratings, stock counts).
const FORBIDDEN = [
  [/\bstatt\s+(CHF|Fr\.)/i, 'reference price ("statt CHF")'],
  [/\bUVP\b|\bvorher\b\s*(CHF|Fr\.)|durchgestrichen/i, 'reference price'],
  [/\bnur\s+noch\s+\d+|\bnoch\s+\d+\s+(Stück|verfügbar|auf Lager)|\bauf Lager\b|\bLagerbestand\b|\bausverkauft\b/i, 'stock claim'],
  [/\b(Bewertung(en)?|Sterne|★|☆|Kundenstimmen|Rezension(en)?)\b/i, 'rating/review wording (check context)'],
  [/\b(nur heute|endet in|Countdown|Angebot endet|limitiert|Rabatt|Sale|reduziert|sparen|Spare\b|Bestseller|beliebt(este)?)\b/i, 'urgency/promo wording (check context)'],
  [/\b\d{1,3}\s?%\s*(Rabatt|günstiger|reduziert)/i, 'discount'],
];
// English function words / UI words that do not occur in German copy.
const ENGLISH = /\b(the|and|your|you|with|for|this|that|will|our|are|add to cart|checkout|subtotal|shipping|returns|privacy|terms|search|quantity|remove|close|menu|sort by|featured|read more|learn more|not found|skip to|preview|items?|results?|loading|submit|send|price|order now|buy now|free)\b/i;
const ENGLISH_OK = /(Punch[- ]?Needle|Open Font License|SIL|Stripe|PayPal|GitHub|Cloudflare|swissALTI3D|swissNAMES3D|swissBATHY3D|swissALTIRegio|OFL|Atkinson Hyperlegible|DM Mono|Barlow|Fraunces|Print on Demand|Gelato|Pages)/g;

const pages = [];
const titles = new Map();
const descs = new Map();

for (const f of files.filter((x) => x.endsWith('.html')).sort()) {
  const page = rel(f);
  const html = readFileSync(f, 'utf8');
  const doc = parse(html);
  const htmlEl = byTag(doc, 'html')[0];
  const head = byTag(doc, 'head')[0];
  const metas = byTag(head ?? doc, 'meta');
  const meta = (k, v) => metas.find((m) => m.attrs[k] === v)?.attrs.content ?? null;
  const links = byTag(doc, 'link');
  const title = norm(text(byTag(doc, 'title')[0] ?? { children: [] }));
  const desc = meta('name', 'description');
  const canonical = links.find((l) => l.attrs.rel === 'canonical')?.attrs.href ?? null;
  const og = Object.fromEntries(metas.filter((m) => m.attrs.property?.startsWith('og:')).map((m) => [m.attrs.property, m.attrs.content]));
  const body = byTag(doc, 'body')[0] ?? doc;

  // ------------------------------------------------ SEO / head
  if (htmlEl?.attrs.lang !== 'de') add('Major', page, 'lang', `html lang="${htmlEl?.attrs.lang}"`);
  if (!/width=device-width/.test(meta('name', 'viewport') ?? '')) add('Major', page, 'viewport', 'viewport meta missing');
  if (!title) add('Major', page, 'title', 'missing <title>');
  if (!desc) add('Minor', page, 'description', 'missing meta description');
  else if (desc.length < 50 || desc.length > 160) add('Nit', page, 'description', `length ${desc.length}: "${desc}"`);
  if (title.length > 65) add('Nit', page, 'title', `length ${title.length}: "${title}"`);
  if (!/noindex/.test(meta('name', 'robots') ?? '')) add('Blocker', page, 'robots', 'noindex missing in preview');
  if (!html.includes('data-preview-banner')) add('Blocker', page, 'preview-banner', 'banner missing');
  for (const k of ['og:title', 'og:type', 'og:site_name']) if (!og[k]) add('Nit', page, 'og', `${k} missing`);
  if (title) titles.set(title, [...(titles.get(title) ?? []), page]);
  if (desc) descs.set(desc, [...(descs.get(desc) ?? []), page]);

  // ------------------------------------------------ headings
  const headings = all(body, (e) => /^h[1-6]$/.test(e.tag) && !ancestor(e, 'template'));
  const h1s = headings.filter((h) => h.tag === 'h1' && !isHidden(h));
  if (h1s.length !== 1) add('Minor', page, 'h1', `${h1s.length} visible <h1>`);
  let prev = 0;
  const outline = [];
  for (const h of headings) {
    if (isHidden(h) && !ancestor(h, 'dialog')) continue;
    const lvl = Number(h.tag[1]);
    outline.push(`${h.tag}:${norm(accessibleText(h)).slice(0, 40)}`);
    if (prev && lvl > prev + 1) add('Minor', page, 'heading-order', `${'h' + prev} -> ${h.tag} "${norm(accessibleText(h)).slice(0, 50)}"`);
    prev = lvl;
  }

  // ------------------------------------------------ images
  const imgs = byTag(body, 'img');
  for (const img of imgs) {
    const a = img.attrs;
    if (!('alt' in a)) add('Major', page, 'img-alt', `no alt: ${a.src}`);
    if (!a.width || !a.height) add('Minor', page, 'img-size', `no width/height: ${a.src}`);
    if (a.src && !fileOf(a.src) && !/^data:/.test(a.src)) add('Major', page, 'img-missing', a.src);
    if ('sizes' in a && !a.srcset) add('Nit', page, 'img-sizes', `sizes without srcset: ${a.src}`);
  }

  // ------------------------------------------------ forms and controls
  const ids = new Map();
  for (const el of all(doc, (e) => e.attrs.id)) ids.set(el.attrs.id, (ids.get(el.attrs.id) ?? 0) + 1);
  for (const [id, n] of ids) if (n > 1) add('Minor', page, 'duplicate-id', `id="${id}" x${n}`);
  for (const el of all(doc, (e) => e.attrs['aria-labelledby'] || e.attrs['aria-describedby']))
    for (const ref of `${el.attrs['aria-labelledby'] ?? ''} ${el.attrs['aria-describedby'] ?? ''}`.trim().split(/\s+/))
      if (!ids.has(ref)) add('Minor', page, 'aria-ref', `<${el.tag}> references missing id "${ref}"`);
  const labelsFor = new Set(byTag(doc, 'label').map((l) => l.attrs.for).filter(Boolean));
  for (const c of all(body, (e) => ['input', 'select', 'textarea'].includes(e.tag))) {
    const a = c.attrs;
    if (a.type === 'hidden' || 'hidden' in a || a['aria-hidden'] === 'true') continue;
    const named = (a.id && labelsFor.has(a.id)) || ancestor(c, 'label') || a['aria-label'] || a['aria-labelledby'] || a.title;
    if (!named) add('Major', page, 'label', `<${c.tag} name="${a.name ?? ''}" type="${a.type ?? ''}"> has no label`);
  }
  for (const b of byTag(body, 'button')) {
    const name = norm(b.attrs['aria-label'] ?? accessibleText(b));
    if (!name && !b.attrs['aria-labelledby']) add('Major', page, 'button-name', `button without accessible name (${JSON.stringify(b.attrs).slice(0, 80)})`);
    if (!b.attrs.type) add('Nit', page, 'button-type', `button without type: "${name}"`);
  }
  for (const a of byTag(body, 'a')) {
    const name = norm(a.attrs['aria-label'] ?? accessibleText(a));
    if (!('href' in a.attrs)) add('Minor', page, 'a-no-href', `<a> without href: "${name}"`);
    else if (a.attrs.href === '#' || a.attrs.href.startsWith('javascript:')) add('Minor', page, 'a-as-button', `"${name}" href=${a.attrs.href}`);
    if (!name && !a.attrs['aria-labelledby'] && !isHidden(a)) add('Major', page, 'link-name', `link without accessible name -> ${a.attrs.href}`);
  }
  for (const e of all(body, (x) => Number(x.attrs.tabindex) > 0)) add('Minor', page, 'tabindex', `positive tabindex on <${e.tag}>`);
  for (const e of all(body, (x) => x.attrs.onclick && !['button', 'a', 'input'].includes(x.tag))) add('Minor', page, 'click-div', `<${e.tag} onclick>`);

  // ------------------------------------------------ prices and claims (visible text + aria)
  const visible = norm(accessibleText(body));
  const attrText = all(body, (e) => e.attrs['aria-label'] || e.attrs.title || e.attrs.placeholder)
    .map((e) => [e.attrs['aria-label'], e.attrs.title, e.attrs.placeholder].filter(Boolean).join(' '))
    .join(' ');
  const priceStrings = [...visible.matchAll(/CHF[\s  ]*([\d'’]+(?:\.\d{2})?)/g)].map((m) => Number(m[1].replace(/['’]/g, '')));
  const unknown = priceStrings.filter((p) => !knownPrices.has(chf(p)) && ![62, 5, 16, 16.0].includes(p));
  if (unknown.length) add('Minor', page, 'price-unknown', `CHF amounts not in the catalog: ${[...new Set(unknown)].join(', ')}`);
  for (const [re, label] of FORBIDDEN) {
    const m = visible.match(re);
    if (m) add('Check', page, 'forbidden', `${label}: "…${visible.slice(Math.max(0, m.index - 50), m.index + 60)}…"`);
  }
  const eng = `${visible} ${attrText}`.replace(ENGLISH_OK, ' ');
  for (const m of eng.matchAll(new RegExp(ENGLISH.source, 'gi'))) {
    add('Check', page, 'english', `"${m[0]}" in "…${eng.slice(Math.max(0, m.index - 40), m.index + 40)}…"`);
  }

  // shipping wording
  const zzgl = (visible.match(/zzgl\.?\s+Versand|zuzüglich Versand|plus Versand/gi) ?? []).length;
  const incl = (visible.match(/Versand inklusive|inkl\.?\s+Versand|inklusive Versand|Versand inbegriffen|versandkostenfrei|gratis Versand|kostenloser Versand|Gratisversand/gi) ?? []).length;

  // ------------------------------------------------ product page cross-checks
  const m = /^products\/([^/]+)\/index\.html$/.exec(page);
  if (m) {
    const id = m[1];
    const item = listed.find((i) => i.id === id);
    const pp = itemPrices.get(id);
    if (!item) add('Major', page, 'catalog', `product page for an item that is not listed: ${id}`);
    else {
      const form = all(body, (e) => 'data-add-to-cart' in e.attrs)[0];
      if (!form) add('Major', page, 'add-to-cart', 'no add-to-cart form');
      else {
        const di = JSON.parse(form.attrs['data-item']);
        if (chf(di.price) !== pp.base) add('Blocker', page, 'price', `data-item price ${di.price} != catalog ${pp.base / 100}`);
        if (di.id !== id) add('Blocker', page, 'price', `data-item id ${di.id}`);
        if (Boolean(di.addon_only) !== Boolean(item.addon_only)) add('Major', page, 'addon', `data-item addon_only ${di.addon_only} != catalog ${item.addon_only}`);
        for (const o of byTag(form, 'option')) {
          const v = pp.variants.get(o.attrs.value);
          if (v === undefined) add('Major', page, 'variant', `option ${o.attrs.value} not in catalog`);
          else if (chf(o.attrs['data-price']) !== v) add('Blocker', page, 'price', `variant ${o.attrs.value} data-price ${o.attrs['data-price']} != catalog ${v / 100}`);
        }
        if (pp.variants.size && byTag(form, 'option').length !== pp.variants.size) add('Major', page, 'variant', `form lists ${byTag(form, 'option').length} options, catalog has ${pp.variants.size}`);
      }
      const shown = all(body, (e) => 'data-price-display' in e.attrs && ancestor(e, 'main') && !ancestor(e, 'li'))[0];
      const firstPrice = pp.variants.size ? [...pp.variants.values()][0] : pp.base;
      if (shown && norm(text(shown)) !== fmt(firstPrice / 100).replace(/ /g, ' ') && norm(text(shown)) !== norm(fmt(firstPrice / 100)))
        add('Blocker', page, 'price', `displayed "${norm(text(shown))}" != first variant/base ${fmt(firstPrice / 100)}`);
      // every variant price visible somewhere on the page
      for (const v of new Set([pp.base, ...pp.variants.values()]))
        if (!priceStrings.some((p) => chf(p) === v) && pp.variants.size === 0) add('Major', page, 'price', `price ${v / 100} not shown`);
      if (item.compare_at !== null && item.compare_at !== undefined) add('Blocker', page, 'compare_at', 'catalog has compare_at');
      if (byTag(body, 's', 'del').length) add('Major', page, 'strike', '<s>/<del> on a product page');
    }
  }
  // JSON-LD
  for (const s of byTag(doc, 'script').filter((s) => s.attrs.type === 'application/ld+json')) {
    const data = JSON.parse(s.children[0]?.text ?? '{}');
    const str = JSON.stringify(data);
    if (/aggregateRating|"review"/i.test(str)) add('Blocker', page, 'jsonld', 'rating/review in JSON-LD');
    if (data.offers) add('Major', page, 'jsonld', 'offers in a preview build');
    if (data['@type'] === 'Product' && data.image && listed.find((i) => i.id === data.sku)?.images.every((im) => im.kind !== 'product' && im.depicts_product !== true))
      add('Major', page, 'jsonld', 'image in Product JSON-LD although no image is kind "product" or depicts_product');
  }

  // ------------------------------------------------ weight
  const css = links.filter((l) => l.attrs.rel === 'stylesheet').map((l) => fileOf(l.attrs.href)).filter(Boolean);
  const jsSeen = new Set();
  const addJs = (f) => {
    if (!f || jsSeen.has(f)) return;
    jsSeen.add(f);
    const src = readFileSync(f, 'utf8');
    for (const im of src.matchAll(/(?:import|from)\s*["']([^"']+\.js)["']/g)) addJs(join(dirname(f), im[1]));
  };
  for (const s of byTag(doc, 'script').filter((s) => s.attrs.src)) addJs(fileOf(s.attrs.src));
  const preloadFonts = links.filter((l) => l.attrs.rel === 'preload' && l.attrs.as === 'font');
  const fontFiles = preloadFonts.map((l) => fileOf(l.attrs.href)).filter(Boolean);
  const imgEager = [];
  const imgLazy = [];
  for (const img of imgs) {
    const f = fileOf(img.attrs.src);
    if (!f) continue;
    // with srcset, a 375 px phone at DPR 2-3 picks the largest candidate <= ~1100w; approximate with src
    (img.attrs.loading === 'lazy' || isHidden(img) ? imgLazy : imgEager).push(f);
  }
  const uniq = (a) => [...new Set(a)];
  const w = {
    html: size(f),
    html_gz: gz(f),
    css: css.reduce((n, x) => n + size(x), 0),
    css_gz: css.reduce((n, x) => n + gz(x), 0),
    inline_style: [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].reduce((n, x) => n + x[1].length, 0),
    js: [...jsSeen].reduce((n, x) => n + size(x), 0),
    js_gz: [...jsSeen].reduce((n, x) => n + gz(x), 0),
    fonts_preloaded: uniq(fontFiles).reduce((n, x) => n + size(x), 0),
    img_eager: uniq(imgEager).reduce((n, x) => n + size(x), 0),
    img_lazy: uniq(imgLazy).reduce((n, x) => n + size(x), 0),
    imgs: imgs.length,
  };
  w.first_load_gz = w.html_gz + w.css_gz + w.js_gz + w.fonts_preloaded + w.img_eager;
  const foreign = byTag(doc, 'script')
    .filter((s) => s.attrs.src && /^(https?:)?\/\//.test(s.attrs.src))
    .map((s) => s.attrs.src);
  if (foreign.length) add('Blocker', page, 'third-party', foreign.join(', '));
  if (links.some((l) => /^(https?:)?\/\//.test(l.attrs.href ?? '') && /stylesheet|preload|preconnect/.test(l.attrs.rel))) add('Major', page, 'third-party', 'foreign stylesheet/preload');

  pages.push({ page, title, desc_len: desc?.length ?? 0, canonical, og_url: og['og:url'] ?? null, og_image: og['og:image'] ?? null, h1: h1s.length, outline, zzgl, incl, prices: [...new Set(priceStrings)], weight: w });
}

for (const [t, ps] of titles) if (ps.length > 1) add('Minor', ps.join(', '), 'duplicate-title', t);
for (const [d, ps] of descs) if (ps.length > 1) add('Nit', ps.join(', '), 'duplicate-description', d.slice(0, 80));

// ---------------------------------------------------------------- data files
const si = join(dist, 'search-index.json');
if (existsSync(si)) {
  const idx = JSON.parse(readFileSync(si, 'utf8'));
  const entries = Array.isArray(idx) ? idx : idx.items ?? [];
  for (const e of entries) {
    const pp = itemPrices.get(e.id);
    if (!pp) add('Major', 'search-index.json', 'catalog', `entry ${e.id} not listed`);
    else if (e.price !== null && e.price !== undefined && ![pp.base, ...pp.variants.values()].includes(chf(e.price)))
      add('Major', 'search-index.json', 'price', `${e.id}: ${e.price} not a catalog price`);
    else if (e.price_from != null && ![pp.base, ...pp.variants.values()].includes(chf(e.price_from)))
      add('Major', 'search-index.json', 'price', `${e.id}: price_from ${e.price_from} not a catalog price`);
    // The search page shows "ab <price_from>" when variant prices differ (formatSearchPrice).
    else if (pp.variants.size && chf(e.price_from ?? e.price) !== Math.min(...pp.variants.values())) add('Nit', 'search-index.json', 'price', `${e.id}: shows ${e.price_from ?? e.price}, lowest variant is ${Math.min(...pp.variants.values()) / 100} (no "ab" in search results)`);
  }
  if (entries.length !== listed.length) add('Minor', 'search-index.json', 'catalog', `${entries.length} entries vs ${listed.length} listed items`);
}
const cc = join(dist, 'checkout-catalog.json');
if (existsSync(cc)) {
  const data = JSON.parse(readFileSync(cc, 'utf8'));
  const str = JSON.stringify(data);
  for (const [id, pp] of itemPrices) {
    if (!str.includes(id)) add('Major', 'checkout-catalog.json', 'catalog', `${id} missing`);
  }
}

// ---------------------------------------------------------------- output
const kb = (n) => (n / 1024).toFixed(1);
console.log(`\n# ${slug}: ${pages.length} pages (${dist})\n`);
console.log('page | h1 | html gz | css gz | js gz | fonts | img eager | img lazy | first-load gz | zzgl/incl | desc');
for (const p of pages)
  console.log(
    `${p.page} | ${p.h1} | ${kb(p.weight.html_gz)} | ${kb(p.weight.css_gz)} | ${kb(p.weight.js_gz)} | ${kb(p.weight.fonts_preloaded)} | ${kb(p.weight.img_eager)} | ${kb(p.weight.img_lazy)} | ${kb(p.weight.first_load_gz)} | ${p.zzgl}/${p.incl} | ${p.desc_len}`,
  );
const order = { Blocker: 0, Major: 1, Minor: 2, Nit: 3, Check: 4 };
findings.sort((a, b) => order[a.sev] - order[b.sev] || a.check.localeCompare(b.check));
console.log(`\n## findings (${findings.length})`);
for (const f of findings) console.log(`[${f.sev}] ${f.check} @ ${f.page}: ${f.detail}`);
if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ slug, base, pages, findings }, null, 2));
