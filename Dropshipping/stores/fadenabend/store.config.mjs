// The one place a store declares its slug. scripts/new-store.mjs rewrites it.
// The store's data comes from data/stores.json (entry with this slug) and
// data/catalog/<slug>.json. Only the reference template uses the DEMO
// fixture ./store.fixture.json, because "_template" is not a registered store.
export const STORE_SLUG = 'fadenabend';
