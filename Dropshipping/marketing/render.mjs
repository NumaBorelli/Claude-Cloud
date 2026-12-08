#!/usr/bin/env node
// Posting-package renderer: data/content/<slug>.json concept -> 9:16 video + thumbnail + caption + checklist + meta.
// Node built-ins plus the ffmpeg/ffprobe CLI only. No network access, no downloads.
//
// Usage:
//   node marketing/render.mjs --store <slug> [--concept <id>] [--all-scripted]
//   options: --content <file> --catalog <file> --out <dir> --assets <dir> --brand <dir>
//            --check (gates on text/assets only, no render) --keep-work --voice-cmd "<template>"
// Exit code: 0 all gates passed (warnings allowed), 1 a gate failed, 2 usage/input error.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawnSync, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..'); // Dropshipping/

// ---------- constants ----------
const W = 1080, H = 1920, FPS = 30;
const TRANS = 0.4;                 // transition length between beats (s)
const CARD_DUR = 2.5;              // end card length (s)
// TikTok UI overlaps the top ~200 px, the bottom ~480 px and the right ~120 px (our working rule, see README).
const SAFE = { x0: 60, x1: 960, y0: 200, y1: 1440 };
const LIMITS = { minDur: 8, maxDur: 60, softMaxDur: 40, maxMB: 50, maxCaptionChars: 2200,
  maxBeatChars: 100, maxCps: 22, minBeatDur: 1.2, maxLines: 4, lufsMin: -16, lufsMax: -12, tpMax: -1.0 };
const DEFAULT_FONT_HEAD = path.join(HERE, 'fonts', 'Anton-Regular.ttf');
const DEFAULT_FONT_BODY = path.join(HERE, 'fonts', 'Lato-Bold.ttf');
// Opacity of the box behind body (non-hook) captions; a brand overrides it with tokens.json video.captionBoxAlpha.
export const DEFAULT_CAPTION_BOX_ALPHA = 0.58;
const HOOK_BOX_ALPHA = 0.92;

// ---------- small utils ----------
const sha256 = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
const exists = (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } };
const isDir = (f) => { try { return fs.statSync(f).isDirectory(); } catch { return false; } };
const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');
const log = (...a) => console.log(...a);

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, ...opts });
  if (r.error) throw new Error(`${cmd} failed to start: ${r.error.message}`);
  return r;
}
function ffmpeg(args, cwd) {
  const r = run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { cwd });
  if (r.status !== 0) throw new Error(`ffmpeg exited ${r.status}: ${(r.stderr || '').trim().split('\n').slice(-6).join(' | ')}`);
  return r;
}

function parseArgs(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { o._.push(a); continue; }
    const k = a.slice(2);
    if (['all-scripted', 'check', 'keep-work', 'help'].includes(k)) o[k] = true;
    else o[k] = argv[++i];
  }
  return o;
}

// ---------- TTF metrics (text measuring without a browser) ----------
export function loadFontMetrics(file) {
  const fallback = { measure: (s, size) => [...s].length * size * 0.55, has: () => true, lineH: (size) => size * 1.3, ok: false };
  try {
    const b = fs.readFileSync(file);
    const nt = b.readUInt16BE(4);
    const tab = {};
    for (let i = 0; i < nt; i++) { const o = 12 + i * 16; tab[b.toString('latin1', o, o + 4)] = { off: b.readUInt32BE(o + 8), len: b.readUInt32BE(o + 12) }; }
    const upm = b.readUInt16BE(tab.head.off + 18);
    const asc = b.readInt16BE(tab.hhea.off + 4), desc = b.readInt16BE(tab.hhea.off + 6);
    const nHM = b.readUInt16BE(tab.hhea.off + 34);
    const adv = (gid) => b.readUInt16BE(tab.hmtx.off + 4 * Math.min(gid, nHM - 1));
    // cmap: prefer format 12 (full unicode) else format 4 (BMP)
    const cm = tab.cmap.off, nsub = b.readUInt16BE(cm + 2);
    let f4 = null, f12 = null;
    for (let i = 0; i < nsub; i++) {
      const pid = b.readUInt16BE(cm + 4 + i * 8), eid = b.readUInt16BE(cm + 6 + i * 8), off = cm + b.readUInt32BE(cm + 8 + i * 8);
      const fmt = b.readUInt16BE(off);
      if (fmt === 12 && (pid === 3 || pid === 0)) f12 = off;
      if (fmt === 4 && (pid === 3 || pid === 0) && !f4) f4 = off;
      void eid;
    }
    const glyph = (cp) => {
      if (f12 !== null) {
        const n = b.readUInt32BE(f12 + 12);
        for (let g = 0; g < n; g++) {
          const o = f12 + 16 + g * 12, s = b.readUInt32BE(o), e = b.readUInt32BE(o + 4), gs = b.readUInt32BE(o + 8);
          if (cp >= s && cp <= e) return gs + (cp - s);
        }
        return 0;
      }
      if (f4 !== null && cp <= 0xffff) {
        const segX2 = b.readUInt16BE(f4 + 6), seg = segX2 / 2;
        const endO = f4 + 14, startO = endO + segX2 + 2, deltaO = startO + segX2, rangeO = deltaO + segX2;
        for (let s = 0; s < seg; s++) {
          const end = b.readUInt16BE(endO + 2 * s);
          if (cp > end) continue;
          const start = b.readUInt16BE(startO + 2 * s);
          if (cp < start) return 0;
          const delta = b.readInt16BE(deltaO + 2 * s), ro = b.readUInt16BE(rangeO + 2 * s);
          if (ro === 0) return (cp + delta) & 0xffff;
          const g = b.readUInt16BE(rangeO + 2 * s + ro + 2 * (cp - start));
          return g === 0 ? 0 : (g + delta) & 0xffff;
        }
      }
      return 0;
    };
    const cache = new Map();
    const g = (ch) => { const cp = ch.codePointAt(0); if (!cache.has(cp)) cache.set(cp, glyph(cp)); return cache.get(cp); };
    return {
      ok: true,
      has: (ch) => ch === '\n' || g(ch) !== 0,
      measure: (s, size) => { let w = 0; for (const ch of s) w += adv(g(ch)); return (w / upm) * size; },
      lineH: (size) => ((asc - desc) / upm) * size,
    };
  } catch { return fallback; }
}

