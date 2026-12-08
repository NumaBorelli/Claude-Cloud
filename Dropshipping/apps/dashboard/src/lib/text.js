// Safe text helpers: escaping, URL vetting and a tiny Markdown subset for
// free-text fields in data/ (task "how" instructions and similar).
// Everything is escaped first; only http(s) links and repo-relative paths become links.
import { repoUrl } from './env.js';

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Returns the URL if it is an absolute http(s) URL, else null. */
export function safeHttpUrl(value) {
  if (typeof value !== 'string') return null;
  const v = value.trim();
  if (!/^https?:\/\//i.test(v)) return null;
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

/** A repo-relative path such as "research/market/report.md" (no traversal, no scheme). */
export function isRepoPath(value) {
  if (typeof value !== 'string') return false;
  const v = value.trim();
  return /^[\w][\w./-]*$/.test(v) && !v.includes('..') && /[/.]/.test(v);
}

/**
 * Resolve a source/evidence reference to a link target.
 * http(s) URLs as is; repo-relative paths to the file on GitHub; anything else null.
 */
export function linkTarget(value) {
  const http = safeHttpUrl(value);
  if (http) return { href: http, external: true };
  if (isRepoPath(value)) return { href: repoUrl(value), external: true, repo: true };
  return null;
}

/** Short label for a URL: host + trimmed path. */
export function shortUrl(value, max = 48) {
  const http = safeHttpUrl(value);
  if (!http) return String(value ?? '');
  const u = new URL(http);
  let s = u.host.replace(/^www\./, '') + (u.pathname === '/' ? '' : u.pathname) + (u.search || '');
  if (s.length > max) s = `${s.slice(0, max - 1)}…`;
  return s;
}

function inline(text) {
  // text is raw; escape, then apply a few inline rules on the escaped string.
  const codes = [];
  let s = String(text).replace(/`([^`]+)`/g, (_, c) => {
    codes.push(c);
    return `\u0000${codes.length - 1}\u0000`;
  });
  s = escapeHtml(s);
  // [label](url)
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, href) => {
    const raw = href.replace(/&amp;/g, '&');
    const target = linkTarget(raw);
    return target
      ? `<a href="${escapeHtml(target.href)}" rel="noopener noreferrer">${label}</a>`
      : m;
  });
  // bare URLs not already inside an href
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?'"])/g, (m, pre, href) => {
    const target = safeHttpUrl(href.replace(/&amp;/g, '&'));
    return target ? `${pre}<a href="${escapeHtml(target)}" rel="noopener noreferrer">${href}</a>` : m;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${escapeHtml(codes[Number(i)])}</code>`);
  return s;
}

/**
 * Minimal, safe Markdown: paragraphs, "-"/"*" bullet lists, "1." numbered lists,
 * `code`, **bold**, [links](https://…) and bare URLs. Returns an HTML string.
 */
export function mdLite(text) {
  const src = String(text ?? '').replace(/\r\n?/g, '\n').trim();
  if (!src) return '';
  const lines = src.split('\n');
  const out = [];
  let para = [];
  let list = null; // { type: 'ul'|'ol', items: [] }

  const flushPara = () => {
    if (para.length) out.push(`<p>${para.map(inline).join('<br>')}</p>`);
    para = [];
  };
  const flushList = () => {
    if (list) out.push(`<${list.type}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${list.type}>`);
    list = null;
  };

  for (const line of lines) {
    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (bullet || numbered) {
      flushPara();
      const type = bullet ? 'ul' : 'ol';
      if (!list || list.type !== type) {
        flushList();
        list = { type, items: [] };
      }
      list.items.push((bullet || numbered)[1]);
    } else if (!line.trim()) {
      flushPara();
      flushList();
    } else if (list && /^\s{2,}\S/.test(line)) {
      list.items[list.items.length - 1] += ` ${line.trim()}`;
    } else {
      flushList();
      para.push(line.trim());
    }
  }
  flushPara();
  flushList();
  return out.join('\n');
}

/** First sentence-ish preview of a longer text. */
export function preview(text, max = 140) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}
