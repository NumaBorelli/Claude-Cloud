// Contact island. Without a form provider (contact.form_endpoint) the form
// becomes a mailto: link to the operator's email: nothing is sent to a server.
// With a provider, the form POSTs natively (no JS needed).

const form = /** @type {HTMLFormElement|null} */ (document.querySelector('form[data-mailto]'));
if (form) {
  // Without JavaScript the mail button stays disabled, so the form never puts personal data
  // into a URL (security review S10). The direct email link below the form still works.
  form.querySelector('[data-needs-js]')?.removeAttribute('disabled');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const to = form.dataset.mailto || '';
    const subject = `${form.dataset.subject || 'Message'}${data.get('order') ? ` (${data.get('order')})` : ''}`;
    const body = [String(data.get('message') || ''), '', `${data.get('name') || ''}`, `${data.get('email') || ''}`].join('\n');
    window.location.href = `mailto:${encodeURIComponent(to).replace('%40', '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
}
