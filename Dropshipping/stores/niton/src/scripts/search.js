// Search island: client-side search over <base>search-index.json (built at
// build time). Query in the URL (?q=...), so results can be linked.

import { formatSearchPrice, searchIndex } from '@portfolio/commerce/search';
import { base, h, money, strings, fill } from './cart-ui.js';

const form = /** @type {HTMLFormElement|null} */ (document.querySelector('[data-search-form]'));
const input = /** @type {HTMLInputElement|null} */ (form?.querySelector('input[name="q"]') ?? null);
const results = document.querySelector('[data-search-results]');
const status = document.querySelector('[data-search-status]');

/** @type {Promise<any[]>|null} */
let indexPromise = null;
const loadIndex = () =>
  (indexPromise ??= fetch(`${base}search-index.json`, { credentials: 'same-origin' })
    .then((r) => (r.ok ? r.json() : []))
    .catch(() => []));

async function run(query, push = false) {
  if (!results || !status) return;
  const q = query.trim();
  if (push) {
    const url = new URL(window.location.href);
    if (q) url.searchParams.set('q', q);
    else url.searchParams.delete('q');
    history.replaceState(null, '', url);
  }
  if (!q) {
    results.replaceChildren();
    status.textContent = strings.search_hint;
    return;
  }
  const hits = searchIndex(await loadIndex(), q);
  status.textContent = hits.length
    ? hits.length === 1
      ? fill(strings.search_results_one, { q })
      : fill(strings.search_results_many, { q, n: hits.length })
    : fill(strings.search_none, { q });
  results.replaceChildren(
    ...hits.map((hit) =>
      h('li', { class: 'search-hit' }, [
        h('a', { href: hit.url }, [
          hit.image
            ? h('img', { src: hit.image, alt: '', width: '72', height: '90', loading: 'lazy' })
            : h('span', { class: 'line-thumb-fallback', 'aria-hidden': 'true' }, [hit.title.slice(0, 1).toUpperCase()]),
          h('span', { class: 'search-hit-text' }, [
            h('span', { class: 'search-hit-title' }, [hit.title]),
            hit.subtitle ? h('span', { class: 'search-hit-sub' }, [hit.subtitle]) : null,
            // 'ab CHF 34.90' when the variants differ in price, like the product cards (QA-10)
            hit.price !== null ? h('span', { class: 'search-hit-price' }, [formatSearchPrice(hit, money, strings.price_from)]) : null,
          ]),
        ]),
      ]),
    ),
  );
}

if (form && input) {
  const initial = new URLSearchParams(window.location.search).get('q') || '';
  input.value = initial;
  let timer = 0;
  input.addEventListener('input', () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => run(input.value, true), 150);
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    run(input.value, true);
  });
  run(initial);
}
