#!/usr/bin/env node
// Functional browser test of the built stores in the locally installed headless
// Chrome (via tools/cdp.mjs): cart, variants, add-ons, persistence, corrupted
// storage, import notice, disabled checkout, keyboard, 375 px layout, weight.
//
//   npm run build          (with or without BASE_PREFIX)
//   node research/qa/tools/browser-test.mjs [--port 4399] [--shots <dir>] [--json out.json]
//
// It serves the site itself (tools/static-server.mjs) from --site <dir> (default: _site/;
// pass a private copy when other agents may rebuild _site/ meanwhile) and reads the
// base prefix from <dir>/build.json.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from './cdp.mjs';
import { serveSite } from './static-server.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const PORT = Number(opt('--port', 4399));
const shots = opt('--shots');
const jsonOut = opt('--json');
const SITE = opt('--site', join(ROOT, '_site'));
const build = JSON.parse(readFileSync(join(SITE, 'build.json'), 'utf8'));
const prefix = build.base_prefix || '';
const ORIGIN = `http://localhost:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const results = [];
let current = '';
function check(name, ok, detail = '') {
  results.push({ store: current, name, ok: Boolean(ok), detail: typeof detail === 'string' ? detail : JSON.stringify(detail) });
  console.log(`${ok ? 'PASS' : 'FAIL'} [${current}] ${name}${detail ? ` :: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`);
}
const info = (name, detail) => {
  results.push({ store: current, name, ok: null, detail: typeof detail === 'string' ? detail : JSON.stringify(detail) });
  console.log(`INFO [${current}] ${name} :: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`);
};

// ------------------------------------------------------------------ server
const server = await serveSite(SITE, PORT);

const browser = await launch();
console.log(`browser: ${browser.version}, site: ${ORIGIN}${prefix}/`);
const p = await browser.newPage();

const chfText = (n) => new Intl.NumberFormat('de-CH', { style: 'currency', currency: 'CHF', minimumFractionDigits: 2 }).format(n);
const normSpace = (s) => String(s ?? '').replace(/[\s  ]+/g, ' ').trim();
const catalogOf = (slug) => JSON.parse(readFileSync(join(ROOT, 'data', 'catalog', `${slug}.json`), 'utf8')).items.filter((i) => i.status === 'listed');

async function cartState(p, slug) {
  return p.eval(`(() => { try { return JSON.parse(localStorage.getItem('portfolio-cart:${slug}') || 'null'); } catch { return 'UNPARSEABLE'; } })()`);
}
async function cartPage(p) {
  return p.eval(`(() => {
    const q = (s) => document.querySelector(s);
    const vis = (el) => !!el && !el.hidden && !el.closest('[hidden]') && getComputedStyle(el).display !== 'none';
    return {
      lines: [...document.querySelectorAll('[data-cart-page] [data-cart-lines] .cart-line')].map((li) => ({ key: li.dataset.key, text: li.textContent.replace(/\\s+/g, ' ').trim(), img: li.querySelector('img')?.getAttribute('src') ?? null })),
      subtotal: q('[data-cart-page] [data-cart-subtotal]')?.textContent.trim(),
      shipping: q('[data-cart-page] [data-cart-shipping]')?.textContent.trim(),
      total: q('[data-cart-page] [data-cart-total]')?.textContent.trim(),
      importNotice: vis(q('[data-import-notice]')),
      importText: q('[data-import-notice]')?.textContent.replace(/\\s+/g, ' ').trim(),
      addonNotice: vis(q('[data-addon-notice]')) ? q('[data-addon-notice]').textContent.trim() : null,
      empty: vis(q('[data-cart-page] [data-cart-empty]')),
      summary: vis(q('[data-cart-summary]')),
      checkoutButton: q('[data-checkout]') ? { disabled: q('[data-checkout]').disabled } : null,
      checkoutDisabledPanel: vis(q('[data-checkout-disabled]')) ? q('[data-checkout-disabled]').textContent.replace(/\\s+/g, ' ').trim() : null,
      flash: vis(q('[data-cart-flash]')) ? q('[data-cart-flash]').textContent.trim() : null,
      badge: (() => { const b = q('[data-cart-count]'); return b ? { hidden: b.hidden, n: b.textContent.trim() } : null; })(),
    };
  })()`);
}
const setCart = (p, slug, value) => p.eval(`localStorage.setItem('portfolio-cart:${slug}', ${JSON.stringify(value)}), true`);
const clearCart = (p, slug) => p.eval(`localStorage.removeItem('portfolio-cart:${slug}'), true`);

