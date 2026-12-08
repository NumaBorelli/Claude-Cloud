// Minimal HTML parser for QA checks on built (Astro-compressed) pages.
// No dependencies. Good enough for well-formed generated HTML; not a browser.

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea', 'title']);
// Elements whose start tag implicitly closes an open element of the same kind.
const AUTO_CLOSE = { li: ['li'], option: ['option'], p: ['p'], dt: ['dt', 'dd'], dd: ['dt', 'dd'], tr: ['tr'], td: ['td', 'th'], th: ['td', 'th'] };

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', shy: '­' };
export function decode(s) {
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return ENT[e.toLowerCase()] ?? m;
  });
}

function parseAttrs(src) {
  const attrs = {};
  const re = /([^\s"'>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(src))) attrs[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? '');
  return attrs;
}

/**
 * @returns {{tag:string, attrs:Record<string,string>, children:any[], parent:any, text?:string, pos:number}}
 */
export function parse(html) {
  const root = { tag: '#root', attrs: {}, children: [], parent: null, pos: 0 };
  let cur = root;
  let i = 0;
  const n = html.length;
  while (i < n) {
    const lt = html.indexOf('<', i);
    if (lt < 0) {
      cur.children.push({ tag: '#text', text: decode(html.slice(i)), parent: cur });
      break;
    }
    if (lt > i) cur.children.push({ tag: '#text', text: decode(html.slice(i, lt)), parent: cur });
    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4);
      i = end < 0 ? n : end + 3;
      continue;
    }
    if (html[lt + 1] === '!' || html[lt + 1] === '?') {
      const end = html.indexOf('>', lt);
      i = end < 0 ? n : end + 1;
      continue;
    }
    if (html[lt + 1] === '/') {
      const end = html.indexOf('>', lt);
      const name = html.slice(lt + 2, end).trim().toLowerCase();
      // pop to the matching open element (tolerant)
      let p = cur;
      while (p && p.tag !== name && p !== root) p = p.parent;
      if (p && p !== root) cur = p.parent;
      i = end + 1;
      continue;
    }
    // start tag: find the closing '>' outside quotes
    let j = lt + 1;
    let q = null;
    while (j < n) {
      const c = html[j];
      if (q) {
        if (c === q) q = null;
      } else if (c === '"' || c === "'") q = c;
      else if (c === '>') break;
      j++;
    }
    const inner = html.slice(lt + 1, j);
    const nameMatch = /^([a-zA-Z][\w:-]*)/.exec(inner);
    if (!nameMatch) {
      cur.children.push({ tag: '#text', text: '<', parent: cur });
      i = lt + 1;
      continue;
    }
    const tag = nameMatch[1].toLowerCase();
    const attrs = parseAttrs(inner.slice(nameMatch[1].length).replace(/\/$/, ''));
    if (AUTO_CLOSE[tag] && AUTO_CLOSE[tag].includes(cur.tag)) cur = cur.parent;
    const el = { tag, attrs, children: [], parent: cur, pos: lt };
    cur.children.push(el);
    i = j + 1;
    if (RAW.has(tag)) {
      const close = html.toLowerCase().indexOf(`</${tag}`, i);
      const end = close < 0 ? n : close;
      el.children.push({ tag: '#text', text: tag === 'title' || tag === 'textarea' ? decode(html.slice(i, end)) : html.slice(i, end), parent: el });
      const gt = close < 0 ? n : html.indexOf('>', close);
      i = gt < 0 ? n : gt + 1;
      continue;
    }
    if (!VOID.has(tag) && !inner.trim().endsWith('/')) cur = el;
  }
  return root;
}

/** Depth-first list of element nodes. */
export function all(node, pred = () => true, out = []) {
  for (const c of node.children ?? []) {
    if (c.tag === '#text') continue;
    if (pred(c)) out.push(c);
    all(c, pred, out);
  }
  return out;
}

export const byTag = (node, ...tags) => all(node, (e) => tags.includes(e.tag));

/** Text content (no script/style). */
export function text(node) {
  if (node.tag === '#text') return node.text;
  if (node.tag === 'script' || node.tag === 'style' || node.tag === 'template') return '';
  return (node.children ?? []).map(text).join('');
}

export const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

/** True if the element or an ancestor is hidden from everyone (hidden attr, aria-hidden, <template>, inert). */
export function isHidden(el) {
  for (let p = el; p && p.tag !== '#root'; p = p.parent) {
    if (p.attrs && ('hidden' in p.attrs || p.attrs['aria-hidden'] === 'true' || p.tag === 'template' || 'inert' in p.attrs)) return true;
    if (p.tag === 'noscript') return true;
  }
  return false;
}

/** Visible-ish text: skips aria-hidden subtrees and visually-hidden is kept (it is for AT). */
export function accessibleText(node) {
  if (node.tag === '#text') return node.text;
  if (['script', 'style', 'template'].includes(node.tag)) return '';
  if (node.attrs?.['aria-hidden'] === 'true') return '';
  if (node.tag === 'img') return node.attrs.alt ?? '';
  if (node.tag === 'svg') {
    const t = (node.children ?? []).find((c) => c.tag === 'title');
    return node.attrs['aria-label'] ?? (t ? text(t) : '');
  }
  return (node.children ?? []).map(accessibleText).join('');
}

export function ancestor(el, tag) {
  for (let p = el.parent; p && p.tag !== '#root'; p = p.parent) if (p.tag === tag) return p;
  return null;
}

/** Line number of a byte position. */
export function lineOf(html, pos) {
  let line = 1;
  for (let k = 0; k < pos && k < html.length; k++) if (html.charCodeAt(k) === 10) line++;
  return line;
}
