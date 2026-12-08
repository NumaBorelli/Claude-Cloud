// Build-time data access. Reads JSON from DATA_DIR and normalizes it into
// predictable shapes. Every loader tolerates missing files, empty files,
// invalid JSON, missing fields and unexpected extra fields: it never throws.
import fs from 'node:fs';
import path from 'node:path';
import { ENV } from './env.js';

// ---------------------------------------------------------------- primitives

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
export const arr = (v) => (Array.isArray(v) ? v : []);
export const str = (v) =>
  typeof v === 'string' ? v.trim() : typeof v === 'number' || typeof v === 'boolean' ? String(v) : '';
export const num = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return null;
};
/** true / false / null (unknown). */
const tri = (v) => (v === true ? true : v === false ? false : null);
const strList = (v) => (typeof v === 'string' ? [v] : arr(v)).map(str).filter(Boolean);
const date = (v) => str(v);
/** A number when numeric, else the trimmed text, else null. */
const numOrText = (v) => num(v) ?? (str(v) || null);

const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;
export const isSafeSlug = (s) => typeof s === 'string' && SLUG_RE.test(s);

function money(v, fallbackCurrency = '') {
  if (typeof v === 'number') return Number.isFinite(v) ? { amount: v, currency: fallbackCurrency } : null;
  if (!isObj(v)) return null;
  const amount = num(v.amount);
  if (amount === null) return null;
  return { amount, currency: str(v.currency) || fallbackCurrency };
}

function evidence(v) {
  return arr(v)
    .map((e) => {
      if (typeof e === 'string') return { claim: '', source: e.trim(), accessed: '' };
      if (!isObj(e)) return null;
      return { claim: str(e.claim), source: str(e.source ?? e.url), accessed: date(e.accessed) };
    })
    .filter((e) => e && (e.claim || e.source));
}

export const SCORE_KEYS = [
  ['demand', 'Demand'],
  ['competition', 'Competition (5 = low)'],
  ['margin', 'Margin'],
  ['organic_marketing', 'Organic marketing'],
  ['shipping_feasibility', 'Shipping feasibility'],
  ['risk', 'Risk (5 = low)'],
  ['longevity', 'Longevity'],
];

function scores(v) {
  const o = isObj(v) ? v : {};
  const out = {};
  for (const [k] of SCORE_KEYS) out[k] = num(o[k]);
  return out;
}

// ---------------------------------------------------------------- file access

const cache = new Map();

/**
 * Read a JSON file relative to DATA_DIR.
 * Returns { file, state: 'ok'|'missing'|'empty'|'invalid'|'unreadable', data, error }.
 */
export function readJson(relPath) {
  if (cache.has(relPath)) return cache.get(relPath);
  const abs = path.join(ENV.dataDir, relPath);
  let result;
  try {
    const text = fs.readFileSync(abs, 'utf8').replace(/^﻿/, '');
    if (!text.trim()) {
      result = { state: 'empty', data: null };
    } else {
      try {
        result = { state: 'ok', data: JSON.parse(text) };
      } catch (e) {
        result = { state: 'invalid', data: null, error: String(e.message || e).slice(0, 200) };
      }
    }
  } catch (e) {
    result = { state: e && e.code === 'ENOENT' ? 'missing' : 'unreadable', data: null };
  }
  result.file = relPath.replace(/\\/g, '/');
  cache.set(relPath, result);
  return result;
}

/** *.json file names in a DATA_DIR subfolder, sorted. [] when the folder is missing. */
export function listJson(dirRel) {
  const key = `dir:${dirRel}`;
  if (cache.has(key)) return cache.get(key);
  let names = [];
  try {
    names = fs
      .readdirSync(path.join(ENV.dataDir, dirRel), { withFileTypes: true })
      .filter((d) => d.isFile() && d.name.toLowerCase().endsWith('.json'))
      .map((d) => d.name)
      .sort();
  } catch {
    names = [];
  }
  cache.set(key, names);
  return names;
}

function topLevel(relPath, key) {
  const res = readJson(relPath);
  const root = isObj(res.data) ? res.data : {};
  // Accept either { key: [...] } or a bare array.
  const list = Array.isArray(res.data) ? res.data : arr(root[key]);
  return { res, root, list: list.filter(isObj), updated: date(root.updated) };
}

