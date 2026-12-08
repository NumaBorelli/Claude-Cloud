// Static Astro site for one store.
//
// Environment (all optional; see docs/ARCHITECTURE.md):
//   SITE_ORIGIN   e.g. https://numaborelli.github.io (default '': relative URLs, no canonical)
//   BASE_PREFIX   e.g. /Claude-Cloud (default '')
//   STORE_BASE    override the whole base, e.g. '/' for a store at the root of its own host
//   OPERATOR_JSON legal operator identity (secret; missing => placeholders + preview mode)
//   FORCE_PREVIEW set to 1 to force preview mode
// Base = BASE_PREFIX + '/' + slug + '/' unless STORE_BASE is set.
import { defineConfig } from 'astro/config';
import { computeStoreBase, normalizeOrigin } from '@portfolio/commerce/paths';
import { STORE_SLUG } from './store.config.mjs';
import { cspConfig } from './csp.config.mjs';

const site = normalizeOrigin(process.env.SITE_ORIGIN);

export default defineConfig({
  site: site || undefined,
  base: computeStoreBase(STORE_SLUG),
  trailingSlash: 'ignore',
  output: 'static',
  outDir: './dist',
  compressHTML: true,
  build: { format: 'directory', inlineStylesheets: 'auto' },
  devToolbar: { enabled: false },
  // Content-Security-Policy as a <meta> tag on every page (security review S7); see csp.config.mjs.
  security: { csp: cspConfig(STORE_SLUG) },
  // No Markdown pages here; Shiki's inline styles would not pass the CSP anyway.
  markdown: { syntaxHighlight: false },
});
