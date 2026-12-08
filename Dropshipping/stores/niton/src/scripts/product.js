// Product page island (Niton): the Format and Farbe radio groups choose one
// flat catalog variant. The hidden <select name="variant"> stays the single
// source for cart-ui.js (price display and add-to-cart); this script keeps it
// in sync, switches the gallery to the chosen colourway and highlights the
// chosen format in the size diagram. Without JavaScript the first variant
// shows and the add-to-cart button stays disabled (cart-ui enables it).

const page = document.querySelector('[data-product-page]');
const form = /** @type {HTMLFormElement|null} */ (document.querySelector('form[data-add-to-cart]'));
const select = /** @type {HTMLSelectElement|null} */ (form?.querySelector('select[data-variant-select]') ?? null);

if (page && form && select) {
  const checked = (name) => /** @type {HTMLInputElement|null} */ (form.querySelector(`input[name="${name}"]:checked`))?.value ?? null;
  const hasColour = Boolean(form.querySelector('input[name="opt-colour"]'));
  const diagram = document.querySelector('[data-size-format]');
  const frameHint = document.querySelector('[data-frame-hint]');
  const frameText = frameHint?.textContent?.replace(/\s*\d+\s×\s\d+\scm\s*$/, '') ?? '';

  const NBSP = String.fromCharCode(160);
  const sync = () => {
    const format = checked('opt-format');
    const colour = hasColour ? checked('opt-colour') : null;
    const match = [...select.options].find(
      (o) => (!format || o.dataset.format === format) && (!hasColour || o.dataset.colour === colour),
    );
    if (match && select.value !== match.value) {
      select.value = match.value;
      select.dispatchEvent(new Event('change'));
    }
    if (hasColour && colour) {
      for (const el of document.querySelectorAll('[data-colour-group]')) {
        el.toggleAttribute('hidden', /** @type {HTMLElement} */ (el).dataset.colourGroup !== colour);
      }
    }
    if (format && diagram) diagram.setAttribute('data-size-format', format);
    if (format && frameHint) frameHint.textContent = `${frameText} ${format.replace('x', NBSP + '×' + NBSP)}${NBSP}cm`;
  };

  form.addEventListener('change', (e) => {
    const t = /** @type {HTMLElement} */ (e.target);
    if (t instanceof HTMLInputElement && t.name.startsWith('opt-')) sync();
  });
  // Browsers may restore radio state on back/forward navigation.
  sync();
  window.addEventListener('pageshow', sync);
}