function memo(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}

// ---------------------------------------------------------------- loaders

function policies(v) {
  if (!isObj(v)) return null;
  const p = {
    ships_to: strList(v.ships_to),
    ships_from: str(v.ships_from),
    processing_days: str(v.processing_days),
    delivery_days: str(v.delivery_days),
    shipping_fee: money(v.shipping_fee),
    free_shipping_from: money(v.free_shipping_from),
    duties: str(v.duties),
    returns_window_days: num(v.returns_window_days),
    return_shipping_paid_by: str(v.return_shipping_paid_by),
    refund_days: num(v.refund_days),
  };
  const any = Object.values(p).some((x) => (Array.isArray(x) ? x.length : x !== null && x !== ''));
  return any ? p : null;
}

export function loadStores() {
  return memo('stores', () => {
    const { res, list, updated } = topLevel('stores.json', 'stores');
    const seen = new Set();
    const items = list.map((s) => {
      const slug = str(s.slug);
      const checkout = isObj(s.checkout) ? s.checkout : {};
      const analytics = isObj(s.analytics) ? s.analytics : {};
      const safe = isSafeSlug(slug) && !seen.has(slug);
      if (safe) seen.add(slug);
      return {
        slug,
        hasPage: safe,
        name: str(s.name) || slug || 'Unnamed store',
        niche: str(s.niche),
        status: str(s.status) || 'unknown',
        tagline: str(s.tagline),
        markets: strList(s.markets),
        currency: str(s.currency),
        languages: strList(s.languages),
        path: str(s.path),
        url: str(s.url),
        checkout: {
          provider: str(checkout.provider) || 'none',
          status: str(checkout.status),
          test_mode: checkout.test_mode === true || checkout.sandbox === true,
          notes: str(checkout.notes),
        },
        analytics: { provider: str(analytics.provider) || 'none', status: str(analytics.status), notes: str(analytics.notes) },
        policies: policies(s.policies),
        contact_form: isObj(s.contact) ? str(s.contact.form_provider) : '',
        created: date(s.created),
        notes: str(s.notes),
      };
    });
    return { items, updated, source: res };
  });
}

export function loadNiches() {
  return memo('niches', () => {
    const { res, list, updated } = topLevel('niches.json', 'niches');
    const items = list.map((n) => ({
      id: str(n.id),
      name: str(n.name) || str(n.id) || 'Unnamed niche',
      status: str(n.status) || 'unknown',
      summary: str(n.summary),
      target_markets: strList(n.target_markets),
      audience: str(n.audience),
      scores: scores(n.scores),
      score_total: num(n.score_total),
      evidence: evidence(n.evidence),
      risks: strList(n.risks),
      decision_notes: str(n.decision_notes),
    }));
    return { items, updated, source: res };
  });
}

function offer(o) {
  return {
    supplier: str(o.supplier),
    url: str(o.url),
    price: num(o.price),
    currency: str(o.currency),
    shipping_cost: num(o.shipping_cost),
    shipping_days: str(o.shipping_days),
    ships_to: strList(o.ships_to),
    rating: num(o.rating),
    orders: numOrText(o.orders),
    checked: date(o.checked),
    notes: str(o.notes),
  };
}

export function loadProducts() {
  return memo('products', () => {
    const { res, list, updated } = topLevel('products.json', 'products');
    const items = list.map((p) => {
      const cost = isObj(p.est_unit_cost) ? p.est_unit_cost : {};
      return {
        id: str(p.id),
        name: str(p.name) || str(p.id) || 'Unnamed product',
        niche: str(p.niche),
        store: str(p.store),
        status: str(p.status) || 'unknown',
        summary: str(p.summary),
        why: str(p.why),
        target_price: money(p.target_price, 'CHF'),
        est_unit_cost: {
          product: num(cost.product),
          shipping: num(cost.shipping),
          currency: str(cost.currency),
          basis: str(cost.basis),
        },
        est_gross_margin_pct: num(p.est_gross_margin_pct),
        scores: scores(p.scores),
        evidence: evidence(p.evidence),
        risks: strList(p.risks),
        supplier_offers: arr(p.supplier_offers).filter(isObj).map(offer),
        rejection_reason: str(p.rejection_reason),
      };
    });
    return { items, updated, source: res };
  });
}

