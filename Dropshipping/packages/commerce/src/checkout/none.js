// Default provider: the store does not accept orders. Shows an honest panel.

/** @type {import('./types.js').CheckoutProvider} */
const none = {
  id: 'none',
  label: 'Not accepting orders yet',
  implementation: 'builtin',
  capabilities: { multiItem: true, quantities: true, server: false },
  validateConfig: () => [],
  publicConfig: () => ({}),
  canCheckout: () => ({ ok: false, code: 'not-accepting-orders', message: 'This store is not accepting orders yet.' }),
  begin: () => ({ ok: false, code: 'not-accepting-orders', message: 'This store is not accepting orders yet.' }),
};

export default none;
