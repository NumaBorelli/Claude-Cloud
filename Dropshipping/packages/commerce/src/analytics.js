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

const CF_BEACON_SRC = 'https://static.cloudflareinsights.com/beacon.min.js';
/**
 * Where beacon.min.js posts its data when it is embedded manually (as here):
 * "will report back to cloudflareinsights.com/cdn-cgi/rum", so connect-src
 * needs cloudflareinsights.com (https://developers.cloudflare.com/web-analytics/faq/,
 * section on CSP, accessed 2026-12-08).
 */
const CF_COLLECTOR = 'https://cloudflareinsights.com/cdn-cgi/rum';
/** GoatCounter's count.js sends each pageview to the URL in data-goatcounter. @param {string} code */
const gcEndpoint = (code) => `https://${code}.goatcounter.com/count`;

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
          src: CF_BEACON_SRC,
          attrs: { defer: true, 'data-cf-beacon': JSON.stringify({ token: config.token }) },
        },
      ];
    case 'goatcounter':
      return [
        {
          src: 'https://gc.zgo.at/count.js',
          attrs: { async: true, 'data-goatcounter': gcEndpoint(config.code) },
        },
      ];
    default:
      return [];
  }
}

/** Script origins to list in a Content-Security-Policy (script-src) / privacy page. @param {any} config */
export function analyticsOrigins(config) {
  return analyticsScripts(config).map((s) => new URL(s.src).origin);
}

/**
 * Origins the loaded analytics script sends its data to: CSP connect-src (and
 * img-src, since GoatCounter can count with an image). Derived from the tags
 * analyticsScripts() returns, so it is empty exactly when nothing is loaded.
 *   goatcounter               -> https://<code>.goatcounter.com (the data-goatcounter URL)
 *   cloudflare-web-analytics  -> https://cloudflareinsights.com
 * @param {any} config
 * @returns {string[]}
 */
export function analyticsConnectOrigins(config) {
  /** @type {string[]} */
  const origins = [];
  for (const s of analyticsScripts(config)) {
    const gc = s.attrs['data-goatcounter'];
    if (typeof gc === 'string') origins.push(new URL(gc).origin);
    if (s.src === CF_BEACON_SRC) origins.push(new URL(CF_COLLECTOR).origin);
  }
  return [...new Set(origins)];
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