export function loadSuppliers() {
  return memo('suppliers', () => {
    const { res, list, updated } = topLevel('suppliers.json', 'suppliers');
    const items = list.map((s) => {
      const api = isObj(s.api) ? s.api : {};
      return {
        id: str(s.id),
        name: str(s.name) || str(s.id) || 'Unnamed supplier',
        type: str(s.type),
        url: str(s.url),
        cost_model: str(s.cost_model),
        free_to_use: tri(s.free_to_use),
        card_required: tri(s.card_required),
        min_age: numOrText(s.min_age),
        account_needed_for: strList(s.account_needed_for),
        api: { available: tri(api.available), free: tri(api.free), notes: str(api.notes) },
        ships_to_ch: tri(s.ships_to_ch),
        typical_days_to_ch: str(s.typical_days_to_ch),
        tracking: str(s.tracking),
        returns: str(s.returns),
        reliability_notes: str(s.reliability_notes),
        risks: strList(s.risks),
        verdict: str(s.verdict) || 'unrated',
        evidence: evidence(s.evidence),
      };
    });
    return { items, updated, source: res };
  });
}

export function loadTasks() {
  return memo('tasks', () => {
    const { res, list, updated } = topLevel('tasks.json', 'tasks');
    const items = list.map((t) => ({
      id: str(t.id),
      title: str(t.title) || str(t.id) || 'Untitled task',
      area: str(t.area) || 'other',
      status: str(t.status) || 'open',
      requires_human: t.requires_human === true,
      // `requires_authorization` replaced `requires_adult`; read the old name as a fallback.
      requires_authorization:
        t.requires_authorization === true || (t.requires_authorization === undefined && t.requires_adult === true),
      why: str(t.why),
      how: str(t.how),
      blocks: strList(t.blocks),
    }));
    return { items, updated, source: res };
  });
}

export const isOpenTask = (t) => t.status !== 'done';

function image(i) {
  if (typeof i === 'string') return { src: i, alt: '', kind: '', credit: '', license: '', source: '' };
  return { src: str(i.src), alt: str(i.alt), kind: str(i.kind), credit: str(i.credit), license: str(i.license), source: str(i.source) };
}

export function loadCatalog(slug) {
  return memo(`catalog:${slug}`, () => {
    if (!isSafeSlug(slug)) return { items: [], updated: '', source: { state: 'missing', file: 'catalog/?' } };
    const { res, root, list, updated } = topLevel(`catalog/${slug}.json`, 'items');
    const items = list.map((c) => {
      const ship = isObj(c.shipping) ? c.shipping : {};
      return {
        id: str(c.id),
        research_id: str(c.research_id),
        status: str(c.status) || 'draft',
        title: str(c.title) || str(c.id) || 'Untitled item',
        subtitle: str(c.subtitle),
        price: money(c.price),
        compare_at: money(c.compare_at),
        summary: str(c.summary),
        variants: arr(c.variants).filter(isObj).map((v) => ({ id: str(v.id), label: str(v.label), price: money(v.price) })),
        images: arr(c.images).filter((i) => isObj(i) || typeof i === 'string').map(image),
        shipping: { estimate_days: str(ship.estimate_days), ships_from: str(ship.ships_from), basis: str(ship.basis) },
        tags: strList(c.tags),
      };
    });
    return { items, updated, demo: root.demo === true, source: res };
  });
}

function scriptBeat(b) {
  return { t: num(b.t), dur: num(b.dur), text: str(b.text), visual: str(b.visual) };
}

function asset(v) {
  if (!v) return null;
  if (typeof v === 'string') return { ref: v.trim(), label: '' };
  if (isObj(v)) {
    const ref = str(v.url ?? v.src ?? v.path ?? v.file);
    return ref ? { ref, label: str(v.label ?? v.kind) } : null;
  }
  return null;
}

/** Measured post metrics: numbers only, plus when and how they were captured. */
function conceptMetrics(v) {
  if (!isObj(v)) return null;
  const values = Object.entries(v)
    .filter(([k, x]) => typeof x === 'number' && Number.isFinite(x) && k !== 'captured_at')
    .map(([k, x]) => [k, x]);
  if (!values.length) return null;
  return { values, captured_at: str(v.captured_at), source: str(v.source) };
}

