// Analytics adapters. Cookieless providers only; `none` is the default and
// loads nothing. A provider loads only when stores.json configures it with a
// valid public identifier.
//
// stores.json examples:
//   "analytics": { "provider": "none" }
//   "analytics": { "provider": "cloudflare-web-analytics", "token": "<32 hex chars, public beacon token>" }
//   "analytics": { "provider": "goatcounter", "code": "<site code, as in https://CODE.goatcounter.com>" }
//
// The legal privacy page reads the same config and names the provider.

export const ANALYTICS_PROVIDERS = Object.freeze(['none', 'cloudflare-web-analytics', 'goatcounter']);

const CF_TOKEN = /^[a-f0-9]{32}$/i;
const GC_CODE = /^[a-z0-9][a-z0-9-]{0,62}$/;

/**
 * @param {{provider?: string, token?: string, code?: string}|null|undefined} config
 * @returns {string[]} problems; [] when usable
 */
export function validateAnalytics(config) {
  const provider = config?.provider ?? 'none';
  if (!ANALYTICS_PROVIDERS.includes(provider)) return [`unknown analytics provider "${provider}"`];
  if (provider === 'cloudflare-web-analytics' && !CF_TOKEN.test(String(config?.token ?? '')))
    return ['analytics.token must be the 32-character Cloudflare Web Analytics beacon token'];
  if (provider === 'goatcounter' && !GC_CODE.test(String(config?.code ?? '')))
    return ['analytics.code must be the GoatCounter site code (lowercase letters, digits, hyphens)'];
  return [];
}

/**
 * @typedef {object} ScriptTag
 * @property {string} src
 * @property {Record<string, string|boolean>} attrs  attributes besides src (true = boolean attribute)
 */

/**
 * Script tags to place in <head>. Empty when nothing is configured or the
 * config is invalid.
 * @param {{provider?: string, token?: string, code?: string}|null|undefined} config
 * @returns {ScriptTag[]}
 */
export function analyticsScripts(config) {
  if (validateAnalytics(config).length) return [];
  switch (config?.provider) {
    case 'cloudflare-web-analytics':
      return [
        {
          src: 'https://static.cloudflareinsights.com/beacon.min.js',
          attrs: { defer: true, 'data-cf-beacon': JSON.stringify({ token: config.token }) },
        },
      ];
    case 'goatcounter':
      return [
        {
          src: 'https://gc.zgo.at/count.js',
          attrs: { async: true, 'data-goatcounter': `https://${config.code}.goatcounter.com/count` },
        },
      ];
    default:
      return [];
  }
}

/** Origins to list in a Content-Security-Policy / privacy page. @param {any} config */
export function analyticsOrigins(config) {
  return analyticsScripts(config).map((s) => new URL(s.src).origin);
}

/**
 * Browser: record a custom event (GoatCounter only; Cloudflare Web Analytics
 * has no custom events). Silently does nothing when no provider is loaded.
 * @param {string} name  e.g. 'add-to-cart'
 */
export function trackEvent(name) {
  try {
    const gc = /** @type {any} */ (globalThis).goatcounter;
    if (gc && typeof gc.count === 'function') gc.count({ path: `event-${name}`, title: name, event: true });
  } catch {
    /* analytics must never break the store */
  }
}
