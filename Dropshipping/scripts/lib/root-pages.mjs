// Root pages of the GitHub Pages staging site (_site/index.html and _site/404.html),
// written by scripts/build-all.mjs. Minimal, noindex, no external assets.
//
// GitHub Pages answers every unknown URL of the whole site with the root
// 404.html, including URLs inside a store (the stores' own 404 pages are only
// used on Cloudflare Pages). The stores speak German, so the root 404 is
// bilingual: German first, then English (QA-18), with links to every store of
// this build.

import { escapeHtml, safeJson } from '../../packages/commerce/src/html.js';

/**
 * @typedef {{slug: string, name: string, status: string, path: string, demo?: boolean}} BuiltSite
 */

/** @param {{built: BuiltSite[], liveStores: {name: string, url: string}[], dashboard: boolean, prefix: string}} p */
export function rootIndex({ built, liveStores, dashboard, prefix }) {
  const rows = [
    ...built.map((s) => `<li><a href="${escapeHtml(s.path)}">${escapeHtml(s.name)}</a> <small>(${escapeHtml(s.demo ? 'demo' : s.status)})</small></li>`),
    ...liveStores.map((s) => `<li><a href="${escapeHtml(s.url)}">${escapeHtml(s.name)}</a> <small>(live)</small></li>`),
  ];
  return rootPage(
    'Portfolio',
    `<h1>Portfolio</h1>
<p>Staging area. Stores listed here are previews and do not accept orders.</p>
${rows.length ? `<ul>${rows.join('')}</ul>` : '<p>No stores yet.</p>'}
${dashboard ? `<p><a href="${escapeHtml(prefix)}/dashboard/">Dashboard</a></p>` : ''}`,
  );
}

/**
 * Bilingual root 404 (German, then English) with a link to each built store and
 * to the overview. When the missing URL lies inside a store, a script puts a
 * link to that store's home page first.
 * @param {{built: BuiltSite[], prefix: string}} p
 */
export function root404({ built, prefix }) {
  const overview = `${prefix}/`;
  const stores = built.map((s) => ({ slug: s.slug, name: s.name, path: s.path }));
  const items = [
    ...stores.map((s) => `<li><a href="${escapeHtml(s.path)}">${escapeHtml(s.name)}</a></li>`),
    `<li><a href="${escapeHtml(overview)}">Übersicht</a> <span lang="en">(overview)</span></li>`,
  ];
  // Finds the store slug in the requested path and shows its home link first.
  const script = `(function(){var p=${safeJson(prefix)},s=${safeJson(stores)};var path=location.pathname;var rest=path.indexOf(p+'/')===0?path.slice(p.length+1):'';var slug=rest.split('/')[0];for(var i=0;i<s.length;i++){if(s[i].slug===slug){var box=document.getElementById('store-home');var links=box.getElementsByTagName('a');for(var j=0;j<links.length;j++){links[j].href=s[i].path;}var names=box.querySelectorAll('[data-store-name]');for(var k=0;k<names.length;k++){names[k].textContent=s[i].name;}box.hidden=false;break;}}})();`;
  return rootPage(
    'Seite nicht gefunden · Page not found',
    `<h1>Seite nicht gefunden</h1>
<p>Diese Seite gibt es nicht oder nicht mehr. Vielleicht hilft einer dieser Links weiter.</p>
<h2 lang="en">Page not found</h2>
<p lang="en">This page does not exist, or no longer exists. One of these links may help.</p>
<p id="store-home" hidden><a href="${escapeHtml(overview)}">Zur Startseite von <span data-store-name></span></a><br><a href="${escapeHtml(overview)}" lang="en">Go to the <span data-store-name></span> home page</a></p>
<ul>${items.join('')}</ul>
<script>${script}</script>`,
    'de',
  );
}

/** @param {string} title @param {string} body @param {string} [lang] */
export function rootPage(title, body, lang = 'en') {
  return `<!doctype html>
<html lang="${escapeHtml(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(title)}</title>
<style>body{font:16px/1.6 system-ui,sans-serif;max-width:40rem;margin:3rem auto;padding:0 1rem;color:#1d1b18;background:#faf8f5}a{color:#1f5a50}small{color:#5c5750}h2{font-size:1.25rem;margin-top:2rem}</style>
</head>
<body>
${body}
</body>
</html>
`;
}