/** All concepts from every data/content/*.json file. */
export function loadContent() {
  return memo('content', () => {
    const files = listJson('content');
    const sources = [];
    const items = [];
    for (const name of files) {
      const { res, root, list, updated } = topLevel(`content/${name}`, 'concepts');
      const store = str(root.store) || name.replace(/\.json$/i, '');
      sources.push({ ...res, store, updated, count: list.length });
      for (const c of list) {
        items.push({
          store,
          id: str(c.id),
          catalog_item: str(c.catalog_item),
          platform: str(c.platform) || 'unspecified',
          format: str(c.format),
          hook: str(c.hook),
          angle: str(c.angle),
          script: arr(c.script).filter(isObj).map(scriptBeat),
          caption: str(c.caption),
          hashtags: strList(c.hashtags),
          cta_url: str(c.cta_url),
          sound_note: str(c.sound_note),
          status: str(c.status) || 'idea',
          lang: str(c.lang),
          asset: asset(c.asset),
          posted: typeof c.posted === 'string' ? c.posted : c.posted ? 'yes' : '',
          metrics: conceptMetrics(c.metrics),
          variant_of: str(c.variant_of),
        });
      }
    }
    return { items, sources };
  });
}

export function loadHealth() {
  return memo('health', () => {
    const res = readJson('metrics/health.json');
    const root = isObj(res.data) ? res.data : {};
    const results = arr(root.results)
      .filter(isObj)
      .map((r) => ({
        target: str(r.target) || 'unknown',
        url: str(r.url),
        status: num(r.status),
        ok: r.ok === true,
        ms: num(r.ms),
        error: str(r.error),
        checks: arr(r.checks)
          .filter(isObj)
          .map((c) => ({ name: str(c.name) || 'check', ok: c.ok === true, detail: str(c.detail ?? c.message) })),
      }));
    const checked_at = str(root.checked_at);
    const failing = results.filter((r) => !r.ok || r.checks.some((c) => !c.ok));
    return {
      checked_at,
      results,
      failing,
      hasData: results.length > 0,
      source: res,
    };
  });
}

/**
 * Measured analytics, if an export exists at data/metrics/analytics.json.
 * Proposed shape (tolerant):
 * { updated, source, period: { from, to },
 *   totals: { visitors, orders, revenue: {amount, currency}, est_profit: {amount, currency, basis} },
 *   stores: [{ store, visitors, orders, revenue, est_profit }] }
 * A metric is null unless a real number is present. Nothing is ever filled in.
 */
export function loadAnalytics() {
  return memo('analytics', () => {
    const res = readJson('metrics/analytics.json');
    const root = isObj(res.data) ? res.data : {};
    const period = isObj(root.period) ? { from: date(root.period.from), to: date(root.period.to) } : { from: '', to: '' };
    const read = (o) => ({
      visitors: num(o.visitors),
      orders: num(o.orders),
      revenue: money(o.revenue),
      est_profit: money(o.est_profit ?? o.estimated_profit),
      profit_basis: isObj(o.est_profit) ? str(o.est_profit.basis) : '',
    });
    const stores = arr(root.stores)
      .filter(isObj)
      .map((s) => ({ store: str(s.store ?? s.slug), ...read(s) }))
      .filter((s) => s.store);

    let totals = isObj(root.totals) ? read(root.totals) : null;
    if (!totals && stores.length) {
      // Sum per-store values only where every store reports a number (and one currency).
      const sumNum = (k) => (stores.every((s) => s[k] !== null) ? stores.reduce((a, s) => a + s[k], 0) : null);
      const sumMoney = (k) => {
        if (!stores.every((s) => s[k])) return null;
        const cur = new Set(stores.map((s) => s[k].currency));
        if (cur.size !== 1) return null;
        return { amount: stores.reduce((a, s) => a + s[k].amount, 0), currency: [...cur][0] };
      };
      totals = {
        visitors: sumNum('visitors'),
        orders: sumNum('orders'),
        revenue: sumMoney('revenue'),
        est_profit: sumMoney('est_profit'),
        profit_basis: '',
      };
    }
    const hasAny = !!totals && Object.entries(totals).some(([k, v]) => k !== 'profit_basis' && v !== null);
    return {
      totals: hasAny ? totals : null,
      stores,
      period,
      provider: str(root.source ?? root.provider),
      updated: date(root.updated) || str(root.captured_at) || str(root.checked_at),
      source: res,
    };
  });
}

