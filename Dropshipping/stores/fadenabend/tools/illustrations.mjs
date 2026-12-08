#!/usr/bin/env node
// Draws the store's illustrations (SVG, 800x1000, brand palette) into
// public/images/illustrations/. They are honest drawings of what a set is
// planned to contain, never presented as product photos (catalog kind
// "illustration"). No text inside the drawings (SVG in <img> cannot load the
// web fonts); the alt text in the catalog describes each picture.
//
//   node stores/fadenabend/tools/illustrations.mjs
//
// PNG versions (1080x1350, for the video renderer) are exported with headless
// Chrome; see export-png.mjs next to this file.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'images', 'illustrations');

const C = {
  bg: '#F6EFE4',
  bg2: '#EDE3D3',
  cotton: '#FFFBF5',
  ink: '#2B211C',
  wood: '#DEBC90',
  woodDark: '#B98B5D',
  madder: '#A3412A',
  madderLight: '#C86A50',
  blush: '#E8B6A4',
  sage: '#7D9174',
  sageLight: '#B9C8AE',
  mustard: '#D3A24A',
  pattern: '#9C8B7C',
  steel: '#C9C4BD',
  page: '#FFFDF8',
};
const INK = `stroke="${C.ink}" stroke-linecap="round" stroke-linejoin="round"`;
let uid = 0;
const id = (p) => `${p}${++uid}`;

// ------------------------------------------------------------------ defs
function defs() {
  const loops = (name, fill, hi) =>
    `<pattern id="loops-${name}" width="11" height="10" patternUnits="userSpaceOnUse">` +
    `<rect width="11" height="10" fill="${fill}"/>` +
    `<circle cx="3" cy="3" r="3.2" fill="${hi}" fill-opacity=".55"/><circle cx="8.5" cy="8" r="3.2" fill="${hi}" fill-opacity=".55"/>` +
    `<circle cx="3" cy="3" r="3.2" fill="none" stroke="${C.ink}" stroke-opacity=".18" stroke-width="1"/><circle cx="8.5" cy="8" r="3.2" fill="none" stroke="${C.ink}" stroke-opacity=".18" stroke-width="1"/>` +
    `</pattern>`;
  return `<defs>
  <pattern id="weave" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M0 4.5h9M4.5 0v9" stroke="${C.ink}" stroke-opacity=".035" stroke-width="1"/></pattern>
  <radialGradient id="glow" cx="30%" cy="22%" r="75%"><stop offset="0" stop-color="#FFF6E6" stop-opacity=".95"/><stop offset=".6" stop-color="#FFF6E6" stop-opacity=".25"/><stop offset="1" stop-color="#FFF6E6" stop-opacity="0"/></radialGradient>
  <filter id="sh" x="-25%" y="-25%" width="150%" height="150%"><feDropShadow dx="0" dy="9" stdDeviation="9" flood-color="${C.ink}" flood-opacity=".16"/></filter>
  <filter id="shs" x="-25%" y="-25%" width="150%" height="150%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="${C.ink}" flood-opacity=".14"/></filter>
  ${loops('madder', C.madder, C.madderLight)}
  ${loops('blush', C.blush, '#F3D0C3')}
  ${loops('sage', C.sage, C.sageLight)}
  ${loops('mustard', C.mustard, '#E8C579')}
  ${loops('cotton', '#F1E6D6', C.cotton)}
  <pattern id="quilt" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v34M0 0h34" stroke="${C.ink}" stroke-opacity=".16" stroke-width="2" stroke-dasharray="5 4"/></pattern>
  <pattern id="twist" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)"><path d="M0 0v12" stroke="${C.ink}" stroke-opacity=".17" stroke-width="2.4"/></pattern>
  <pattern id="grain" width="40" height="14" patternUnits="userSpaceOnUse"><path d="M2 7c8-3 14 3 22 0s12-2 14 0" fill="none" stroke="${C.woodDark}" stroke-opacity=".45" stroke-width="1.4"/></pattern>
</defs>`;
}

