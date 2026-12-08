#!/usr/bin/env node
// WCAG 2.x contrast of the colour tokens of a store (light and dark scheme).
//
//   node research/qa/tools/contrast.mjs <store-dir>     e.g. stores/niton
//
// 1. Parses src/styles/tokens.css: the first :root block (light) and the :root
//    inside @media (prefers-color-scheme: dark), resolving var() references.
// 2. Checks a fixed list of foreground/background pairs that the template's
//    components use (text, muted text, links, buttons, notices, focus ring,
//    input borders) plus every rule in src/**/*.{css,astro} that sets both
//    `color` and `background(-color)` to tokens.
// Text needs 4.5:1 (normal) / 3:1 (large, >= 24 px or >= 18.66 px bold);
// focus indicators and input borders need 3:1 (WCAG 1.4.11).

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) {
  console.error('usage: contrast.mjs <store-dir>');
  process.exit(2);
}
const tokensCss = readFileSync(join(dir, 'src', 'styles', 'tokens.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

function block(css, start) {
  const open = css.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) return css.slice(open + 1, i);
  }
  return '';
}
const decls = (body) => Object.fromEntries([...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const lightRoot = decls(block(tokensCss, tokensCss.indexOf(':root')));
const darkAt = tokensCss.search(/@media\s*\(prefers-color-scheme:\s*dark\)/);
const dark = darkAt >= 0 ? { ...lightRoot, ...decls(block(tokensCss.slice(darkAt), tokensCss.slice(darkAt).indexOf(':root'))) } : null;

function resolve(vars, value, depth = 0) {
  if (depth > 10) return value;
  return value.replace(/var\((--[\w-]+)(?:\s*,\s*([^)]+))?\)/g, (_, name, fb) => resolve(vars, vars[name] ?? fb ?? '', depth + 1));
}
function parseColor(v) {
  v = v.trim();
  let m = /^#([0-9a-f]{3,8})$/i.exec(v);
  if (m) {
    let h = m[1];
    if (h.length <= 4) h = [...h].map((c) => c + c).join('');
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1 };
  }
  m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[/,]\s*([\d.]+%?))?\s*\)$/i.exec(v);
  if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] ? (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4]) : 1 };
  if (v === 'white') return { r: 255, g: 255, b: 255, a: 1 };
  if (v === 'black') return { r: 0, g: 0, b: 0, a: 1 };
  return null;
}
const lin = (c) => {
  c /= 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const lum = ({ r, g, b }) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
function ratio(vars, fgName, bgName) {
  const bgBase = parseColor(resolve(vars, vars['--color-bg'] ?? '#fff'));
  const bg0 = parseColor(resolve(vars, vars[bgName] ?? bgName));
  const fg0 = parseColor(resolve(vars, vars[fgName] ?? fgName));
  if (!bg0 || !fg0) return null;
  const bg = bg0.a < 1 ? over(bg0, bgBase) : bg0;
  const fg = fg0.a < 1 ? over(fg0, bg) : fg0;
  const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

// ---------------------------------------------------------------- pairs
// [fg, bg, kind] kind: text | large | ui
const has = (n) => n in lightRoot;
const P = [];
const pair = (fg, bg, kind, why) => has(fg) && (has(bg) || !bg.startsWith('--')) && P.push([fg, bg, kind, why]);
for (const bg of ['--color-bg', '--color-surface', '--color-surface-2', '--color-surface-3']) {
  pair('--color-text', bg, 'text', 'body text');
  pair('--color-muted', bg, 'text', 'muted text');
  pair('--color-link', bg, 'text', 'links');
  pair('--color-accent', bg, 'text', 'accent as text (eyebrows, icons, links)');
  pair('--color-focus', bg, 'ui', 'focus ring');
  pair('--color-border-strong', bg, 'ui', 'input borders');
  pair('--color-danger', bg, 'text', 'error text');
  pair('--color-success', bg, 'text', 'success text');
  pair('--color-secondary-ink', bg, 'text', 'secondary text (badges)');
  pair('--color-accent-ink', bg, 'text', 'accent ink text');
}
pair('--color-accent-contrast', '--color-accent', 'text', 'primary button');
pair('--color-accent-contrast', '--color-accent-hover', 'text', 'primary button hover');
pair('--color-accent-ink', '--color-accent-soft', 'text', 'accent ink on soft fill');
pair('--color-accent', '--color-accent-soft', 'text', 'accent on soft fill');
pair('--color-secondary-ink', '--color-secondary-soft', 'text', 'difficulty badge');
pair('--color-notice-text', '--color-notice-bg', 'text', 'preview banner / notices');
pair('--color-text', '--color-placeholder-bg', 'text', 'legal placeholders');
pair('--color-notice-text', '--color-placeholder-bg', 'text', 'legal placeholders (notice ink)');
pair('--color-band-text', '--color-band-bg', 'text', 'dark band text');
pair('--color-band-muted', '--color-band-bg', 'text', 'dark band muted');
pair('--color-band-link', '--color-band-bg', 'text', 'dark band link');
pair('--color-band-signal', '--color-band-bg', 'text', 'dark band signal');
pair('--color-focus', '--color-band-bg', 'ui', 'focus ring on dark band');
pair('--color-focus', '--color-notice-bg', 'ui', 'focus ring inside the preview banner');

// Rules that set both color and background to tokens.
const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
const auto = new Map();
for (const f of walk(join(dir, 'src')).filter((x) => /\.(css|astro)$/.test(x))) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const body = m[2];
    const c = /(?:^|[;\s])color\s*:\s*var\((--color-[\w-]+)\)/.exec(body);
    const b = /background(?:-color)?\s*:\s*var\((--color-[\w-]+)\)/.exec(body);
    if (c && b) {
      const key = `${c[1]}|${b[1]}`;
      if (!auto.has(key)) auto.set(key, `${f.slice(dir.length + 1).replace(/\\/g, '/')}: ${m[1].trim().split('\n').pop().slice(0, 60)}`);
    }
  }
}
for (const [key, where] of auto) {
  const [fg, bg] = key.split('|');
  if (!P.some((p) => p[0] === fg && p[1] === bg)) P.push([fg, bg, 'text', `rule ${where}`]);
}

const need = { text: 4.5, large: 3, ui: 3 };
let fails = 0;
const out = [];
for (const [scheme, vars] of [['light', lightRoot], ['dark', dark]]) {
  if (!vars) continue;
  for (const [fg, bg, kind, why] of P) {
    const r = ratio(vars, fg, bg);
    if (r === null) continue;
    const ok = r >= need[kind] - 1e-9;
    const largeOk = kind === 'text' && !ok && r >= 3;
    if (!ok) fails++;
    out.push({ scheme, fg, bg, fgv: resolve(vars, vars[fg]), bgv: resolve(vars, vars[bg] ?? bg), ratio: r.toFixed(2), kind, need: need[kind], ok, largeOk, why });
  }
}
console.log(`contrast: ${dir}`);
console.log('scheme | fg | bg | ratio | need | result | used for');
for (const o of out) console.log(`${o.scheme} | ${o.fg} ${o.fgv} | ${o.bg} ${o.bgv} | ${o.ratio} | ${o.need} | ${o.ok ? 'pass' : o.largeOk ? 'FAIL (ok for large text only)' : 'FAIL'} | ${o.why}`);
console.log(`\n${out.length} pairs, ${fails} below the threshold`);
process.exit(0);
