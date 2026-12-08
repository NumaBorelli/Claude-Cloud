// Renders docs/STATUS.md and docs/DECISIONS.md with Astro's built-in Markdown
// pipeline (import.meta.glob on .md files). A missing file simply yields no entry.
import { ENV } from './env.js';

const modules = import.meta.glob('../../../../docs/{STATUS,DECISIONS}.md', { eager: true });

function findModule(name) {
  const key = Object.keys(modules).find((k) => k.endsWith(`/${name}`));
  return key ? modules[key] : null;
}

function stripTags(html) {
  return html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();
}

/**
 * Returns { title, html, headings } or null when the file does not exist.
 * - the first <h1> becomes the title (rendered by the page as its section heading)
 * - remaining headings shift down one level (h2 -> h3 …) to fit under that section
 * - relative links point to the file on GitHub; tables get scope and a scroll region
 */
export async function loadDoc(name) {
  const mod = findModule(name);
  if (!mod || typeof mod.compiledContent !== 'function') return null;
  let html = String(await mod.compiledContent());
  let title = '';
  html = html.replace(/<h1[^>]*>([\s\S]*?)<\/h1>/, (_, inner) => {
    title = stripTags(inner);
    return '';
  });
  html = html.replace(/<(\/?)h([1-5])(\s|>)/g, (_, slash, level, rest) => `<${slash}h${Math.min(Number(level) + 1, 6)}${rest}`);
  const docBase = `${ENV.repoUrl}/blob/main/${ENV.repoSubdir}/docs/`;
  html = html.replace(/<a href="([^"]*)"/g, (m, href) => {
    const raw = href.replace(/&amp;/g, '&');
    if (/^https?:\/\//i.test(raw)) return `<a rel="noopener noreferrer" href="${href}"`;
    if (raw.startsWith('#')) return m;
    if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return '<a'; // drop other schemes (mailto:, javascript:, …)
    try {
      return `<a rel="noopener noreferrer" href="${new URL(raw, docBase).href.replace(/&/g, '&amp;')}"`;
    } catch {
      return '<a';
    }
  });
  let tableIndex = 0;
  html = html.replace(/<table(\s[^>]*)?>/g, (m) => {
    tableIndex += 1;
    return `<div class="table-wrap" role="region" tabindex="0" aria-label="${name} table ${tableIndex}">${m}`;
  });
  html = html.replace(/<\/table>/g, '</table></div>');
  html = html.replace(/<thead>([\s\S]*?)<\/thead>/g, (_, inner) => `<thead>${inner.replace(/<th(\s|>)/g, '<th scope="col"$1')}</thead>`);
  return { title, html };
}