const svg = (body, { glow = false } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000">${defs()}` +
  `<rect width="800" height="1000" fill="${C.bg}"/><rect width="800" height="1000" fill="url(#weave)"/>` +
  (glow ? `<rect width="800" height="1000" fill="url(#glow)"/>` : '') +
  body +
  `</svg>\n`;

// ------------------------------------------------------------------ motifs
/** A five-petal flower. mode: print (dashed outline), punch (loop texture), stitch (satin lines). */
function flower(cx, cy, r, mode, colors = { petal: 'madder', centre: 'mustard' }) {
  const petals = [];
  for (let i = 0; i < 5; i++) {
    const a = (i * 72 - 90) * (Math.PI / 180);
    const px = cx + Math.cos(a) * r * 0.56;
    const py = cy + Math.sin(a) * r * 0.56;
    const rot = i * 72;
    const shape = `<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="${(r * 0.27).toFixed(1)}" ry="${(r * 0.46).toFixed(1)}" transform="rotate(${rot} ${px.toFixed(1)} ${py.toFixed(1)})"`;
    if (mode === 'print') petals.push(`${shape} fill="none" stroke="${C.pattern}" stroke-width="2.6" stroke-dasharray="7 6"/>`);
    else if (mode === 'punch') petals.push(`${shape} fill="url(#loops-${colors.petal})" stroke="${C.ink}" stroke-opacity=".35" stroke-width="2"/>`);
    else petals.push(`${shape} fill="${C[colors.petal] ?? colors.petal}" stroke="${C.ink}" stroke-width="2.4"/>` + satin(px, py, r, rot));
  }
  const cr = r * 0.2;
  const centre =
    mode === 'print'
      ? `<circle cx="${cx}" cy="${cy}" r="${cr}" fill="none" stroke="${C.pattern}" stroke-width="2.6" stroke-dasharray="6 5"/>`
      : mode === 'punch'
        ? `<circle cx="${cx}" cy="${cy}" r="${cr}" fill="url(#loops-${colors.centre})" stroke="${C.ink}" stroke-opacity=".35" stroke-width="2"/>`
        : `<circle cx="${cx}" cy="${cy}" r="${cr}" fill="${C[colors.centre] ?? colors.centre}" stroke="${C.ink}" stroke-width="2.4"/>` + knots(cx, cy, cr);
  return petals.join('') + centre;
}
function satin(px, py, r, rot) {
  const lines = [];
  for (let k = -2; k <= 2; k++) {
    const off = k * r * 0.08;
    lines.push(`<path d="M${(px + off).toFixed(1)} ${(py - r * 0.36).toFixed(1)}V${(py + r * 0.36).toFixed(1)}" stroke="${C.cotton}" stroke-opacity=".35" stroke-width="1.6"/>`);
  }
  return `<g transform="rotate(${rot} ${px.toFixed(1)} ${py.toFixed(1)})">${lines.join('')}</g>`;
}
function knots(cx, cy, cr) {
  const out = [];
  for (const [dx, dy] of [[-0.4, -0.3], [0.35, -0.35], [0, 0.1], [-0.35, 0.4], [0.4, 0.35]])
    out.push(`<circle cx="${(cx + dx * cr).toFixed(1)}" cy="${(cy + dy * cr).toFixed(1)}" r="${(cr * 0.18).toFixed(1)}" fill="${C.cotton}" fill-opacity=".7"/>`);
  return out.join('');
}
function stem(x1, y1, x2, y2, mode, leafSide = 1) {
  const mx = (x1 + x2) / 2 + 18 * leafSide;
  const my = (y1 + y2) / 2;
  const style =
    mode === 'print'
      ? `fill="none" stroke="${C.pattern}" stroke-width="2.6" stroke-dasharray="7 6"`
      : mode === 'punch'
        ? `fill="none" stroke="${C.sage}" stroke-width="9"`
        : `fill="none" stroke="${C.sage}" stroke-width="5"`;
  const leaf = (lx, ly, ang) => {
    const d = `M${lx} ${ly}c18-22 48-22 62-6c-16 16-46 22-62 6z`;
    const f =
      mode === 'print'
        ? `fill="none" stroke="${C.pattern}" stroke-width="2.6" stroke-dasharray="7 6"`
        : mode === 'punch'
          ? `fill="url(#loops-sage)" stroke="${C.ink}" stroke-opacity=".35" stroke-width="2"`
          : `fill="${C.sage}" stroke="${C.ink}" stroke-width="2.4"`;
    return `<path d="${d}" ${f} stroke-linecap="round" transform="rotate(${ang} ${lx} ${ly})"/>`;
  };
  return `<path d="M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}" ${style} stroke-linecap="round"/>` + leaf(mx - 4 * leafSide, my, leafSide > 0 ? -30 : 210) + leaf(mx + 2, my + 40, leafSide > 0 ? 200 : -20);
}

// ------------------------------------------------------------------ objects
/** Embroidery hoop with a content callback drawn inside (clipped to the fabric). */
function hoop(cx, cy, R, inner = () => '', wood = C.wood) {
  const clip = id('hc');
  const ri = R - 17;
  return `<g filter="url(#sh)">
  <circle cx="${cx}" cy="${cy}" r="${R}" fill="${wood}" ${INK} stroke-width="4"/>
  <circle cx="${cx}" cy="${cy}" r="${R - 8.5}" fill="none" stroke="${C.woodDark}" stroke-width="2"/>
  <circle cx="${cx}" cy="${cy}" r="${ri}" fill="${C.cotton}" ${INK} stroke-width="3"/>
  <rect x="${cx - 15}" y="${cy - R - 20}" width="12" height="26" rx="3" fill="${wood}" ${INK} stroke-width="3"/>
  <rect x="${cx + 3}" y="${cy - R - 20}" width="12" height="26" rx="3" fill="${wood}" ${INK} stroke-width="3"/>
  <path d="M${cx - 26} ${cy - R - 8}H${cx + 24}" stroke="${C.ink}" stroke-width="5" stroke-linecap="round"/>
  <circle cx="${cx + 29}" cy="${cy - R - 8}" r="6.5" fill="${C.steel}" ${INK} stroke-width="3"/>
  </g>
  <clipPath id="${clip}"><circle cx="${cx}" cy="${cy}" r="${ri - 1.5}"/></clipPath>
  <g clip-path="url(#${clip})">${inner(cx, cy, ri)}</g>`;
}

/** Punch needle tool lying at an angle; thread leaves the handle end. */
function punchNeedle(x, y, angle, handle = C.sage, thread = C.madder) {
  return `<g transform="translate(${x} ${y}) rotate(${angle})" filter="url(#shs)">
  <path d="M-6 0C-40 4-70 -18-96 6s-40 30-70 22" fill="none" stroke="${thread}" stroke-width="6" stroke-linecap="round"/>
  <rect x="0" y="-12" width="168" height="24" rx="12" fill="${handle}" ${INK} stroke-width="3.5"/>
  <path d="M26 -12v24M44 -12v24" stroke="${C.ink}" stroke-opacity=".25" stroke-width="2"/>
  <rect x="166" y="-8" width="22" height="16" rx="3" fill="${C.steel}" ${INK} stroke-width="3"/>
  <path d="M188 -5L246 0L188 5Z" fill="${C.steel}" ${INK} stroke-width="3"/>
  <path d="M206 -1.5h22" stroke="${C.ink}" stroke-width="2"/>
  </g>`;
}

/** Twisted yarn skein with a paper band. */
function skein(x, y, w, h, color, angle = 0) {
  const clip = id('sk');
  return `<g transform="translate(${x} ${y}) rotate(${angle})" filter="url(#shs)">
  <clipPath id="${clip}"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${h / 2}"/></clipPath>
  <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="${color}"/>
  <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="url(#twist)" clip-path="url(#${clip})"/>
  <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="none" ${INK} stroke-width="3.5"/>
  <rect x="${-w * 0.14}" y="${-h / 2 - 3}" width="${w * 0.28}" height="${h + 6}" rx="4" fill="${C.cotton}" ${INK} stroke-width="3"/>
  <path d="M${-w * 0.08} 0h${w * 0.05}M${w * 0.03} 0h${w * 0.05}" stroke="${C.madder}" stroke-width="3" stroke-linecap="round"/>
  </g>`;
}

/** Small embroidery floss skein (two bands). */
function floss(x, y, color, angle = 0, w = 118, h = 30) {
  const clip = id('fl');
  return `<g transform="translate(${x} ${y}) rotate(${angle})" filter="url(#shs)">
  <clipPath id="${clip}"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${h / 2}"/></clipPath>
  <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="${color}"/>
  <path d="M${-w / 2} -5H${w / 2}M${-w / 2} 0H${w / 2}M${-w / 2} 5H${w / 2}" stroke="${C.ink}" stroke-opacity=".14" stroke-width="1.6" clip-path="url(#${clip})"/>
  <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="none" ${INK} stroke-width="3"/>
  <rect x="${-w * 0.3}" y="${-h / 2 - 3}" width="${w * 0.16}" height="${h + 6}" rx="3" fill="${C.cotton}" ${INK} stroke-width="2.5"/>
  <rect x="${w * 0.14}" y="${-h / 2 - 3}" width="${w * 0.16}" height="${h + 6}" rx="3" fill="${C.cotton}" ${INK} stroke-width="2.5"/>
  </g>`;
}

/** Felt needle card with needles. */
function needleCard(x, y, angle = 0, n = 2) {
  const needles = [];
  for (let i = 0; i < n; i++) {
    const yy = -14 + i * 22;
    needles.push(`<path d="M-48 ${yy}L52 ${yy - 6}" stroke="${C.steel}" stroke-width="5" stroke-linecap="round"/><path d="M-48 ${yy}L52 ${yy - 6}" stroke="${C.ink}" stroke-width="1.6" stroke-linecap="round" stroke-opacity=".7"/><ellipse cx="-38" cy="${yy - 0.6}" rx="5" ry="1.6" fill="${C.cotton}" transform="rotate(-3.4 -38 ${yy})"/>`);
  }
  return `<g transform="translate(${x} ${y}) rotate(${angle})" filter="url(#shs)">
  <rect x="-62" y="-40" width="124" height="80" rx="10" fill="${C.blush}" ${INK} stroke-width="3"/>
  ${needles.join('')}
  </g>`;
}

/** Our guide: a card with a play symbol (video) and a page corner (PDF). */
function guideCard(x, y, angle = 0) {
  return `<g transform="translate(${x} ${y}) rotate(${angle})" filter="url(#shs)">
  <path d="M-70 -92h108l32 32v152h-140z" fill="${C.page}" ${INK} stroke-width="3.5"/>
  <path d="M38 -92v32h32" fill="none" ${INK} stroke-width="3"/>
  <circle cx="0" cy="-14" r="30" fill="${C.madder}" ${INK} stroke-width="3"/>
  <path d="M-9 -28L15 -14L-9 0Z" fill="${C.cotton}" stroke="${C.cotton}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M-44 38h88M-44 56h70M-44 74h80" stroke="${C.pattern}" stroke-width="5" stroke-linecap="round"/>
  </g>`;
}

/** Round punched coaster with concentric loop colours. */
function coaster(cx, cy, r, outer = 'sage', inner = 'blush', centre = 'madder') {
  return `<g filter="url(#shs)">
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#loops-${outer})" ${INK} stroke-width="3.5"/>
  <circle cx="${cx}" cy="${cy}" r="${r * 0.64}" fill="url(#loops-${inner})" stroke="${C.ink}" stroke-opacity=".35" stroke-width="2"/>
  <circle cx="${cx}" cy="${cy}" r="${r * 0.28}" fill="url(#loops-${centre})" stroke="${C.ink}" stroke-opacity=".35" stroke-width="2"/>
  </g>`;
}

/** Coaster fabric piece (printed circles to punch). */
function coasterFabric(x, y, w, h, angle = 0) {
  const circles = [];
  for (const [cx, cy] of [[-w / 4, -h / 4], [w / 4, -h / 4], [-w / 4, h / 4], [w / 4, h / 4]])
    circles.push(`<circle cx="${cx}" cy="${cy}" r="${Math.min(w, h) * 0.2}" fill="none" stroke="${C.pattern}" stroke-width="2.4" stroke-dasharray="7 6"/>`);
  return `<g transform="translate(${x} ${y}) rotate(${angle})" filter="url(#shs)">
  <path d="M${-w / 2} ${-h / 2}h${w}v${h}h${-w}z" fill="${C.cotton}" ${INK} stroke-width="3"/>
  ${circles.join('')}
  </g>`;
}

/** Quilted padded book sleeve with a book inside. */
function bookSleeve(x, y, w, h, angle = 0, color = C.sageLight) {
  const clip = id('bs');
  return `<g transform="translate(${x} ${y}) rotate(${angle})" filter="url(#sh)">
  <rect x="${-w / 2 + 14}" y="${-h / 2 - 26}" width="${w - 28}" height="60" rx="4" fill="${C.page}" ${INK} stroke-width="3"/>
  <path d="M${-w / 2 + 22} ${-h / 2 - 12}H${w / 2 - 22}M${-w / 2 + 22} ${-h / 2 - 4}H${w / 2 - 22}" stroke="${C.pattern}" stroke-opacity=".6" stroke-width="2"/>
  <rect x="${-w / 2 + 8}" y="${-h / 2 - 34}" width="${w - 16}" height="14" rx="3" fill="${C.madder}" ${INK} stroke-width="3"/>
  <clipPath id="${clip}"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="18"/></clipPath>
  <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="18" fill="${color}"/>
  <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="url(#quilt)" clip-path="url(#${clip})"/>
  <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="18" fill="none" ${INK} stroke-width="4"/>
  <path d="M${-w / 2 + 12} ${-h / 2 + 12}H${w / 2 - 12}" stroke="${C.ink}" stroke-width="3" stroke-dasharray="4 5" stroke-linecap="round"/>
  <rect x="${w / 2 - 40}" y="${-h / 2 + 4}" width="16" height="30" rx="5" fill="${C.steel}" ${INK} stroke-width="3"/>
  <rect x="${-w / 2 + 26}" y="${h / 2 - 54}" width="${w - 52}" height="30" rx="6" fill="${C.cotton}" fill-opacity=".55" stroke="${C.ink}" stroke-opacity=".3" stroke-width="2"/>
  </g>`;
}

/** Wooden thumb page holder (a ring for the thumb, wings for the pages). */
function thumbHolder(x, y, angle = 0, s = 1) {
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${s})" filter="url(#shs)">
  <path d="M-96 0c0-26 22-40 46-34c18 4 30 14 50 14s32-10 50-14c24-6 46 8 46 34s-22 40-46 34c-18-4-30-14-50-14s-32 10-50 14c-24 6-46-8-46-34z" fill="${C.wood}" ${INK} stroke-width="3.5"/>
  <path d="M-96 0c0-26 22-40 46-34c18 4 30 14 50 14s32-10 50-14c24-6 46 8 46 34s-22 40-46 34c-18-4-30-14-50-14s-32 10-50 14c-24 6-46-8-46-34z" fill="url(#grain)"/>
  <circle cx="0" cy="0" r="17" fill="${C.bg2}" ${INK} stroke-width="3"/>
  </g>`;
}

/** Open book with blank text lines (no real text, no cover art). */
function openBook(x, y, w, h, angle = 0) {
  const lines = [];
  for (let i = 0; i < 9; i++) {
    const yy = -h / 2 + 46 + i * ((h - 90) / 9);
    lines.push(`M${-w / 2 + 34} ${yy.toFixed(1)}H${(-26 - (i % 3) * 10).toFixed(1)}M${26} ${yy.toFixed(1)}H${(w / 2 - 34 - ((i + 1) % 3) * 12).toFixed(1)}`);
  }
  return `<g transform="translate(${x} ${y}) rotate(${angle})" filter="url(#sh)">
  <path d="M${-w / 2 - 8} ${-h / 2 + 14}Q${-w / 4} ${-h / 2 - 6} 0 ${-h / 2 + 10}Q${w / 4} ${-h / 2 - 6} ${w / 2 + 8} ${-h / 2 + 14}V${h / 2 + 10}Q${w / 4} ${h / 2 - 8} 0 ${h / 2 + 6}Q${-w / 4} ${h / 2 - 8} ${-w / 2 - 8} ${h / 2 + 10}Z" fill="${C.madder}" ${INK} stroke-width="3.5"/>
  <path d="M${-w / 2} ${-h / 2 + 6}Q${-w / 4} ${-h / 2 - 12} 0 ${-h / 2 + 2}V${h / 2 - 4}Q${-w / 4} ${h / 2 - 18} ${-w / 2} ${h / 2}Z" fill="${C.page}" ${INK} stroke-width="3"/>
  <path d="M${w / 2} ${-h / 2 + 6}Q${w / 4} ${-h / 2 - 12} 0 ${-h / 2 + 2}V${h / 2 - 4}Q${w / 4} ${h / 2 - 18} ${w / 2} ${h / 2}Z" fill="${C.page}" ${INK} stroke-width="3"/>
  <path d="${lines.join('')}" stroke="${C.pattern}" stroke-opacity=".55" stroke-width="4" stroke-linecap="round"/>
  </g>`;
}

function stickyNotes(x, y, angle = 0) {
  return `<g transform="translate(${x} ${y}) rotate(${angle})" filter="url(#shs)">
  <rect x="-58" y="-58" width="104" height="104" rx="6" fill="${C.sageLight}" fill-opacity=".9" ${INK} stroke-width="3" transform="rotate(-8)"/>
  <rect x="-44" y="-44" width="104" height="104" rx="6" fill="#F3D0C3" fill-opacity=".85" ${INK} stroke-width="3" transform="rotate(5)"/>
  <path d="M-22 -8h52M-22 10h40" stroke="${C.pattern}" stroke-opacity=".5" stroke-width="4" stroke-linecap="round" transform="rotate(5)"/>
  </g>`;
}

function indexTabs(x, y, angle = 0) {
  const cols = [C.madder, C.mustard, C.sage, C.blush, C.madderLight];
  const tabs = cols
    .map((c, i) => `<rect x="${-60 + i * 4}" y="${-14 + i * 15}" width="96" height="18" rx="4" fill="${c}" fill-opacity=".9" ${INK} stroke-width="2.5" transform="rotate(${-10 + i * 5} 0 ${i * 15})"/>`)
    .join('');
  return `<g transform="translate(${x} ${y}) rotate(${angle})" filter="url(#shs)">${tabs}</g>`;
}

function highlighter(x, y, angle, color) {
  return `<g transform="translate(${x} ${y}) rotate(${angle})" filter="url(#shs)">
  <rect x="-80" y="-15" width="126" height="30" rx="8" fill="${color}" ${INK} stroke-width="3"/>
  <rect x="46" y="-15" width="38" height="30" rx="6" fill="${C.cotton}" ${INK} stroke-width="3"/>
  <path d="M84 -8l14 4v8l-14 4z" fill="${color}" ${INK} stroke-width="2.5"/>
  <path d="M-62 -15v30" stroke="${C.ink}" stroke-opacity=".25" stroke-width="2"/>
  </g>`;
}

/** Flexible magnetic bookmark: a folded strip with a stitched line. */
function bookmark(x, y, angle, color) {
  return `<g transform="translate(${x} ${y}) rotate(${angle})" filter="url(#shs)">
  <rect x="-22" y="-90" width="44" height="180" rx="5" fill="${color}" ${INK} stroke-width="3"/>
  <path d="M0 -78V78" stroke="${C.cotton}" stroke-width="3" stroke-dasharray="9 7" stroke-linecap="round"/>
  <path d="M-22 -40h44" stroke="${C.ink}" stroke-opacity=".35" stroke-width="2.5"/>
  </g>`;
}

function mug(x, y) {
  return `<g transform="translate(${x} ${y})" filter="url(#sh)">
  <path d="M46 -14c34 0 34 52 0 52" fill="none" ${INK} stroke-width="9"/>
  <path d="M46 -14c34 0 34 52 0 52" fill="none" stroke="${C.blush}" stroke-width="3"/>
  <path d="M-52 -46h104v96c0 18-14 28-30 28h-44c-16 0-30-10-30-28z" fill="${C.blush}" ${INK} stroke-width="3.5"/>
  <ellipse cx="0" cy="-46" rx="52" ry="12" fill="#8A5A3C" ${INK} stroke-width="3.5"/>
  <path d="M-16 -76c-10-14 10-22 0-36M10 -72c-10-14 10-22 0-36" fill="none" stroke="${C.pattern}" stroke-opacity=".6" stroke-width="4" stroke-linecap="round"/>
  </g>`;
}

// ------------------------------------------------------------------ compositions
const motifPunch = (cx, cy, ri) =>
  `<rect x="${cx - ri}" y="${cy - ri}" width="${ri * 2}" height="${ri * 2}" fill="${C.cotton}"/>` +
  stem(cx, cy + ri * 0.95, cx - ri * 0.06, cy + ri * 0.12, 'punch', 1) +
  flower(cx, cy - ri * 0.16, ri * 0.62, 'punch', { petal: 'madder', centre: 'mustard' }) +
  // the unfinished part is still the printed outline
  flower(cx + ri * 0.62, cy + ri * 0.42, ri * 0.32, 'print') +
  flower(cx - ri * 0.62, cy + ri * 0.36, ri * 0.28, 'print');

const motifStitch = (cx, cy, ri, petal = 'madder') =>
  `<rect x="${cx - ri}" y="${cy - ri}" width="${ri * 2}" height="${ri * 2}" fill="${C.cotton}"/>` +
  stem(cx, cy + ri * 0.98, cx + ri * 0.04, cy + ri * 0.1, 'stitch', -1) +
  flower(cx, cy - ri * 0.18, ri * 0.6, 'stitch', { petal, centre: 'mustard' }) +
  flower(cx + ri * 0.58, cy + ri * 0.4, ri * 0.3, 'print') +
  flower(cx - ri * 0.6, cy + ri * 0.34, ri * 0.26, 'print');

const motifSmall = (variant) => (cx, cy, ri) => {
  const base = `<rect x="${cx - ri}" y="${cy - ri}" width="${ri * 2}" height="${ri * 2}" fill="${C.cotton}"/>`;
  if (variant === 1) return base + stem(cx, cy + ri, cx, cy, 'stitch', 1) + flower(cx, cy - ri * 0.2, ri * 0.62, 'stitch', { petal: 'blush', centre: 'mustard' });
  if (variant === 2)
    return base + stem(cx - ri * 0.2, cy + ri, cx - ri * 0.2, cy, 'stitch', -1) + flower(cx - ri * 0.22, cy - ri * 0.18, ri * 0.5, 'stitch', { petal: 'sage', centre: 'madder' }) + flower(cx + ri * 0.42, cy + ri * 0.2, ri * 0.32, 'print');
  return base + stem(cx, cy + ri, cx, cy + ri * 0.1, 'print', 1) + flower(cx, cy - ri * 0.18, ri * 0.56, 'print') + flower(cx + ri * 0.5, cy + ri * 0.38, ri * 0.26, 'print');
};

const files = {
  'punch-needle-starterset': svg(
    hoop(400, 400, 250, motifPunch) +
      skein(170, 790, 230, 74, C.madder, -14) +
      skein(205, 878, 230, 74, C.sageLight, -6) +
      skein(410, 905, 210, 70, C.mustard, 4) +
      punchNeedle(470, 770, -28, C.sage, C.madder) +
      guideCard(670, 840, 8),
  ),
  'punch-needle-set-untersetzer': svg(
    hoop(300, 320, 205, motifPunch) +
      coaster(610, 300, 96, 'sage', 'blush', 'madder') +
      coaster(640, 520, 84, 'mustard', 'cotton', 'sage') +
      coasterFabric(560, 735, 250, 200, 6) +
      skein(190, 690, 210, 66, C.madder, -10) +
      skein(220, 775, 210, 66, C.sageLight, -4) +
      skein(250, 860, 200, 62, C.mustard, 3) +
      punchNeedle(330, 920, -12, C.sage, C.madder),
  ),
  'stickset-anfang': svg(
    hoop(400, 410, 240, (cx, cy, ri) => motifStitch(cx, cy, ri, 'madder'), '#E2C49B') +
      floss(165, 780, C.madder, -12) +
      floss(185, 840, C.blush, -6) +
      floss(205, 900, C.sage, 0) +
      floss(390, 860, C.mustard, 8) +
      floss(410, 920, C.ink, 4) +
      needleCard(620, 735, 10) +
      guideCard(650, 868, -6),
  ),
  'stickset-3-motive': svg(
    hoop(300, 330, 200, motifSmall(1), '#E2C49B') +
      hoop(590, 470, 150, motifSmall(2), '#E2C49B') +
      hoop(330, 720, 150, motifSmall(3), '#E2C49B') +
      floss(610, 720, C.madder, -10) +
      floss(630, 780, C.sage, -4) +
      floss(650, 840, C.blush, 2) +
      floss(660, 900, C.mustard, 8) +
      needleCard(150, 900, -10),
  ),
  leseset: svg(
    bookSleeve(330, 430, 330, 440, -6) +
      thumbHolder(600, 250, 18) +
      bookmark(630, 520, 10, C.madder) +
      bookmark(700, 560, 18, C.sage) +
      stickyNotes(200, 820, -8) +
      indexTabs(430, 820, 6) +
      highlighter(560, 760, -24, C.blush) +
      highlighter(600, 880, -12, C.sageLight),
    { glow: true },
  ),
  'daumen-seitenhalter': svg(openBook(400, 520, 560, 420, -4) + thumbHolder(420, 540, -8, 1.45), { glow: true }),
  'hero-fadenabend': svg(
    openBook(560, 760, 420, 300, 8) +
      thumbHolder(570, 770, 2, 1.05) +
      hoop(330, 380, 230, motifPunch) +
      skein(640, 300, 200, 64, C.madder, 22) +
      skein(660, 390, 190, 62, C.sageLight, 30) +
      punchNeedle(130, 720, -58, C.sage, C.madder) +
      mug(190, 880),
    { glow: true },
  ),
};

mkdirSync(OUT, { recursive: true });
for (const [name, content] of Object.entries(files)) {
  writeFileSync(join(OUT, `${name}.svg`), content);
  console.log(`${name}.svg  ${(content.length / 1024).toFixed(1)} KB`);
}
