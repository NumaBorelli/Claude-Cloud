// Base-path logic shared by stores, scripts and tests. Isomorphic.
//
// Environment contract (docs/ARCHITECTURE.md):
//   SITE_ORIGIN  e.g. https://numaborelli.github.io   (default '' = relative URLs only)
//   BASE_PREFIX  e.g. /Claude-Cloud                    (default '')
//   STORE_BASE   optional override of the whole store base, e.g. '/' when a store
//                is served at the root of its own host (Cloudflare Pages project).
// Default store base: BASE_PREFIX + '/' + slug + '/'.

/**
 * '' | '/x' | '/x/y' — never a trailing slash.
 * @param {string|undefined|null} value
 */
export function normalizePrefix(value) {
  const trimmed = String(value ?? '').trim().replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}` : '';
}

/**
 * 'https://host' without a trailing slash, or ''.
 * @param {string|undefined|null} value
 */
export function normalizeOrigin(value) {
  return String(value ?? '').trim().replace(/\/+$/, '');
}

/**
 * A base path with a leading and a trailing slash ('/', '/a/', '/a/b/').
 * @param {string} value
 */
export function normalizeBase(value) {
  const prefix = normalizePrefix(value);
  return `${prefix}/`;
}

/**
 * The base path of a store.
 * @param {string} slug
 * @param {Record<string, string|undefined>} [env]
 */
export function computeStoreBase(slug, env = typeof process !== 'undefined' ? process.env : {}) {
  if (env.STORE_BASE !== undefined && String(env.STORE_BASE).trim() !== '') {
    return normalizeBase(env.STORE_BASE);
  }
  return `${normalizePrefix(env.BASE_PREFIX)}/${slug}/`;
}

/**
 * Join a base ('/a/b/') and a site-relative path ('shop/' or '/shop/').
 * Absolute URLs and protocol-relative/special links are returned unchanged.
 * @param {string} base
 * @param {string} [path]
 */
export function withBase(base, path = '') {
  if (/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(path)) return path;
  const b = base.endsWith('/') ? base : `${base}/`;
  return b + String(path).replace(/^\/+/, '');
}

/**
 * Absolute URL when an origin is known, otherwise the path itself.
 * @param {string} origin  normalized origin or ''
 * @param {string} path    absolute path starting with '/'
 */
export function absoluteUrl(origin, path) {
  if (/^https?:\/\//i.test(path)) return path;
  return origin ? origin + (path.startsWith('/') ? path : `/${path}`) : path;
}

/** Slugs are kebab-case: lowercase letters, digits, single hyphens. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