/** Overview of every data file this dashboard reads, for the System page. */
export function dataSources() {
  const rows = [];
  const add = (res, records, updated) =>
    rows.push({ file: res.file, state: res.state, error: res.error || '', records, updated: updated || '' });
  const s = loadStores();
  add(s.source, s.items.length, s.updated);
  const t = loadTasks();
  add(t.source, t.items.length, t.updated);
  const n = loadNiches();
  add(n.source, n.items.length, n.updated);
  const p = loadProducts();
  add(p.source, p.items.length, p.updated);
  const sup = loadSuppliers();
  add(sup.source, sup.items.length, sup.updated);
  const h = loadHealth();
  add(h.source, h.results.length, h.checked_at);
  const a = loadAnalytics();
  add(a.source, a.stores.length || (a.totals ? 1 : 0), a.updated);
  for (const name of listJson('catalog')) {
    const slug = name.replace(/\.json$/i, '');
    if (!isSafeSlug(slug)) {
      // e.g. _template.json: the store template's demo fixture, not a store catalog.
      rows.push({ file: `catalog/${name}`, state: 'skipped', error: 'Not a store slug (template or fixture); not shown', records: 0, updated: '' });
      continue;
    }
    const c = loadCatalog(slug);
    add(c.source, c.items.length, c.updated);
  }
  for (const src of loadContent().sources) add(src, src.count, src.updated);
  return rows;
}

// ---------------------------------------------------------------- helpers

/** Count items by a key, returning counts for the given order plus any extra values. */
export function countBy(items, key, order = []) {
  const counts = new Map(order.map((k) => [k, 0]));
  for (const it of items) {
    const k = typeof key === 'function' ? key(it) : it[key];
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  return counts;
}

export const ORDER = {
  storeStages: ['planned', 'building', 'preview', 'live'],
  storeOff: ['paused', 'retired'],
  productStages: ['candidate', 'shortlisted', 'selected', 'listed'],
  productOff: ['rejected', 'retired'],
  nicheStatus: ['selected', 'watch', 'candidate', 'rejected'],
  contentStages: ['idea', 'scripted', 'rendered', 'ready-to-post', 'posted'],
  contentOff: ['retired'],
  taskAreas: ['infra', 'legal', 'payments', 'supplier', 'marketing', 'store', 'research'],
  taskStatus: ['blocked', 'open', 'in-progress', 'done'],
  verdicts: ['recommended', 'usable', 'avoid'],
};

/** Tone for a status value: good | warn | bad | neutral (drives icon + tint, never color alone). */
export function toneFor(kind, value) {
  const v = String(value || '').toLowerCase();
  const map = {
    store: { live: 'good', paused: 'warn' },
    product: { listed: 'good', selected: 'good', rejected: 'bad' },
    niche: { selected: 'good', rejected: 'bad' },
    catalog: { listed: 'good', hidden: 'warn' },
    content: { posted: 'good', 'ready-to-post': 'good' },
    task: { done: 'good', blocked: 'bad', 'in-progress': 'neutral' },
    verdict: { recommended: 'good', avoid: 'bad' },
  };
  return (map[kind] && map[kind][v]) || 'neutral';
}

export function nicheName(id) {
  const n = loadNiches().items.find((x) => x.id === id);
  return n ? n.name : id;
}

/** Niche name without a trailing parenthetical, for narrow columns. */
export function nicheShortName(id) {
  const full = nicheName(id);
  const short = full.replace(/\s*\([^)]*\)\s*$/, '');
  return short || full;
}

export function storeName(slug) {
  const s = loadStores().items.find((x) => x.slug === slug);
  return s ? s.name : slug;
}

export function supplierName(id) {
  const s = loadSuppliers().items.find((x) => x.id === id);
  return s ? s.name : id;
}
