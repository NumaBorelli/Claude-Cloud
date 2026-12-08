// Shop island: filter by category and sort, without reloading.
// Progressive enhancement: without JS every product is listed in catalog order.
// State lives in the URL (?tag=...&sort=...) so filtered views can be linked.

const grid = document.querySelector('[data-product-grid]');
const controls = document.querySelector('[data-shop-controls]');

if (grid && controls) {
  const strings = JSON.parse(document.getElementById('ui-strings')?.textContent || '{}');
  const tagSelect = /** @type {HTMLSelectElement} */ (controls.querySelector('[name="tag"]'));
  const sortSelect = /** @type {HTMLSelectElement} */ (controls.querySelector('[name="sort"]'));
  const count = document.querySelector('[data-shop-count]');
  const none = document.querySelector('[data-shop-none]');
  const cards = /** @type {HTMLElement[]} */ ([...grid.querySelectorAll('[data-product]')]);
  controls.removeAttribute('hidden');

  const params = new URLSearchParams(window.location.search);
  if (params.get('tag') && [...tagSelect.options].some((o) => o.value === params.get('tag'))) tagSelect.value = params.get('tag') || '';
  if (params.get('sort') && [...sortSelect.options].some((o) => o.value === params.get('sort'))) sortSelect.value = params.get('sort') || 'featured';

  const comparators = {
    featured: (a, b) => Number(a.dataset.rank) - Number(b.dataset.rank),
    'price-asc': (a, b) => Number(a.dataset.price) - Number(b.dataset.price) || Number(a.dataset.rank) - Number(b.dataset.rank),
    'price-desc': (a, b) => Number(b.dataset.price) - Number(a.dataset.price) || Number(a.dataset.rank) - Number(b.dataset.rank),
    name: (a, b) => String(a.dataset.title).localeCompare(String(b.dataset.title), document.documentElement.lang),
  };

  function apply() {
    const tag = tagSelect.value;
    const sort = sortSelect.value in comparators ? sortSelect.value : 'featured';
    let visible = 0;
    for (const card of cards) {
      const tags = JSON.parse(card.dataset.tags || '[]');
      const show = !tag || tags.includes(tag);
      card.hidden = !show;
      if (show) visible++;
    }
    grid.append(...[...cards].sort(comparators[sort]));
    if (count) count.textContent = visible === 1 ? strings.shop_count_one : String(strings.shop_count_many || '').replace('{n}', String(visible));
    none?.toggleAttribute('hidden', visible > 0);
    const next = new URLSearchParams();
    if (tag) next.set('tag', tag);
    if (sort !== 'featured') next.set('sort', sort);
    const qs = next.toString();
    history.replaceState(null, '', qs ? `?${qs}` : window.location.pathname);
  }

  controls.addEventListener('change', apply);
  controls.addEventListener('submit', (e) => {
    e.preventDefault();
    apply();
  });
  apply();
}