// ------------------------------------------------------------------ generic page sweep
async function sweep(slug, paths, width = 375) {
  const rows = [];
  await p.viewport(width, 812, 3, true);
  for (const path of paths) {
    const url = `${ORIGIN}${prefix}/${slug}/${path}`;
    await p.goto(url);
    await sleep(600); // let lazy images in the first viewport start
    const m = await p.eval(`(() => ({
      // clientWidth = layout viewport (375). innerWidth grows with overflowing content on mobile, so it cannot be the reference.
      sw: document.documentElement.scrollWidth, iw: document.documentElement.clientWidth, inner: window.innerWidth,
      wide: [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > document.documentElement.clientWidth + 1 && getComputedStyle(e).position !== 'fixed' && !e.closest('[hidden],dialog:not([open]),.skip-link'); }).slice(0, 5).map((e) => e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '') + ' ' + Math.round(e.getBoundingClientRect().right)),
      h1: document.querySelectorAll('h1').length,
      lang: document.documentElement.lang,
      fontsLoaded: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family + ' ' + f.weight),
      smallTargets: [...document.querySelectorAll('a, button, input, select, summary, [tabindex]')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.width < 24 || r.height < 24) && !e.closest('p, li, dd, td, .prose, nav.breadcrumbs, [hidden], dialog:not([open])') && !e.classList.contains('skip-link'); }).slice(0, 6).map((e) => e.tagName.toLowerCase() + ':' + (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 20) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)),
      lcpCandidates: [...document.images].filter((i) => i.getBoundingClientRect().top < window.innerHeight && i.getBoundingClientRect().width > 100).map((i) => ({ src: i.currentSrc.split('/').pop(), natural: i.naturalWidth, css: Math.round(i.getBoundingClientRect().width) })),
    }))()`);
    const net = p.network();
    const bytes = net.reduce((n, r) => n + (r.bytes || 0), 0);
    const foreign = net.filter((r) => r.url && !r.url.startsWith(ORIGIN) && !r.url.startsWith('data:'));
    const failed = net.filter((r) => (r.failed && !r.canceled && r.failed !== 'net::ERR_ABORTED') || (r.status && r.status >= 400));
    const aborted = net.filter((r) => r.failed && (r.canceled || r.failed === 'net::ERR_ABORTED'));
    if (aborted.length) info(`aborted (re-requested) loads: /${path}`, aborted.map((a) => a.url.split('/').pop()).join(', '));
    const errors = p.errors();
    rows.push({ path, ...m, kb: Math.round(bytes / 1024), requests: net.length, foreign: foreign.map((f) => f.url), failed, errors });
    check(`${width}px no horizontal overflow: /${path}`, m.sw <= m.iw, m.sw > m.iw ? `scrollWidth ${m.sw} > layout viewport ${m.iw} (innerWidth ${m.inner}); ${m.wide.join(', ')}` : '');
    if (width !== 375) continue;
    if (errors.length) check(`no console errors: /${path}`, false, errors.join(' | '));
    if (failed.length) check(`no failed requests: /${path}`, false, failed.map((f) => `${f.url} ${f.status ?? f.failed}`).join(', '));
    if (foreign.length) check(`no third-party requests: /${path}`, false, foreign.map((f) => f.url).join(', '));
    if (shots && ['', 'shop/', 'cart/', 'products/'].some((x) => path === x || (x === 'products/' && path.startsWith('products/') && !rows.some((r) => r.path !== path && r.path.startsWith('products/'))))) {
      writeFileSync(join(shots, `${slug}-${path.replace(/\//g, '_') || 'home'}-375.png`), await p.screenshot(true));
    }
  }
  if (width === 375) info('page sweep at 375x812 DPR3 (uncompressed bytes from serve-site)', rows.map((r) => `/${r.path}: ${r.kb} KB, ${r.requests} req, h1=${r.h1}${r.smallTargets.length ? `, small targets: ${r.smallTargets.join('; ')}` : ''}${r.lcpCandidates.length ? `, imgs in viewport: ${r.lcpCandidates.map((c) => `${c.src} ${c.natural}w@${c.css}css`).join('; ')}` : ''}`).join('\n'));
  return rows;
}

