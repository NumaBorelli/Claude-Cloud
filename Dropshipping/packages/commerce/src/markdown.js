// Minimal, safe Markdown renderer for catalog copy (description_md, FAQ answers).
// Supports: paragraphs, ## / ### / #### headings, - and 1. lists, **bold**,
// *italic*, `code`, [text](url) links (http(s), mailto and relative only;
// protocol-relative "//host" links are not links), hard line breaks.
// Everything else is escaped text. No raw HTML passes through.

import { escapeHtml } from './html.js';

/**
 * @param {string} text  already-escaped text
 */
function inline(text) {
  return text
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label, href) => {
      const url = String(href).replace(/&amp;/g, '&');
      if (!/^(https?:\/\/|mailto:|\/|\.{0,2}\/|#)/i.test(url) || /^javascript:/i.test(url)) return label;
      // Protocol-relative links ("//host/...") and backslashes (browsers read
      // "/\host" as "//host") would leave the site while looking internal:
      // rendered as plain text. Write external links as https://. (S16)
      if (url.startsWith('//') || url.includes('\\')) return label;
      const external = /^https?:\/\//i.test(url);
      return `<a href="${escapeHtml(url)}"${external ? ' rel="noopener noreferrer"' : ''}>${label}</a>`;
    });
}

/**
 * Render Markdown to HTML. Headings are shifted so the highest level is
 * `minHeading` (default h2; a product page has its own h1).
 * @param {string|null|undefined} md
 * @param {{minHeading?: number}} [opts]
 * @returns {string}
 */
export function renderMarkdown(md, opts = {}) {
  const minHeading = opts.minHeading ?? 2;
  const lines = String(md ?? '').replace(/\r\n?/g, '\n').split('\n');
  /** @type {string[]} */
  const out = [];
  /** @type {string[]} */
  let para = [];
  /** @type {{type: 'ul'|'ol', items: string[]}|null} */
  let list = null;

  const flushPara = () => {
    if (para.length) out.push(`<p>${para.map((l) => inline(escapeHtml(l))).join('<br>')}</p>`);
    para = [];
  };
  const flushList = () => {
    if (list) out.push(`<${list.type}>${list.items.map((i) => `<li>${inline(escapeHtml(i))}</li>`).join('')}</${list.type}>`);
    list = null;
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    const ul = /^\s*[-*+]\s+(.*)$/.exec(line);
    const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (!line.trim()) {
      flushPara();
      flushList();
    } else if (heading) {
      flushPara();
      flushList();
      const level = Math.min(6, Math.max(minHeading, heading[1].length + minHeading - 1));
      out.push(`<h${level}>${inline(escapeHtml(heading[2]))}</h${level}>`);
    } else if (ul || ol) {
      flushPara();
      const type = ul ? 'ul' : 'ol';
      if (list && list.type !== type) flushList();
      if (!list) list = { type, items: [] };
      list.items.push(/** @type {RegExpExecArray} */ (ul || ol)[1]);
    } else {
      flushList();
      para.push(line.trim());
    }
  }
  flushPara();
  flushList();
  return out.join('\n');
}

/**
 * Plain text from Markdown (for meta descriptions and the search index).
 * @param {string|null|undefined} md
 */
export function markdownToText(md) {
  return String(md ?? '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#*`>_]/g, '')
    .replace(/^\s*[-+]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}
