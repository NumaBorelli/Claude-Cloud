// Progressive enhancement only: every page is complete without this script.
// 1) sortable tables  2) filter rows  3) tooltips on [data-tip] (hover + keyboard focus)

// ---------------------------------------------------------------- sorting
function sortValue(cell) {
  if (!cell) return '';
  return (cell.dataset.sort ?? cell.textContent ?? '').trim();
}

function sortTable(table, index, th) {
  const tbody = table.tBodies[0];
  if (!tbody) return;
  const dir = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
  for (const other of table.tHead.rows[0].cells) other.removeAttribute('aria-sort');
  th.setAttribute('aria-sort', dir);
  const rows = [...tbody.rows].filter((r) => !r.classList.contains('no-match'));
  const values = rows.map((r) => sortValue(r.cells[index]));
  const numeric = values.every((v) => v === '' || !Number.isNaN(Number(v)));
  const sign = dir === 'ascending' ? 1 : -1;
  const keyed = rows.map((row, i) => ({ row, v: values[i], i }));
  keyed.sort((a, b) => {
    if (a.v === '' && b.v !== '') return 1; // empty values always last
    if (b.v === '' && a.v !== '') return -1;
    const c = numeric ? Number(a.v) - Number(b.v) : a.v.localeCompare(b.v, 'en', { numeric: true, sensitivity: 'base' });
    return c === 0 ? a.i - b.i : c * sign;
  });
  const noMatch = tbody.querySelector('tr.no-match');
  for (const { row } of keyed) tbody.appendChild(row);
  if (noMatch) tbody.appendChild(noMatch);
}

for (const table of document.querySelectorAll('table[data-sortable]')) {
  const head = table.tHead && table.tHead.rows[0];
  if (!head) continue;
  [...head.cells].forEach((th, index) => {
    if (th.hasAttribute('data-nosort')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sort';
    while (th.firstChild) btn.appendChild(th.firstChild);
    th.appendChild(btn);
    btn.addEventListener('click', () => sortTable(table, index, th));
  });
}

// ---------------------------------------------------------------- filtering
for (const bar of document.querySelectorAll('[data-filter-for]')) {
  const table = document.getElementById(bar.dataset.filterFor);
  if (!table || !table.tBodies[0]) continue;
  const tbody = table.tBodies[0];
  const rows = [...tbody.rows].filter((r) => !r.classList.contains('no-match'));
  const controls = [...bar.querySelectorAll('[data-filter]')];
  const count = bar.querySelector('[data-filter-count]');
  const noun = bar.dataset.noun || 'rows';
  const cols = table.tHead ? table.tHead.rows[0].cells.length : 1;

  let noMatch = tbody.querySelector('tr.no-match');
  if (!noMatch) {
    noMatch = document.createElement('tr');
    noMatch.className = 'no-match';
    const td = document.createElement('td');
    td.colSpan = cols;
    td.textContent = 'No rows match these filters.';
    noMatch.appendChild(td);
    noMatch.hidden = true;
    tbody.appendChild(noMatch);
  }

  const apply = () => {
    let shown = 0;
    for (const row of rows) {
      let ok = true;
      for (const c of controls) {
        const key = c.dataset.filter;
        const want = c.value.trim().toLowerCase();
        if (!want) continue;
        if (key === 'q') {
          if (!(row.dataset.q || row.textContent || '').toLowerCase().includes(want)) ok = false;
        } else {
          const have = (row.dataset[key] || '').toLowerCase().split(' ');
          if (!have.includes(want)) ok = false;
        }
        if (!ok) break;
      }
      row.hidden = !ok;
      if (ok) shown += 1;
    }
    noMatch.hidden = shown !== 0;
    if (count) count.textContent = `Showing ${shown} of ${rows.length} ${noun}`;
  };

  for (const c of controls) c.addEventListener(c.tagName === 'INPUT' ? 'input' : 'change', apply);
  const reset = bar.querySelector('[data-filter-reset]');
  if (reset) {
    reset.addEventListener('click', () => {
      for (const c of controls) c.value = '';
      apply();
    });
  }
  bar.hidden = false;
  apply();
}

// ---------------------------------------------------------------- tooltips
const tip = document.createElement('div');
tip.className = 'tooltip';
tip.setAttribute('aria-hidden', 'true'); // the same text is in each element's accessible name or table cell
tip.hidden = true;
document.body.appendChild(tip);
let current = null;

function fill(el) {
  const [first, ...rest] = (el.dataset.tip || '').split('\n');
  tip.replaceChildren();
  const strong = document.createElement('strong');
  strong.textContent = first;
  tip.appendChild(strong);
  if (rest.length) tip.appendChild(document.createTextNode(`\n${rest.join('\n')}`));
}

function place(x, y) {
  const pad = 12;
  const { innerWidth: w, innerHeight: h } = window;
  const r = tip.getBoundingClientRect();
  let left = x + pad;
  let top = y + pad;
  if (left + r.width > w - 8) left = Math.max(8, x - r.width - pad);
  if (top + r.height > h - 8) top = Math.max(8, y - r.height - pad);
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
}

function show(el, x, y) {
  current = el;
  fill(el);
  tip.hidden = false;
  place(x, y);
}

function hide() {
  current = null;
  tip.hidden = true;
}

document.addEventListener('pointerover', (e) => {
  const el = e.target instanceof Element ? e.target.closest('[data-tip]') : null;
  if (el && el !== current) show(el, e.clientX, e.clientY);
  else if (!el && current) hide();
});
document.addEventListener('pointermove', (e) => {
  if (current) place(e.clientX, e.clientY);
});
document.addEventListener('focusin', (e) => {
  const el = e.target instanceof Element ? e.target.closest('[data-tip]') : null;
  if (el) {
    const r = el.getBoundingClientRect();
    show(el, r.left, r.bottom);
  }
});
document.addEventListener('focusout', hide);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') hide();
});
window.addEventListener('scroll', hide, { passive: true });