// ---------- brand ----------
function hexOk(v) { return typeof v === 'string' && /^#?[0-9a-fA-F]{6}$/.test(v.trim()); }
const normHex = (v) => '#' + v.trim().replace('#', '').toLowerCase();
function findColor(obj, keyRe, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 6) return null;
  for (const [k, v] of Object.entries(obj)) {
    if (keyRe.test(k)) {
      if (hexOk(v)) return normHex(v);
      if (v && typeof v === 'object') {
        for (const kk of ['value', '$value', 'hex', 'DEFAULT', 'default', '500']) if (hexOk(v[kk])) return normHex(v[kk]);
      }
    }
  }
  for (const v of Object.values(obj)) { const r = findColor(v, keyRe, depth + 1); if (r) return r; }
  return null;
}
function lum(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const readableOn = (bg) => (lum(bg) > 0.4 ? '#111111' : '#ffffff');

export function loadBrand(slug, storeInfo, brandOpt, notes) {
  const cands = [];
  if (brandOpt) cands.push(path.resolve(brandOpt));
  for (const id of [slug, storeInfo?.niche, storeInfo?.niche_id, storeInfo?.brand, storeInfo?.brand_id].filter(Boolean)) cands.push(path.join(ROOT, 'brands', id));
  const dir = cands.find(isDir) || null;
  const brand = { dir, name: storeInfo?.name || storeInfo?.title || slug, accent: '#f2b705', bg: '#14213d', text: '#ffffff',
    fontHead: DEFAULT_FONT_HEAD, fontBody: DEFAULT_FONT_BODY, logo: null, logoMark: null, hookBox: null, hookText: null, captionBox: null, captionText: null, captionBoxAlpha: DEFAULT_CAPTION_BOX_ALPHA, cardBg: null, cardText: null, cardAccent: null, fontLicense: 'SIL OFL 1.1 (Anton, Lato; see marketing/fonts)', fromBrandKit: false };
  if (!dir) { notes.push('No brands/<id>/ directory found; using the neutral default look.'); return brand; }
  brand.fromBrandKit = true;
  const tf = path.join(dir, 'tokens.json');
  if (exists(tf)) {
    try {
      const t = readJson(tf);
      brand.accent = findColor(t, /^(accent|primary|brand|highlight|cta)$/i) || brand.accent;
      brand.bg = findColor(t, /^(background|bg|surface|dark|secondary|ink)$/i) || brand.bg;
      brand.text = findColor(t, /^(text|foreground|fg|on-?background|on-?dark|light)$/i) || readableOn(brand.bg);
      brand.name = t.name || t.brand || t.title || brand.name;
      const vt = t.video || {};
      for (const [k, key] of [['hookBox', 'hookBox'], ['hookText', 'hookText'], ['captionBox', 'captionBox'], ['captionText', 'captionText'], ['cardBg', 'endCardBackground'], ['cardText', 'endCardText'], ['cardAccent', 'endCardAccent']]) if (hexOk(vt[key])) brand[k] = normHex(vt[key]);
      if (vt.captionBoxAlpha !== undefined) {
        const a = vt.captionBoxAlpha;
        if (typeof a === 'number' && a >= 0 && a <= 1) brand.captionBoxAlpha = a;
        else notes.push(`tokens.json video.captionBoxAlpha must be a number from 0 to 1 (got ${JSON.stringify(a)}); ${DEFAULT_CAPTION_BOX_ALPHA} used.`);
      }
      brand.tokenVideo = vt;
    } catch (e) { notes.push(`brands/${path.basename(dir)}/tokens.json unreadable (${e.message}); default colours used.`); }
  } else notes.push('Brand kit has no tokens.json; default colours used.');
  const fd = path.join(dir, 'fonts');
  if (isDir(fd)) {
    const fonts = fs.readdirSync(fd).filter((f) => /.(ttf|otf)$/i.test(f)).sort().map((f) => path.join(fd, f));
    const tv = brand.tokenVideo || {};
    const fromTok = (v) => { if (!v) return null; const p = path.resolve(dir, v); if (exists(p)) return p; notes.push(`tokens.json video font "${v}" not found; falling back to filename guessing.`); return null; };
    const tokHead = fromTok(tv.fontHeadFile), tokBody = fromTok(tv.fontBodyFile);
    if (fonts.length || tokHead || tokBody) {
      const head = tokHead || fonts.find((f) => /(display|head|black|extrabold|bold)/i.test(path.basename(f))) || fonts[0] || DEFAULT_FONT_HEAD;
      const body = tokBody || fonts.find((f) => /(regular|text|body|medium)/i.test(path.basename(f))) || fonts.find((f) => f !== head) || head;
      brand.fontHead = head; brand.fontBody = body;
      brand.fontLicense = `see ${rel(fd)} (licence files next to the fonts)`;
      for (const f of [head, body]) if (/\[.*\]/.test(path.basename(f))) notes.push(`${path.basename(f)} is a variable font; ffmpeg uses its default instance.`);
    } else notes.push('brands/<id>/fonts has no .ttf/.otf (woff2 is not supported by ffmpeg); bundled fonts used.');
  } else notes.push('Brand kit has no fonts/ directory; bundled OFL fonts used.');
  const tv2 = brand.tokenVideo || {};
  const pick = (names) => names.map((n) => path.join(dir, n)).find(exists) || null;
  brand.logo = pick([tv2.logoFile, 'logo.png'].filter(Boolean));
  brand.logoMark = pick([tv2.logoMarkFile, 'logo-mark.png'].filter(Boolean));
  if (!brand.logo && exists(path.join(dir, 'logo.svg'))) notes.push('logo.svg found but ffmpeg cannot rasterise SVG here; end card uses the wordmark text. Provide logo.png to show the logo.');
  return brand;
}

// ---------- asset resolution ----------
function assetRoots(slug, catalogFile, contentFile, assetsDir) {
  return [assetsDir, path.dirname(catalogFile), path.dirname(contentFile), path.join(ROOT, 'stores', slug, 'public'), path.join(ROOT, 'stores', slug),
    path.join(ROOT, 'marketing', 'assets'), ROOT, process.cwd()].filter(Boolean);
}
function resolveFile(src, roots) {
  if (!src) return null;
  if (path.isAbsolute(src) && exists(src)) return src;
  const clean = src.replace(/^\/+/, '');
  for (const r of roots) { const p = path.resolve(r, clean); if (exists(p)) return p; }
  return null;
}
const IMG_RE = /\.(jpe?g|png|webp|bmp|gif|tiff?)$/i, VID_RE = /\.(mp4|mov|m4v|webm|mkv)$/i;

function listedAssets(catalog, concept, roots) {
  // Registry of every asset we are allowed to use, with its rights metadata.
  const reg = [];
  for (const it of catalog.items || []) {
    (it.images || []).forEach((im, idx) => reg.push({ item: it.id, idx, id: im.id || `${it.id}#${idx + 1}`, meta: im, file: resolveFile(im.src, roots), src: im.src, listed: true }));
  }
  for (const im of concept.visual_assets || []) reg.push({ item: concept.catalog_item, idx: 0, id: im.id || im.src, meta: im, file: resolveFile(im.src, roots), src: im.src, listed: true });
  return reg;
}

function resolveVisual(visual, beatIdx, reg, item, roots) {
  const v = (visual || '').trim();
  const itemAssets = reg.filter((a) => a.item === item?.id && IMG_RE.test(a.src || ''));
  const mk = (a, type) => ({ type, ...a });
  if (/^backdrop(:|$)/i.test(v)) return { type: 'solid', color: hexOk(v.split(':')[1] || '') ? normHex(v.split(':')[1]) : null, ref: v };
  if (/^clip:/i.test(v)) {
    const p = v.slice(5).trim();
    const hit = reg.find((a) => a.src === p || a.id === p);
    const file = hit?.file || resolveFile(p, roots);
    return { type: 'video', ref: v, file, src: p, meta: hit?.meta, listed: !!hit };
  }
  if (!v || /^(product|item)$/i.test(v)) {
    const a = itemAssets[beatIdx % Math.max(itemAssets.length, 1)];
    return a ? mk({ ...a, ref: v || '(auto)' }, 'image') : { type: 'missing', ref: v || '(auto)', reason: 'catalog item has no usable raster images' };
  }
  const idm = v.replace(/^(image|catalog|file):/i, '');
  let hit = reg.find((a) => a.id === idm || a.src === idm);
  if (!hit) { const [iid, n] = idm.split('#'); const list = reg.filter((a) => a.item === iid && IMG_RE.test(a.src || '')); if (list.length) hit = list[(n ? +n - 1 : 0) % list.length]; }
  if (hit) return VID_RE.test(hit.src || '') ? mk({ ...hit, ref: v }, 'video') : mk({ ...hit, ref: v }, 'image');
  const file = resolveFile(idm, roots);
  if (file && (IMG_RE.test(file) || VID_RE.test(file))) return { type: VID_RE.test(file) ? 'video' : 'image', ref: v, file, src: idm, listed: false };
  return { type: 'missing', ref: v, reason: 'no catalog image, clip or file matches this visual' };
}

// ---------- text layout ----------
// No-break spaces (U+00A0, U+2007 figure space, U+202F narrow no-break space) join words into one unit:
// a line never breaks there. Once the lines are set they are drawn as plain spaces, so a font without
// a no-break-space glyph shows no missing-glyph box.
const NOBREAK = /[   ]/g;
const BREAKABLE_SPACE = /[^\S   ]+/;
const plainSpaces = (s) => s.replace(NOBREAK, ' ');
export function wrap(text, fm, size, maxW) {
  const lines = [];
  for (const para of String(text).split('\n')) {
    let cur = '';
    for (const unit of para.split(BREAKABLE_SPACE).filter(Boolean).map(plainSpaces)) {
      const t = cur ? cur + ' ' + unit : unit;
      if (fm.measure(t, size) <= maxW || !cur) cur = t; else { lines.push(cur); cur = unit; }
    }
    if (cur) lines.push(cur);
  }
  return lines;
}
function layoutBlock(text, fm, startSize, centerY) {
  const PAD = 30, MAXW = SAFE.x1 - SAFE.x0 - 2 * PAD;
  let size = startSize, lines;
  for (;;) {
    lines = wrap(text, fm, size, MAXW);
    const widest = Math.max(0, ...lines.map((l) => fm.measure(l, size)));
    if ((lines.length <= LIMITS.maxLines && widest <= MAXW) || size <= 52) break;
    size -= 4;
  }
  const step = fm.lineH(size) * 0.82;
  const bodyH = step * lines.length;
  const widest = Math.max(0, ...lines.map((l) => fm.measure(l, size)));
  const cx = (SAFE.x0 + SAFE.x1) / 2;
  const box = { x: Math.round(cx - widest / 2 - PAD), w: Math.round(widest + 2 * PAD), y: Math.round(centerY - bodyH / 2 - PAD * 0.7), h: Math.round(bodyH + PAD * 1.8) };
  const textTop = box.y + PAD * 0.7 - fm.lineH(size) * 0.09; // trims the empty ascent gap of the line box
  return { lines, size, step, cx, box, textTop, widest, tooWide: widest > MAXW, tooManyLines: lines.length > LIMITS.maxLines };
}
const inSafe = (b) => b.x >= SAFE.x0 && b.x + b.w <= SAFE.x1 && b.y >= SAFE.y0 && b.y + b.h <= SAFE.y1;

// ---------- claims ----------
const FORBIDDEN = [
  [/nur heute|only today|today only|nur jetzt/i, 'fake urgency'],
  [/nur noch\b|letzte chance|last chance|only \d+ left|fast ausverkauft|almost gone|selling fast|solange vorrat|while stocks last|ausverkauft|sold out/i, 'fake scarcity'],
  [/limited (time|offer|edition)|zeitlich begrenzt|begrenzte auflage|hurry|act now|beeil dich/i, 'urgency / scarcity claim'],
  [/\bbestseller\b|meistverkauft|best[- ]?selling|#1\b|nummer 1|bestes .* der welt/i, 'unproven superlative (needs evidence)'],
  [/\bheil(t|ung|en)\b|\bcures?\b|therap|schmerz|pain relief|lindert|\bkrebs\b|\bcancer\b|abnehm|weight loss|anti-?aging|klinisch|clinically|medizinisch|diagnos|angstst|\banxiety\b|depression|schlafst[oö]rung|insomnia|entgift|detox/i, 'health claim'],
  [/garantiert|guaranteed|100 ?% (sicher|safe|wirksam)|wissenschaftlich bewiesen|scientifically proven/i, 'guarantee / proof claim'],
];
const FREE_RE = /\bgratis\b|\bkostenlos\b|\bfree\b|\bumsonst\b|\bgeschenkt\b/i;
function checkClaims(texts, concept, item) {
  const hits = [];
  for (const { where, text } of texts) {
    for (const [re, why] of FORBIDDEN) { const m = text.match(re); if (m) hits.push(`${where}: "${m[0]}" (${why})`); }
    const f = text.match(FREE_RE);
    if (f && !concept.free_claim_ok) hits.push(`${where}: "${f[0]}" (free claim; allowed only with "free_claim_ok": true on the concept when it is true)`);
    const prices = text.matchAll(/(?:CHF|EUR|€|Fr\.?)\s?(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s?(?:CHF|EUR|€|Fr\.?)/gi);
    for (const p of prices) {
      const val = parseFloat((p[1] || p[2]).replace(',', '.'));
      const ok = item?.price?.amount != null && Math.abs(val - item.price.amount) < 0.005;
      if (!ok) hits.push(`${where}: price "${p[0]}" does not equal the catalog price (${item?.price?.amount ?? 'n/a'})`);
    }
  }
  return hits;
}

// ---------- URL / caption ----------
const HTTP_URL = /^https?:$/;
/** data/stores.json `url` of the store, only once its status is "live" and the url is absolute http(s); else null. */
function liveStoreUrl(storeInfo) {
  if (storeInfo?.status !== 'live' || !storeInfo.url) return null;
  try { const u = new URL(String(storeInfo.url)); return HTTP_URL.test(u.protocol) ? u : null; } catch { return null; }
}
/**
 * Where the concept's cta_url points. An absolute http(s) URL is used as is. A relative one (e.g.
 * "products/hoehenlinien-saentis/") is resolved against the store's live URL from data/stores.json;
 * a leading "/" still means the store root, not the host root.
 * @returns {{url: URL|null, kind: 'absolute'|'resolved'|'relative-not-live'|'missing'|'invalid', raw: string}}
 */
export function resolveCtaUrl(ctaUrl, storeInfo) {
  const raw = String(ctaUrl ?? '').trim();
  if (!raw) return { url: null, kind: 'missing', raw };
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) {
    try { const u = new URL(raw); return HTTP_URL.test(u.protocol) ? { url: u, kind: 'absolute', raw } : { url: null, kind: 'invalid', raw }; } catch { return { url: null, kind: 'invalid', raw }; }
  }
  const base = liveStoreUrl(storeInfo);
  if (!base) return { url: null, kind: 'relative-not-live', raw };
  if (!base.pathname.endsWith('/')) base.pathname += '/';
  base.search = ''; base.hash = '';
  try { return { url: new URL(raw.replace(/^\/+/, ''), base), kind: 'resolved', raw }; } catch { return { url: null, kind: 'invalid', raw }; }
}
/** The tracked link for caption.txt and the checklist: resolveCtaUrl() plus UTM parameters (url is null when there is no link). */
export function buildUrl(concept, storeInfo) {
  const link = resolveCtaUrl(concept.cta_url, storeInfo);
  if (!link.url) return { ...link, url: null };
  const u = link.url;
  u.searchParams.set('utm_source', 'tiktok'); u.searchParams.set('utm_medium', 'organic'); u.searchParams.set('utm_campaign', concept.id);
  if (concept.hook_variant) u.searchParams.set('utm_content', String(concept.hook_variant));
  return { ...link, url: u.toString() };
}
const LINK_LATER_DE = 'Link folgt, sobald der Shop live ist';
const hashtagsOf = (c) => (c.hashtags || []).map((h) => '#' + String(h).replace(/^#+/, '').replace(/\s+/g, ''));

// ---------- ffmpeg building blocks ----------
function zoomExpr(style, n) {
  const N = Math.max(n, 2);
  switch (style % 4) {
    case 0: return { z: `1+0.12*on/${N}`, x: `(iw-iw/zoom)/2`, y: `(ih-ih/zoom)/2` };
    case 1: return { z: `1.12-0.12*on/${N}`, x: `(iw-iw/zoom)/2`, y: `(ih-ih/zoom)/2` };
    case 2: return { z: `1.10`, x: `(iw-iw/zoom)*on/${N}`, y: `(ih-ih/zoom)/2` };
    default: return { z: `1.10`, x: `(iw-iw/zoom)*(1-on/${N})`, y: `(ih-ih/zoom)/2` };
  }
}
const col = (hex) => '0x' + hex.replace('#', '');

function textFilters(layout, files, fontFile, textColor, boxColor, boxAlpha, startAlphaRamp) {
  const f = [];
  f.push(`drawbox=x=${layout.box.x}:y=${layout.box.y}:w=${layout.box.w}:h=${layout.box.h}:color=${col(boxColor)}@${boxAlpha}:t=fill`);
  layout.lines.forEach((line, i) => {
    const y = Math.round(layout.textTop + i * layout.step);
    f.push(`drawtext=expansion=none:fontfile=${fontFile}:textfile=${files[i]}:fontsize=${Math.round(layout.size)}:fontcolor=${col(textColor)}:` +
      `x=${Math.round(layout.cx)}-text_w/2:y=${y}:shadowcolor=black@0.35:shadowx=2:shadowy=2:alpha='min(1\\,t/${startAlphaRamp})'`);
  });
  return f.join(',');
}

// ---------- per-concept render ----------
async function renderConcept(ctx, concept) {
  const { slug, catalog, brand, roots, outRoot, opts, ffmpegVersion } = ctx;
  const id = concept.id;
  const outDir = path.join(outRoot, slug, id);
  fs.mkdirSync(outDir, { recursive: true });
  const work = path.join(outDir, '.work');
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });
  const gates = [];
  const gate = (name, ok, detail = '', severity = 'fail') => { gates.push({ name, ok: !!ok, severity: ok ? 'pass' : severity, detail }); };
  const t0 = Date.now();

  const item = (catalog.items || []).find((i) => i.id === concept.catalog_item) || null;
  gate('concept.valid', !!id && Array.isArray(concept.script) && concept.script.length > 0 && !!item,
    !item ? `catalog item "${concept.catalog_item}" not found in catalog` : 'script[] present and catalog item found');

  const lang = concept.lang || 'de';
  const beatsIn = [...(concept.script || [])].sort((a, b) => (a.t ?? 0) - (b.t ?? 0));
  const fmHead = loadFontMetrics(brand.fontHead), fmBody = loadFontMetrics(brand.fontBody);
  const reg = listedAssets(catalog, concept, roots);

  // beats: timing, visual, text layout
  const beats = beatsIn.map((b, i) => {
    const next = beatsIn[i + 1];
    const dur = Math.max(+b.dur || 0, next ? (next.t ?? 0) - (b.t ?? 0) : 0);
    const isHook = i === 0;
    const text = String(b.text || '').trim();
    const fm = isHook ? fmHead : fmBody;
    const layout = text ? layoutBlock(text, fm, isHook ? 100 : 76, isHook ? 800 : 860) : null;
    return { i, t: b.t ?? 0, dur, text, isHook, visual: resolveVisual(b.visual, i, reg, item, roots), layout, fm };
  });
  let cursor = 0; beats.forEach((b) => { b.start = cursor; cursor += b.dur; });
  const beatsTotal = cursor;
  const total = beatsTotal + CARD_DUR;

  // --- gates: assets
  const missing = beats.filter((b) => b.visual.type === 'missing' || (b.visual.type !== 'solid' && !b.visual.file));
  gate('assets.present', missing.length === 0 && beats.length > 0, missing.length ? missing.map((b) => `beat ${b.i}: ${b.visual.reason || `file not found: ${b.visual.src}`}`).join('; ') : `${beats.length} beat visuals resolved`);
  const unreadable = beats.filter((b) => b.visual.file && /\.svg$/i.test(b.visual.file));
  gate('assets.raster', unreadable.length === 0, unreadable.length ? `SVG not supported by ffmpeg, provide JPG/PNG: ${unreadable.map((b) => b.visual.src).join(', ')}` : 'all visuals are raster/video');
  const rights = [];
  for (const b of beats) {
    const v = b.visual; if (!v.file) continue;
    if (!v.listed) { rights.push(`beat ${b.i}: ${v.src} is not listed in the catalog (or concept.visual_assets)`); continue; }
    const m = v.meta || {};
    if (!m.kind) rights.push(`beat ${b.i}: ${v.src} has no "kind"`);
    if (!(m.license || m.credit || m.source)) rights.push(`beat ${b.i}: ${v.src} has no license/credit/source`);
    if (/supplier/i.test(m.kind || '') && !m.license && !m.permission) rights.push(`beat ${b.i}: supplier image without documented permission`);
  }
  gate('assets.rights', rights.length === 0, rights.length ? rights.join('; ') : 'every image is listed with kind and licence/source');

  // --- gates: timing and text
  const hookOk = beats.length > 0 && beats[0].t <= 1.0 && beats[0].text.length > 0;
  gate('hook.first-second', hookOk, hookOk ? `hook text "${beats[0].text}" is visible from t=0` : 'first beat must start at t<=1 s and carry text');
  if (beats[0] && concept.hook && beats[0].text && beats[0].text.toLowerCase() !== String(concept.hook).trim().toLowerCase()) gate('hook.matches-concept', false, 'beat 0 text differs from concept.hook', 'warn');
  gate('duration', total >= LIMITS.minDur && total <= LIMITS.maxDur, `${total.toFixed(1)} s planned (limit ${LIMITS.minDur}-${LIMITS.maxDur} s)`);
  if (total > LIMITS.softMaxDur) gate('duration.soft', false, `over ${LIMITS.softMaxDur} s: framework suggests 8-40 s`, 'warn');
  const readBad = [];
  for (const b of beats) {
    if (!b.text) continue;
    const cps = b.text.length / b.dur;
    if (b.text.length > LIMITS.maxBeatChars) readBad.push(`beat ${b.i}: ${b.text.length} chars > ${LIMITS.maxBeatChars}`);
    if (cps > LIMITS.maxCps) readBad.push(`beat ${b.i}: ${cps.toFixed(1)} chars/s > ${LIMITS.maxCps}`);
    if (b.dur < LIMITS.minBeatDur) readBad.push(`beat ${b.i}: ${b.dur}s < ${LIMITS.minBeatDur}s`);
  }
  gate('captions.readable', readBad.length === 0, readBad.join('; ') || `all beats within ${LIMITS.maxBeatChars} chars and ${LIMITS.maxCps} chars/s`);
  const unsafe = beats.filter((b) => b.layout && (!inSafe(b.layout.box) || b.layout.tooWide || b.layout.tooManyLines));
  gate('text.safe-zone', unsafe.length === 0, unsafe.length ? `beats outside safe area ${JSON.stringify(SAFE)}: ${unsafe.map((b) => b.i).join(', ')}` : `all text boxes inside x ${SAFE.x0}-${SAFE.x1}, y ${SAFE.y0}-${SAFE.y1}`);
  const miss = new Set();
  for (const b of beats) for (const ch of plainSpaces(b.text)) if (!b.fm.has(ch)) miss.add(ch); // no-break spaces are drawn as spaces
  gate('text.glyphs', miss.size === 0, miss.size ? `font lacks glyphs: ${[...miss].join(' ')}` : 'font covers all characters');

  // --- gates: claims, caption, link
  const cardText = concept.cta_text || (lang === 'de' ? 'Link in der Bio' : 'Link in bio');
  const claimTexts = [{ where: 'hook', text: concept.hook || '' }, { where: 'caption', text: concept.caption || '' }, { where: 'cta', text: cardText },
    ...beats.map((b) => ({ where: `beat ${b.i}`, text: b.text })), ...(concept.hashtags || []).map((h) => ({ where: 'hashtag', text: String(h) }))];
  const hits = checkClaims(claimTexts, concept, item);
  gate('claims.forbidden', hits.length === 0, hits.join('; ') || 'no forbidden claims found');
  const tags = hashtagsOf(concept);
  const captionBody = String(concept.caption || '').trim();
  const link = buildUrl(concept, ctx.storeInfo);
  const url = link.url;
  const captionTxt = [captionBody, tags.join(' '), url || ''].filter(Boolean).join('\n\n') + '\n';
  gate('caption.length', captionBody.length > 0 && captionTxt.length <= LIMITS.maxCaptionChars, `${captionTxt.length} chars (max ${LIMITS.maxCaptionChars})`);
  gate('caption.hashtags', tags.length >= 3 && tags.length <= 5, `${tags.length} hashtags (framework: 3-5)`, 'warn');
  gate('link.cta-url', !!url, linkDetail(link), 'warn');

  // --- music
  let music = null;
  if (concept.music && concept.music.file) {
    const f = resolveFile(concept.music.file, [path.dirname(ctx.contentFile), ...roots]);
    if (!f) gate('music.file', false, `music file not found: ${concept.music.file} (never downloaded automatically)`);
    else if (!concept.music.license || !concept.music.url) gate('music.file', false, 'music needs url, license and accessed date for licence proof');
    else { music = { ...concept.music, abs: f }; gate('music.file', true, `${path.basename(f)} (${concept.music.license})`); }
  }

  const earlyFail = gates.some((g) => !g.ok && g.severity === 'fail');
  const meta = {
    schema: 1, rendered_at: new Date().toISOString(), store: slug, concept: id, status: 'pending',
    parameters: { width: W, height: H, fps: FPS, transition_s: TRANS, end_card_s: CARD_DUR, safe_zone: SAFE, lang, voice: concept.voice || 'none',
      hook_variant: concept.hook_variant || null, experiment_id: concept.experiment_id || null, planned_duration_s: +total.toFixed(2) },
    brand: { id: brand.dir ? path.basename(brand.dir) : null, name: brand.name, from_brand_kit: brand.fromBrandKit, accent: brand.accent, bg: brand.bg, text: brand.text,
      caption_box_alpha: brand.captionBoxAlpha,
      font_head: rel(brand.fontHead), font_body: rel(brand.fontBody), font_license: brand.fontLicense, notes: ctx.brandNotes },
    beats: beats.map((b) => ({ i: b.i, start: +b.start.toFixed(2), dur: +b.dur.toFixed(2), text: b.text, visual: b.visual.ref, file: b.visual.file ? rel(b.visual.file) : null,
      font_size: b.layout?.size ?? null, lines: b.layout?.lines ?? [], box: b.layout?.box ?? null })),
    inputs: [], audio: { mode: 'silent' }, tools: { ffmpeg: ffmpegVersion, node: process.version }, gates,
  };
  const inputs = new Map();
  const addInput = (f, role) => { if (f && exists(f)) inputs.set(f, { path: rel(f), role, sha256: sha256(f), bytes: fs.statSync(f).size }); };
  addInput(ctx.contentFile, 'content'); addInput(ctx.catalogFile, 'catalog'); addInput(brand.fontHead, 'font'); addInput(brand.fontBody, 'font');
  beats.forEach((b) => addInput(b.visual.file, 'visual')); if (music) addInput(music.abs, 'music'); if (brand.logo) addInput(brand.logo, 'logo');

  const finish = (status) => {
    meta.status = status;
    meta.inputs = [...inputs.values()];
    meta.render_seconds = +((Date.now() - t0) / 1000).toFixed(1);
    fs.writeFileSync(path.join(outDir, 'meta.json'), JSON.stringify(meta, null, 2) + '\n');
    if (!opts['keep-work']) fs.rmSync(work, { recursive: true, force: true });
    return { id, outDir, status, gates };
  };

  // caption + checklist are written even when later gates fail
  fs.writeFileSync(path.join(outDir, 'caption.txt'), captionTxt);
  fs.writeFileSync(path.join(outDir, 'checklist.md'), checklistMd({ concept, lang, music, link, brand }));
  if (earlyFail || opts.check) { if (opts.check && !earlyFail) return finish('checked'); return finish('failed'); }

  // ---------- render segments ----------
  try {
    fs.copyFileSync(brand.fontHead, path.join(work, 'head.ttf'));
    fs.copyFileSync(brand.fontBody, path.join(work, 'body.ttf'));
    const segs = [];
    for (const b of beats) {
      const L = b.dur + TRANS, N = Math.round(L * FPS);
      const seg = `seg${b.i}.mp4`;
      const args = [];
      let chain;
      const v = b.visual;
      if (v.type === 'video') {
        args.push('-stream_loop', '-1', '-t', L.toFixed(3), '-i', v.file);
        chain = `[0:v]fps=${FPS},scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,format=yuv420p[bg]`;
      } else if (v.type === 'solid') {
        args.push('-f', 'lavfi', '-t', L.toFixed(3), '-i', `color=c=${col(v.color || brand.bg)}:s=${W}x${H}:r=${FPS}`);
        chain = `[0:v]format=yuv420p[bg]`;
      } else {
        const dim = probeSize(v.file);
        const ar = dim.w / dim.h;
        const z = zoomExpr(b.i, N);
        args.push('-framerate', String(FPS), '-loop', '1', '-t', L.toFixed(3), '-i', v.file);
        if (ar >= 0.75) { // wide/square image: blurred backdrop + contained, animated product image
          const fgH = Math.min(H, Math.round(W / ar / 2) * 2);
          chain = `[0:v]split=2[a][b];[a]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=40:2,eq=brightness=-0.18:saturation=0.9[bgb];` +
            `[b]scale=${W * 2}:-2,zoompan=z='${z.z}':x='${z.x}':y='${z.y}':d=1:s=${W}x${fgH}:fps=${FPS}[fg];` +
            `[bgb][fg]overlay=(W-w)/2:(H-h)/2:format=auto,setsar=1,format=yuv420p[bg]`;
        } else { // tall image: cover crop with Ken Burns
          chain = `[0:v]scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase,crop=${W * 2}:${H * 2},zoompan=z='${z.z}':x='${z.x}':y='${z.y}':d=1:s=${W}x${H}:fps=${FPS},setsar=1,format=yuv420p[bg]`;
        }
      }
      let tail = '[bg]null[out]';
      if (b.layout) {
        const files = b.layout.lines.map((line, k) => { const fn = `t${b.i}_${k}.txt`; fs.writeFileSync(path.join(work, fn), line); return fn; });
        const hb = brand.hookBox || brand.accent, boxCol = b.isHook ? hb : (brand.captionBox || '#000000'), txtCol = b.isHook ? (brand.hookText || readableOn(hb)) : (brand.captionText || '#ffffff');
        tail = `[bg]${textFilters(b.layout, files, b.isHook ? 'head.ttf' : 'body.ttf', txtCol, boxCol, b.isHook ? HOOK_BOX_ALPHA : brand.captionBoxAlpha, b.isHook ? 0.2 : 0.3)}[out]`;
      }
      ffmpeg([...args, '-filter_complex', `${chain};${tail}`, '-map', '[out]', '-r', String(FPS), '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '16', '-pix_fmt', 'yuv420p', seg], work);
      segs.push({ file: seg, len: L });
    }
    // end card
    {
      const hostLabel = url ? new URL(url).host : '';
      const cBg = brand.cardBg || brand.bg, cText = brand.cardText || brand.text, cAcc = brand.cardAccent || brand.accent;
      // Logo policy: mark + name text, or wordmark alone, or name text alone (never wordmark + name text).
      const logoFile = brand.logoMark || brand.logo;
      const showName = !!brand.logoMark || !brand.logo;
      const logoW = brand.logoMark ? 300 : 700;
      const nameY = brand.logoMark ? 800 : 760, ctaY = brand.logoMark ? 1000 : (brand.logo ? 1000 : 980);
      const cardLines = [];
      if (showName) cardLines.push({ t: brand.name, size: 120, y: nameY, font: 'head.ttf', color: cText });
      cardLines.push({ t: cardText, size: 64, y: ctaY, font: 'body.ttf', color: cAcc });
      if (hostLabel) cardLines.push({ t: hostLabel, size: 44, y: ctaY + 110, font: 'body.ttf', color: cText });
      for (const c of cardLines) { const m = c.font === 'head.ttf' ? fmHead : fmBody; const w = m.measure(c.t, c.size); if (w > SAFE.x1 - SAFE.x0) c.size = Math.floor(c.size * (SAFE.x1 - SAFE.x0) / w) - 2; }
      const parts = [];
      cardLines.forEach((c, k) => { const fn = `card${k}.txt`; fs.writeFileSync(path.join(work, fn), c.t);
        parts.push(`drawtext=expansion=none:fontfile=${c.font}:textfile=${fn}:fontsize=${c.size}:fontcolor=${col(c.color)}:x=${Math.round((SAFE.x0 + SAFE.x1) / 2)}-text_w/2:y=${c.y}:alpha='min(1\,t/0.3)'`); });
      let cmd;
      if (logoFile) {
        const ly = showName ? 430 : 700;
        cmd = ['-f', 'lavfi', '-t', CARD_DUR.toFixed(3), '-i', `color=c=${col(cBg)}:s=${W}x${H}:r=${FPS}`, '-loop', '1', '-t', CARD_DUR.toFixed(3), '-i', logoFile,
          '-filter_complex', `[1:v]scale=${logoW}:-1[lg];[0:v][lg]overlay=(W-w)/2:${ly}:format=auto[c];[c]${parts.join(',')},format=yuv420p[out]`];
      } else {
        cmd = ['-f', 'lavfi', '-t', CARD_DUR.toFixed(3), '-i', `color=c=${col(cBg)}:s=${W}x${H}:r=${FPS}`, '-filter_complex', `[0:v]${parts.join(',')},format=yuv420p[out]`];
      }
      ffmpeg([...cmd, '-map', '[out]', '-r', String(FPS), '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '16', '-pix_fmt', 'yuv420p', 'card.mp4'], work);
      segs.push({ file: 'card.mp4', len: CARD_DUR });
    }
    // xfade chain
    const trans = ['fade', 'slideleft', 'fadeblack', 'smoothleft', 'circleopen'];
    const inArgs = segs.flatMap((s) => ['-i', s.file]);
    let f = '', last = '[0:v]', offset = 0;
    for (let k = 1; k < segs.length; k++) {
      offset += beats[k - 1].dur;
      const outL = k === segs.length - 1 ? '[vout]' : `[x${k}]`;
      f += `${last}[${k}:v]xfade=transition=${trans[(k - 1) % trans.length]}:duration=${TRANS}:offset=${offset.toFixed(3)}${outL};`;
      last = outL;
    }
    const filt = segs.length === 1 ? '[0:v]null[vout]' : f.slice(0, -1);
    ffmpeg([...inArgs, '-filter_complex', filt, '-map', '[vout]', '-r', String(FPS), '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', 'video_noaudio.mp4'], work);

    // ---------- audio ----------
    const voice = await makeVoice(ctx, concept, beats, work, lang);
    let audioFile = null;
    if (music || voice.length) {
      const aIn = [], parts = [];
      let n = 0;
      if (music) { aIn.push('-stream_loop', '-1', '-i', music.abs); parts.push(`[${n}:a]atrim=0:${total.toFixed(3)},asetpts=N/SR/TB,aresample=48000,aformat=channel_layouts=stereo,volume=${voice.length ? 0.35 : 1},afade=t=in:st=0:d=0.6,afade=t=out:st=${(total - 1.5).toFixed(3)}:d=1.5[a${n}]`); n++; }
      for (const vc of voice) { aIn.push('-i', vc.file); const ms = Math.round(vc.start * 1000); parts.push(`[${n}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${ms}|${ms}[a${n}]`); n++; }
      const mixIn = Array.from({ length: n }, (_, k) => `[a${k}]`).join('');
      const mixChain = (n > 1 ? `${mixIn}amix=inputs=${n}:duration=longest:dropout_transition=0,volume=${n}` : `${mixIn}anull`) + `,apad,atrim=0:${total.toFixed(3)}[m]`;
      ffmpeg([...aIn, '-filter_complex', `${parts.join(';')};${mixChain}`, '-map', '[m]', '-c:a', 'pcm_s16le', 'mix.wav'], work);
      // two-pass loudnorm to -14 LUFS, true peak -1.5
      const p1 = run('ffmpeg', ['-hide_banner', '-nostats', '-i', 'mix.wav', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], { cwd: work });
      const jm = p1.stderr.match(/\{[\s\S]*?\}/g);
      const st = jm ? JSON.parse(jm[jm.length - 1]) : null;
      const ln = st && isFinite(+st.input_i)
        ? `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${st.input_i}:measured_TP=${st.input_tp}:measured_LRA=${st.input_lra}:measured_thresh=${st.input_thresh}:offset=${st.target_offset}:linear=true`
        : 'loudnorm=I=-14:TP=-1.5:LRA=11';
      ffmpeg(['-i', 'mix.wav', '-af', ln, '-ar', '48000', '-c:a', 'pcm_s16le', 'audio.wav'], work);
      audioFile = 'audio.wav';
      meta.audio = { mode: voice.length ? (music ? 'music+voice' : 'voice') : 'music', music: music ? { title: music.title || null, url: music.url, license: music.license, accessed: music.accessed || null, file: rel(music.abs) } : null,
        voice: voice.length ? { command: 'external (--voice-cmd)', id: String(concept.voice) } : null, loudnorm_target: '-14 LUFS / -1.5 dBTP' };
    } else {
      meta.audio = { mode: 'silent', note: 'No music file in the concept. Add a Commercial Music Library sound in the TikTok app when posting (see checklist.md).' };
    }

    // ---------- mux ----------
    const mux = ['-i', 'video_noaudio.mp4'];
    if (audioFile) mux.push('-i', audioFile); else mux.push('-f', 'lavfi', '-t', total.toFixed(3), '-i', 'anullsrc=r=48000:cl=stereo');
    mux.push('-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', path.join(outDir, 'video.mp4'));
    ffmpeg(mux, work);

    // thumbnail from the cover frame (hook is on screen at t = 0.9 s)
    ffmpeg(['-ss', '0.9', '-i', path.join(outDir, 'video.mp4'), '-frames:v', '1', '-q:v', '2', path.join(outDir, 'thumbnail.jpg')], work);

    // ---------- output gates ----------
    const pr = run('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', path.join(outDir, 'video.mp4')]);
    const info = JSON.parse(pr.stdout);
    const vs = info.streams.find((s) => s.codec_type === 'video'), as = info.streams.find((s) => s.codec_type === 'audio');
    const dur = parseFloat(info.format.duration), bytes = parseInt(info.format.size, 10);
    const fps = vs.r_frame_rate.split('/').reduce((a, b2) => a / b2);
    gate('output.resolution', vs.width === W && vs.height === H, `${vs.width}x${vs.height}`);
    gate('output.codec', vs.codec_name === 'h264' && vs.pix_fmt === 'yuv420p' && as?.codec_name === 'aac' && Math.abs(fps - FPS) < 0.01, `video ${vs.codec_name}/${vs.pix_fmt} ${fps}fps, audio ${as?.codec_name ?? 'none'}`);
    gate('output.duration', dur >= LIMITS.minDur && dur <= LIMITS.maxDur, `${dur.toFixed(2)} s`);
    gate('output.size', bytes <= LIMITS.maxMB * 1024 * 1024, `${(bytes / 1048576).toFixed(2)} MB (max ${LIMITS.maxMB})`);
    if (audioFile) {
      const lr = run('ffmpeg', ['-hide_banner', '-nostats', '-i', path.join(outDir, 'video.mp4'), '-af', 'ebur128=peak=true', '-vn', '-f', 'null', '-']);
      const sum = lr.stderr.slice(lr.stderr.lastIndexOf('Summary:'));
      const I = parseFloat((sum.match(/I:\s+(-?[\d.]+) LUFS/) || [])[1]), TP = parseFloat((sum.match(/Peak:\s+(-?[\d.]+) dBFS/) || [])[1]);
      meta.audio.measured = { integrated_lufs: I, true_peak_dbfs: TP };
      gate('audio.loudness', I >= LIMITS.lufsMin && I <= LIMITS.lufsMax && TP <= LIMITS.tpMax, `${I} LUFS, ${TP} dBTP (target -14, window ${LIMITS.lufsMin}..${LIMITS.lufsMax}, peak <= ${LIMITS.tpMax})`);
    } else gate('audio.loudness', true, 'silent track (no music or voice-over in the concept); add a sound in-app', 'pass');
    meta.output = { duration_s: +dur.toFixed(2), bytes, sha256: sha256(path.join(outDir, 'video.mp4')), thumbnail: 'thumbnail.jpg' };
  } catch (e) {
    gate('render.error', false, String(e.message).slice(0, 600));
    return finish('failed');
  }
  return finish(gates.some((g) => !g.ok && g.severity === 'fail') ? 'failed' : 'rendered');
}

function probeSize(file) {
  const r = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', file]);
  const m = (r.stdout || '').trim().match(/(\d+)x(\d+)/);
  if (!m) throw new Error(`cannot read image size of ${file}`);
  return { w: +m[1], h: +m[2] };
}

// Voice-over hook: off by default. Enabled only with --voice-cmd (or RENDER_VOICE_CMD) AND concept.voice !== 'none'.
// The template runs once per beat through the shell; placeholders: {text_file} {out} {lang} {voice}. It must write an audio file to {out}.
async function makeVoice(ctx, concept, beats, work, lang) {
  const tpl = ctx.opts['voice-cmd'] || process.env.RENDER_VOICE_CMD;
  const v = concept.voice || 'none';
  if (!tpl || v === 'none') return [];
  // Both values end up in a shell command: allow only plain identifiers (security review S17).
  for (const [k, val] of [['voice', v], ['lang', lang]]) {
    if (!/^[a-z0-9_-]+$/i.test(String(val))) throw new Error(`refusing ${k} "${val}" in --voice-cmd: only letters, digits, "_" and "-" are allowed`);
  }
  const out = [];
  for (const b of beats) {
    if (!b.text) continue;
    const tf = path.join(work, `voice${b.i}.txt`), of = path.join(work, `voice${b.i}.wav`);
    fs.writeFileSync(tf, b.text);
    const cmd = tpl.replaceAll('{text_file}', tf).replaceAll('{out}', of).replaceAll('{lang}', lang).replaceAll('{voice}', String(v));
    try { execSync(cmd, { stdio: 'pipe' }); } catch (e) { throw new Error(`voice command failed for beat ${b.i}: ${e.message.slice(0, 200)}`); }
    if (!exists(of)) throw new Error(`voice command did not create ${of}`);
    out.push({ file: of, start: b.start + 0.1 });
  }
  return out;
}

/** Gate detail for link.cta-url. @param {ReturnType<typeof buildUrl>} link */
function linkDetail(link) {
  switch (link.kind) {
    case 'absolute': return link.url;
    case 'resolved': return `${link.url} (cta_url "${link.raw}" resolved against the live store url in data/stores.json)`;
    case 'relative-not-live': return `cta_url "${link.raw}" is relative and data/stores.json has no live url for the store yet; caption has no link (${LINK_LATER_DE})`;
    case 'invalid': return `concept.cta_url "${link.raw}" is not a valid http(s) URL; caption has no link`;
    default: return 'concept.cta_url missing; caption has no link';
  }
}

/** Checklist step 7 (the link). @param {ReturnType<typeof buildUrl>} link */
function linkStep(link) {
  const url = link.url;
  if (url) return `7. Link: the tracked URL is the last line of caption.txt. TikTok captions do not make links clickable, so the clickable place is the bio link: make sure the bio link points to ${url.split('?')[0]}. Only say "link in bio" if the bio link is set.`;
  if (link.kind === 'relative-not-live') return `7. Link: ${LINK_LATER_DE}. The concept links to "${link.raw}" in the shop, but data/stores.json has no live URL for the store yet, so caption.txt has no link line. Do not mention a link in the post or the bio until the shop is live; then re-render so caption.txt gets the full link.`;
  if (link.kind === 'invalid') return `7. Link: cta_url "${link.raw}" is not a valid http(s) URL; fix it in the concept before posting. Only say "link in bio" if the bio link is set.`;
  return '7. Link: no cta_url was set in the concept; set one before posting. Only say "link in bio" if the bio link is set.';
}

export function checklistMd({ concept, lang, music, link, brand }) {
  const L = [];
  L.push(`# Posting checklist: ${concept.id}`, '');
  L.push(`Store: ${brand.name} | language: ${lang} | platform: ${concept.platform || 'tiktok'}`, '');
  L.push('Do these steps by hand on the phone, logged in to the store account. Nothing here is automated.', '');
  L.push('1. Watch video.mp4 once, with sound on. The first 10 videos of a store need a human check of text, claims and product accuracy.');
  L.push('2. Transfer video.mp4 and thumbnail.jpg to the phone. Do not re-encode or add a platform watermark.');
  L.push('3. TikTok app: Create > Upload > choose video.mp4. Pick the cover from thumbnail.jpg (or choose the frame with the hook text).');
  if (music) L.push(`4. Music is already in the file (${music.title || 'track'}, licence: ${music.license}, ${music.url}). Do not add a second sound unless you want to, and keep the licence proof from meta.json.`);
  else L.push(`4. Music: the file is silent. Add a sound from the TikTok Commercial Music Library inside the app (${concept.sound_note ? 'idea: ' + concept.sound_note : 'pick a calm, current track'}). Business accounts cannot use the general trending library.`);
  L.push('5. Caption: paste the content of caption.txt (text, hashtags, link line) into the description field.');
  L.push('6. Disclosure: open "More options" > "Disclose post content" > switch on "Your brand" (promotional content about our own shop). Do not skip this.');
  L.push(linkStep(link));
  L.push('8. Check the preview: text must not collide with TikTok buttons, caption and hashtags are visible. Post. Do not post two variants of the same body within 48 h.');
  L.push('9. After posting: set `status` to `posted`, fill `posted` (date, URL) in data/content/<store>.json. At 48 h and 7 days fill `metrics` (see marketing/README.md).', '');
  L.push('Hashtags used: ' + (hashtagsOf(concept).join(' ') || '(none)'), '');
  return L.join('\n');
}

// ---------- main ----------
async function main() {
  const o = parseArgs(process.argv.slice(2));
  if (o.help || !o.store) {
    console.log('Usage: node marketing/render.mjs --store <slug> [--concept <id>] [--all-scripted] [--content <file>] [--catalog <file>] [--out <dir>] [--assets <dir>] [--brand <dir>] [--check] [--keep-work] [--voice-cmd "<template>"]');
    process.exit(o.help ? 0 : 2);
  }
  const slug = o.store;
  const contentFile = path.resolve(o.content || path.join(ROOT, 'data', 'content', `${slug}.json`));
  const catalogFile = path.resolve(o.catalog || path.join(ROOT, 'data', 'catalog', `${slug}.json`));
  for (const [n, f] of [['content', contentFile], ['catalog', catalogFile]]) if (!exists(f)) { console.error(`error: ${n} file not found: ${f}`); process.exit(2); }
  for (const t of ['ffmpeg', 'ffprobe']) if (run(t, ['-version']).status !== 0) { console.error(`error: ${t} not found on PATH`); process.exit(2); }
  const ffmpegVersion = run('ffmpeg', ['-version']).stdout.split('\n')[0].trim();
  const content = readJson(contentFile), catalog = readJson(catalogFile);
  let concepts = content.concepts || [];
  if (o.concept) concepts = concepts.filter((c) => c.id === o.concept);
  // Only video platforms are rendered; Pinterest pins and other static formats are planned in the
  // same file but are not videos (their gates would fail).
  else if (o['all-scripted']) concepts = concepts.filter((c) => c.status === 'scripted' && (c.platform || 'tiktok') === 'tiktok');
  else { console.error('error: pass --concept <id> or --all-scripted'); process.exit(2); }
  if (!concepts.length) { console.error('error: no matching concepts (ids: ' + (content.concepts || []).map((c) => `${c.id}[${c.status}]`).join(', ') + ')'); process.exit(2); }

  let storeInfo = null;
  try { storeInfo = (readJson(path.join(ROOT, 'data', 'stores.json')).stores || []).find((s) => s.slug === slug || s.id === slug) || null; } catch { /* optional */ }
  const brandNotes = [];
  const brand = loadBrand(slug, storeInfo, o.brand, brandNotes);
  const outRoot = path.resolve(o.out || path.join(HERE, 'out'));
  const roots = assetRoots(slug, catalogFile, contentFile, o.assets ? path.resolve(o.assets) : null);
  const ctx = { slug, storeInfo, catalog, brand, brandNotes, roots, outRoot, opts: o, ffmpegVersion, contentFile, catalogFile };

  let failed = 0;
  for (const c of concepts) {
    log(`\n== ${slug} / ${c.id}`);
    const res = await renderConcept(ctx, c);
    for (const g of res.gates) log(`  [${g.ok ? 'pass' : g.severity === 'warn' ? 'WARN' : 'FAIL'}] ${g.name}: ${g.detail}`);
    log(`  -> ${res.status}  ${path.relative(process.cwd(), res.outDir) || res.outDir}`);
    if (res.status === 'failed') failed++;
  }
  if (failed) { console.error(`\n${failed} concept(s) failed quality gates (see meta.json).`); process.exit(1); }
  log('\nAll gates passed. A human watch is still required before posting (see checklist.md).');
}

// Run only as a CLI; tests import the helpers above (wrap, resolveCtaUrl, buildUrl, loadBrand, checklistMd).
const invokedDirectly = (() => { try { return fs.realpathSync(path.resolve(process.argv[1] ?? '')) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (invokedDirectly) main().catch((e) => { console.error('fatal:', e.stack || e.message); process.exit(2); });
void os;