async function keyboardWalk(label, maxTabs = 60) {
  const seen = [];
  await p.eval('document.activeElement?.blur(), window.scrollTo(0,0), true');
  for (let i = 0; i < maxTabs; i++) {
    await p.key('Tab');
    const a = await p.eval(`(() => { const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e); return { tag: e.tagName.toLowerCase(), name: (e.getAttribute('aria-label') || e.textContent || e.value || e.name || '').replace(/\\s+/g, ' ').trim().slice(0, 30), type: e.type || null, outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, shadow: cs.boxShadow !== 'none', visible: e.getBoundingClientRect().width > 0 }; })()`);
    if (!a) break;
    seen.push(a);
  }
  const noFocusStyle = seen.filter((s) => !s.outline && !s.shadow);
  check(`${label}: every Tab stop shows a focus indicator (outline/box-shadow)`, noFocusStyle.length === 0, noFocusStyle.slice(0, 5).map((s) => `${s.tag} "${s.name}"`).join(', '));
  return seen;
}

// ================================================================== NITON
async function niton() {
  current = 'niton';
  const slug = 'niton';
  const items = catalogOf(slug);
  const base = `${ORIGIN}${prefix}/${slug}/`;
  await p.viewport(1280, 900, 1, false);
  await p.goto(base);
  await clearCart(p, slug);

  // ---- product with format x colour
  const id = 'hoehenlinien-eiger-moench-jungfrau';
  const item = items.find((i) => i.id === id);
  await p.goto(`${base}products/${id}/`);
  let s = await p.eval(`({ btn: document.querySelector('form[data-add-to-cart] button[type=submit]').disabled, price: document.querySelector('[data-price-display]').textContent.trim(), sel: document.querySelector('select[data-variant-select]').value })`);
  check('add-to-cart button enabled by JS', s.btn === false, s);
  check('initial price = first variant', normSpace(s.price) === normSpace(chfText(item.variants[0].price)) && s.sel === item.variants[0].id, s);
  await p.eval(`document.querySelector('input[name=opt-format][value="30x40"]').click(), true`);
  await p.eval(`document.querySelector('input[name=opt-colour][value="nachtblau"]').click(), true`);
  s = await p.eval(`({ price: document.querySelector('[data-price-display]').textContent.trim(), sel: document.querySelector('select[data-variant-select]').value, shown: [...document.querySelectorAll('.stage [data-colour-group]')].filter((e) => !e.hidden).map((e) => e.dataset.colourGroup), frame: document.querySelector('[data-frame-hint]')?.textContent, diagram: document.querySelector('[data-size-format]')?.getAttribute('data-size-format') })`);
  const v3040n = item.variants.find((v) => v.id === '30x40-nachtblau');
  check('variant 30x40 + Nachtblau selects the right variant and price', s.sel === '30x40-nachtblau' && normSpace(s.price) === normSpace(chfText(v3040n.price)), s);
  check('gallery switches to the Nachtblau colourway; diagram + frame hint follow the format', s.shown.join() === 'nachtblau' && s.diagram === '30x40' && /30\s×\s40/.test(s.frame ?? ''), s);
  await p.eval(`document.querySelector('form[data-add-to-cart] button[type=submit]').click(), true`);
  await sleep(200);
  let st = await cartState(p, slug);
  const drawer = await p.eval(`({ open: document.getElementById('cart-drawer')?.open, lines: document.querySelectorAll('#cart-drawer .cart-line').length, sub: document.querySelector('#cart-drawer [data-cart-subtotal]')?.textContent.trim(), badge: document.querySelector('[data-cart-count]')?.textContent, badgeHidden: document.querySelector('[data-cart-count]')?.hidden, active: document.activeElement?.closest('dialog') ? 'inside dialog' : document.activeElement?.tagName })`);
  check('add: localStorage line with variant key, price and colourway image', Array.isArray(st) && st.length === 1 && st[0].key === `${id}::30x40-nachtblau` && st[0].price === 34.9 && st[0].qty === 1 && /midnight-card/.test(st[0].image ?? ''), st);
  check('add: drawer opens with the line, subtotal and badge', drawer.open && drawer.lines === 1 && normSpace(drawer.sub) === normSpace(chfText(34.9)) && drawer.badge === '1' && !drawer.badgeHidden, drawer);
  check('drawer: focus moves into the dialog', drawer.active === 'inside dialog', drawer);
  await p.key('Escape');
  check('drawer: Escape closes it', (await p.eval(`document.getElementById('cart-drawer').open`)) === false);

  // same variant again with qty 2 -> merges
  await p.eval(`(() => { const q = document.getElementById('qty'); q.value = '2'; document.querySelector('form[data-add-to-cart] button[type=submit]').click(); return true; })()`);
  await sleep(150);
  st = await cartState(p, slug);
  check('add same variant with qty 2 merges into one line (qty 3)', st.length === 1 && st[0].qty === 3, st.map((l) => `${l.key} x${l.qty}`));
  // other variant: 50x70 Papier
  await p.eval(`document.getElementById('cart-drawer').close(); document.getElementById('qty').value = '1'; document.querySelector('input[name=opt-format][value="50x70"]').click(); document.querySelector('input[name=opt-colour][value="papier"]').click(); document.querySelector('form[data-add-to-cart] button[type=submit]').click(); true`);
  await sleep(150);
  st = await cartState(p, slug);
  check('different variant -> second line with its own price', st.length === 2 && st[1].key === `${id}::50x70-papier` && st[1].price === 54.9, st.map((l) => `${l.key} ${l.price} x${l.qty}`));
  // qty edge cases on the product form: native validation (min 1, max 99, step 1) must block the add
  for (const bad of ['500', '1.5', '0', '-3']) {
    const before = JSON.stringify(await cartState(p, slug));
    const valid = await p.eval(`(() => { document.getElementById('cart-drawer').close(); const q = document.getElementById('qty'); q.value = ${JSON.stringify(bad)}; const v = q.checkValidity(); document.querySelector('form[data-add-to-cart] button[type=submit]').click(); return v; })()`);
    await sleep(150);
    const after = JSON.stringify(await cartState(p, slug));
    check(`qty input "${bad}" is rejected by the form's native validation (nothing added)`, valid === false && before === after, `checkValidity=${valid}`);
  }
  // 99 lines cap: add 60 + 60 of the same variant
  await p.eval(`(() => { document.getElementById('cart-drawer').close(); const q = document.getElementById('qty'); q.value = '60'; const b = document.querySelector('form[data-add-to-cart] button[type=submit]'); b.click(); document.getElementById('cart-drawer').close(); q.value = '60'; b.click(); document.getElementById('cart-drawer').close(); q.value = '1'; return true; })()`);
  await sleep(150);
  st = await cartState(p, slug);
  check('qty per line is capped at 99 (60 + 60 + existing 1)', st.find((l) => l.key === `${id}::50x70-papier`)?.qty === 99, st.map((l) => `${l.key} x${l.qty}`));

  // ---- cart page
  await setCart(p, slug, JSON.stringify([
    { key: `${id}::30x40-nachtblau`, id, variant: '30x40-nachtblau', title: item.title, variant_label: '30 × 40 cm · Nachtblau', price: 34.9, currency: 'CHF', qty: 3, image: v3040n.image, url: `${prefix}/${slug}/products/${id}/` },
    { key: `${id}::50x70-papier`, id, variant: '50x70-papier', title: item.title, variant_label: '50 × 70 cm · Papier', price: 54.9, currency: 'CHF', qty: 1, image: item.variants[0].image, url: `${prefix}/${slug}/products/${id}/` },
  ]));
  await p.goto(`${base}cart/`);
  let c = await cartPage(p);
  check('cart page: 2 lines, subtotal = 3 x 34.90 + 54.90 = 159.60', c.lines.length === 2 && normSpace(c.subtotal) === normSpace(chfText(159.6)) && normSpace(c.total) === normSpace(chfText(159.6)), c);
  const fee = JSON.parse(readFileSync(join(ROOT, 'data', 'stores.json'), 'utf8')).stores.find((x) => x.slug === slug).policies?.shipping_fee ?? null;
  const expectShip = fee === null ? 'Wird vor der Zahlung angezeigt' : Number(fee.amount) === 0 ? 'inklusive' : normSpace(chfText(fee.amount));
  check(`cart page: shipping line matches policies.shipping_fee (${JSON.stringify(fee)} -> "${expectShip}")`, normSpace(c.shipping) === expectShip, c.shipping);
  check('cart page: import notice shown above CHF 62', c.importNotice === true, c.importText);
  check('cart page: checkout disabled in preview (no checkout button, disabled panel shown)', c.checkoutButton === null && !!c.checkoutDisabledPanel, c.checkoutDisabledPanel);
  check('cart page: colourway thumbnail kept for the Nachtblau line', /midnight-card/.test(c.lines[0]?.img ?? ''), c.lines.map((l) => l.img));
  // controls
  await p.eval(`document.querySelector('[data-cart-page] [data-qty-inc]').click(), true`);
  c = await cartPage(p);
  check('cart page: + increases qty and subtotal (4 x 34.90 + 54.90 = 194.50)', normSpace(c.subtotal) === normSpace(chfText(194.5)), c.subtotal);
  await p.eval(`document.querySelectorAll('[data-cart-page] [data-remove]')[1].click(), true`);
  c = await cartPage(p);
  check('cart page: remove drops the line (4 x 34.90 = 139.60)', c.lines.length === 1 && normSpace(c.subtotal) === normSpace(chfText(139.6)), c);
  for (let i = 0; i < 3; i++) await p.eval(`document.querySelector('[data-cart-page] [data-qty-dec]').click(), true`);
  c = await cartPage(p);
  check('cart page: below CHF 62 (1 x 34.90) the import notice hides', !c.importNotice && normSpace(c.subtotal) === normSpace(chfText(34.9)), c);
  await p.eval(`document.querySelector('[data-cart-page] [data-qty-dec]').click(), true`);
  c = await cartPage(p);
  check('cart page: - at qty 1 removes the line; empty state shown, summary hidden, badge hidden', c.lines.length === 0 && c.empty && !c.summary && c.badge?.hidden === true, c);

  // persistence
  await setCart(p, slug, JSON.stringify([{ id, variant: '30x40-papier', title: 'x', price: 34.9, qty: 2 }]));
  await p.reload();
  c = await cartPage(p);
  check('persistence: cart survives reload (localStorage)', c.lines.length === 1 && normSpace(c.subtotal) === normSpace(chfText(69.8)), c.subtotal);

  // tampered price
  await setCart(p, slug, JSON.stringify([{ key: `${id}::30x40-papier`, id, variant: '30x40-papier', title: 'Tampered', price: 0.01, currency: 'CHF', qty: 2 }]));
  await p.goto(`${base}products/hoehenlinien-pilatus/`);
  const drawerSub = await p.eval(`(() => { document.querySelector('[data-cart-open]').click(); return document.querySelector('#cart-drawer [data-cart-subtotal]')?.textContent.trim(); })()`);
  check('tampered price: drawer on a non-cart page shows the catalog price', normSpace(drawerSub) === normSpace(chfText(69.8)), `drawer shows ${drawerSub} for 2 x (price 0.01 in localStorage)`);
  await p.goto(`${base}cart/`);
  c = await cartPage(p);
  check('tampered price: cart page re-prices from the catalog (2 x 34.90)', normSpace(c.subtotal) === normSpace(chfText(69.8)) && /Höhenlinien/.test(c.lines[0]?.text ?? ''), c);

  // unknown item / variant
  await setCart(p, slug, JSON.stringify([{ id: 'does-not-exist', price: 1, qty: 1 }, { id, variant: '99x99', price: 1, qty: 1 }, { id, variant: '50x70-papier', price: 54.9, qty: 1 }]));
  await p.goto(`${base}cart/`);
  c = await cartPage(p);
  check('unknown item and unknown variant are dropped, with a notice', c.lines.length === 1 && !!c.flash, c.flash);

  // corrupted storage values
  for (const bad of ['{not json', 'null', '{"a":1}', '"string"', '[1,2,3]', '[{"id":"x"}]', `[{"id":"${id}","variant":"50x70-papier","price":"abc","qty":1}]`, `[{"id":"${id}","variant":"50x70-papier","price":54.9,"qty":-4}]`, `[{"id":"${id}","variant":"50x70-papier","price":54.9,"qty":1e9}]`]) {
    await setCart(p, slug, bad);
    await p.goto(`${base}cart/`);
    const c2 = await cartPage(p);
    const errs = p.errors();
    await p.goto(`${base}products/${id}/`);
    const errs2 = p.errors();
    const badge = await p.eval(`document.querySelector('[data-cart-count]')?.textContent`);
    check(`corrupted storage ${bad.slice(0, 40)}: no JS error, page usable`, errs.length === 0 && errs2.length === 0, `${c2.lines.length} line(s), subtotal ${c2.subtotal ?? '-'}, badge ${badge}${errs.length + errs2.length ? `, errors: ${[...errs, ...errs2].join(' | ')}` : ''}`);
  }
  // add to cart while storage holds garbage
  await setCart(p, slug, '{not json');
  await p.goto(`${base}products/${id}/`);
  await p.eval(`document.querySelector('form[data-add-to-cart] button[type=submit]').click(), true`);
  await sleep(150);
  st = await cartState(p, slug);
  check('add to cart recovers from a corrupted entry (overwrites it)', Array.isArray(st) && st.length === 1, st);
  await clearCart(p, slug);

  // keyboard on the product page
  await p.goto(`${base}products/${id}/`);
  const stops = await keyboardWalk('niton product page');
  const kinds = stops.map((s) => `${s.tag}${s.type ? `[${s.type}]` : ''}`);
  check('keyboard: skip link is the first Tab stop', stops[0]?.tag === 'a' && /Inhalt/.test(stops[0]?.name ?? ''), stops[0]);
  check('keyboard: format/colour radios, qty and add button reachable by Tab', kinds.includes('input[radio]') && kinds.includes('input[number]') && stops.some((s) => s.tag === 'button' && /Warenkorb/.test(s.name)), kinds.slice(0, 30).join(' '));
  // arrow keys inside the radio group
  await p.eval(`document.querySelector('input[name=opt-format]:checked').focus(), true`);
  await p.key('ArrowRight');
  const afterArrow = await p.eval(`({ fmt: document.querySelector('input[name=opt-format]:checked').value, price: document.querySelector('[data-price-display]').textContent.trim() })`);
  check('keyboard: arrow key in the Format group switches variant and price', afterArrow.fmt === '30x40' && normSpace(afterArrow.price) === normSpace(chfText(34.9)), afterArrow);
  // Enter on the add button
  await p.eval(`document.querySelector('form[data-add-to-cart] button[type=submit]').focus(), true`);
  await p.key('Enter');
  await sleep(150);
  check('keyboard: Enter on the add button adds and opens the drawer', (await p.eval(`document.getElementById('cart-drawer').open`)) === true && (await cartState(p, slug))?.length === 1);
  await p.key('Escape');
  await clearCart(p, slug);

  // search + shop filter
  await p.goto(`${base}search/?q=Pilatus`);
  await sleep(300);
  const sr = await p.eval(`({ status: document.querySelector('[data-search-status]')?.textContent.trim(), hits: [...document.querySelectorAll('[data-search-results] a')].map((a) => a.getAttribute('href')), imgs: [...document.querySelectorAll('[data-search-results] img')].map((i) => i.complete && i.naturalWidth > 0) })`);
  check('search: ?q=Pilatus finds the Pilatus poster (index fetched under the base path)', sr.hits.length >= 1 && sr.hits.every((h) => h.startsWith(`${prefix}/${slug}/`)) && sr.imgs.every(Boolean), sr);
  await p.goto(`${base}shop/`);
  const shop = await p.eval(`(() => { const s = document.querySelector('[data-shop-controls] [name=sort]'); if (!s) return { controls: false }; s.value = 'price-asc'; s.dispatchEvent(new Event('change', { bubbles: true })); return { controls: !document.querySelector('[data-shop-controls]').hidden, order: [...document.querySelectorAll('[data-product-grid] [data-product]')].filter((c) => !c.hidden).map((c) => Number(c.dataset.price)) }; })()`);
  info('shop sort price-asc (all posters share the same lowest price, so order is by rank)', shop);

  // page sweep at 375 px
  const paths = ['', 'shop/', 'motive/gipfel/', 'motive/seen/', 'motive/relief/', 'regionen/berner-oberland/', ...items.map((i) => `products/${i.id}/`), 'cart/', 'search/', 'about/', 'faq/', 'contact/', 'shipping/', 'returns/', 'privacy/', 'terms/', 'impressum/', '404.html'];
  // put something in the cart so the cart page renders lines at 375 px
  await setCart(p, slug, JSON.stringify([{ id, variant: '50x70-nachtblau', title: item.title, price: 54.9, qty: 2, image: item.variants[1].image }]));
  const rows = await sweep(slug, paths);
  await sweep(slug, ['', 'shop/', paths.find((x) => x.startsWith('products/')), 'cart/'], 320);
  return rows;
}

// ================================================================== FADENABEND
async function fadenabend() {
  current = 'fadenabend';
  const slug = 'fadenabend';
  const items = catalogOf(slug);
  const base = `${ORIGIN}${prefix}/${slug}/`;
  await p.viewport(1280, 900, 1, false);
  await p.goto(base);
  await clearCart(p, slug);

  // add-on alone
  await p.goto(`${base}products/thumb-page-holder/`);
  await p.eval(`document.querySelector('form[data-add-to-cart] button[type=submit]').click(), true`);
  await sleep(150);
  let st = await cartState(p, slug);
  check('add-on can be put in the cart (flagged addon_only)', st?.length === 1 && st[0].addon_only === true && st[0].price === 9.9, st);
  await p.goto(`${base}cart/`);
  let c = await cartPage(p);
  check('add-on only cart: notice explains that a set is needed', !!c.addonNotice, c.addonNotice);
  check('add-on only cart: no checkout button in preview, disabled panel shown', c.checkoutButton === null && !!c.checkoutDisabledPanel, c.checkoutDisabledPanel);
  check('shipping line says "inklusive" (shipping_fee 0)', c.shipping === 'inklusive', c.shipping);
  check('add-on only cart (CHF 9.90): no import notice', !c.importNotice, c.subtotal);
  // add a main item
  const main = items.find((i) => i.id === 'punch-needle-starter-plus-coaster-bundle');
  await p.goto(`${base}products/${main.id}/`);
  await p.eval(`(() => { document.getElementById('qty').value = '2'; document.querySelector('form[data-add-to-cart] button[type=submit]').click(); return true; })()`);
  await sleep(150);
  await p.goto(`${base}cart/`);
  c = await cartPage(p);
  const expected = 9.9 + 2 * main.price.amount;
  check(`with a main item the add-on notice disappears; subtotal = 9.90 + 2 x ${main.price.amount} = ${expected.toFixed(2)}`, !c.addonNotice && normSpace(c.subtotal) === normSpace(chfText(expected)) && normSpace(c.total) === normSpace(chfText(expected)), c);
  check('import notice shown above CHF 62', c.importNotice === true, c.importText);
  // remove the main item -> notice back
  await p.eval(`[...document.querySelectorAll('[data-cart-page] [data-remove]')].find((b) => b.dataset.remove === '${main.id}').click(), true`);
  c = await cartPage(p);
  check('removing the main item brings the add-on notice back', !!c.addonNotice && !c.importNotice, c);
  // threshold just below / above: 44.90 + 9.90 = 54.80 (<62), 44.90 + 2 x 9.90 = 64.70 (>62)
  await setCart(p, slug, JSON.stringify([{ id: 'cozy-reading-set-bundle', price: 44.9, qty: 1 }, { id: 'thumb-page-holder', price: 9.9, qty: 1 }]));
  await p.goto(`${base}cart/`);
  c = await cartPage(p);
  check('54.80 total: no import notice', !c.importNotice && normSpace(c.total) === normSpace(chfText(54.8)), c.total);
  await p.eval(`[...document.querySelectorAll('[data-cart-page] [data-qty-inc]')].find((b) => b.dataset.qtyInc === 'thumb-page-holder').click(), true`);
  c = await cartPage(p);
  check('64.70 total: import notice appears without reload', c.importNotice && normSpace(c.total) === normSpace(chfText(64.7)), c.total);
  // tampered addon flag: claim the add-on is a main item
  await setCart(p, slug, JSON.stringify([{ id: 'thumb-page-holder', price: 9.9, qty: 1, addon_only: false }]));
  await p.goto(`${base}cart/`);
  c = await cartPage(p);
  check('tampered addon_only=false in storage is corrected from the catalog', !!c.addonNotice, c.addonNotice);
  // corrupted
  for (const bad of ['{not json', '[{"id":"punch-needle-starter-kit","price":null,"qty":"2"}]']) {
    await setCart(p, slug, bad);
    await p.goto(`${base}cart/`);
    const c2 = await cartPage(p);
    check(`corrupted storage ${bad.slice(0, 40)}: no JS error`, p.errors().length === 0, `${c2.lines.length} line(s) ${c2.subtotal ?? ''} ${p.errors().join(' | ')}`);
  }
  await clearCart(p, slug);

  // keyboard
  await p.goto(`${base}products/punch-needle-starter-kit/`);
  const stops = await keyboardWalk('fadenabend product page');
  check('keyboard: qty and add button reachable', stops.some((s) => s.type === 'number') && stops.some((s) => s.tag === 'button' && /Korb/.test(s.name)), stops.map((s) => s.tag + ':' + s.name).slice(0, 25).join(' | '));
  await p.goto(`${base}shop/`);
  await keyboardWalk('fadenabend shop page');
  await p.goto(`${base}search/?q=Sticken`);
  await sleep(300);
  const sr = await p.eval(`({ status: document.querySelector('[data-search-status]')?.textContent.trim(), hits: [...document.querySelectorAll('[data-search-results] a')].map((a) => a.getAttribute('href')), imgs: [...document.querySelectorAll('[data-search-results] img')].map((i) => i.complete && i.naturalWidth > 0) })`);
  check('search: ?q=Sticken finds embroidery kits under the base path', sr.hits.length >= 1 && sr.hits.every((h) => h.startsWith(`${prefix}/${slug}/`)) && sr.imgs.every(Boolean), sr);

  const paths = ['', 'shop/', 'shop/punch-needle/', 'shop/sticken/', 'shop/leseabend/', ...items.map((i) => `products/${i.id}/`), 'cart/', 'search/', 'about/', 'faq/', 'contact/', 'shipping/', 'returns/', 'privacy/', 'terms/', 'impressum/', '404.html'];
  await setCart(p, slug, JSON.stringify([{ id: 'punch-needle-starter-kit', price: 27.9, qty: 1, image: 'images/illustrations/punch-needle-starterset.svg' }, { id: 'thumb-page-holder', price: 9.9, qty: 1 }]));
  const rows = await sweep(slug, paths);
  await sweep(slug, ['', 'shop/', paths.find((x) => x.startsWith('products/')), 'cart/'], 320);
  return rows;
}

if (shots) mkdirSync(shots, { recursive: true });
let sweeps = {};
try {
  sweeps.niton = await niton();
  sweeps.fadenabend = await fadenabend();
  // keyboard on the Niton home and the cart drawer
  current = 'niton';
  await p.viewport(1280, 900, 1, false);
  await p.goto(`${ORIGIN}${prefix}/niton/`);
  await keyboardWalk('niton home page', 40);
} catch (e) {
  check('test run completed', false, e.stack);
} finally {
  await p.close().catch(() => {});
  await browser.close();
  server.close();
}
const failed = results.filter((r) => r.ok === false);
console.log(`\n${results.filter((r) => r.ok).length} passed, ${failed.length} failed, ${results.filter((r) => r.ok === null).length} info`);
if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ base_prefix: prefix, results, sweeps }, null, 2));
process.exit(failed.length ? 1 : 0);
