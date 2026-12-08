// Management dashboard: a fully pre-rendered static Astro site.
//
// Environment (all optional):
//   SITE_ORIGIN  e.g. https://numaborelli.github.io   (default '')
//   BASE_PREFIX  e.g. /Claude-Cloud                    (default '')
//   DATA_DIR     the data/ folder to read. Default: <project root>/data.
//                A relative value is resolved against the project root, never the cwd.
//
// The site is served at BASE_PREFIX + '/dashboard/'. Output: apps/dashboard/dist.
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const projectRoot = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));

function normalizePrefix(value) {
  const trimmed = String(value ?? '').trim().replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}` : '';
}

function normalizeOrigin(value) {
  return String(value ?? '').trim().replace(/\/+$/, '');
}

const basePrefix = normalizePrefix(process.env.BASE_PREFIX);
if (/[:\\\s]/.test(basePrefix)) {
  // Git Bash rewrites "/Claude-Cloud" into "C:/Program Files/Git/Claude-Cloud" unless MSYS_NO_PATHCONV=1.
  throw new Error(`BASE_PREFIX must be a URL path such as /Claude-Cloud, got "${process.env.BASE_PREFIX}".`);
}
const siteOrigin = normalizeOrigin(process.env.SITE_ORIGIN);
const base = `${basePrefix}/dashboard/`;
const dataDir = process.env.DATA_DIR
  ? path.resolve(projectRoot, process.env.DATA_DIR)
  : path.join(projectRoot, 'data');

// Values the build-time code needs. Absolute paths are used only to read files;
// pages never print them (they could contain a local user name).
const dashboardEnv = {
  projectRoot,
  dataDir,
  docsDir: path.join(projectRoot, 'docs'),
  base,
  basePrefix,
  siteOrigin,
  buildTime: new Date().toISOString(),
  commit: (process.env.GITHUB_SHA || '').slice(0, 12),
  repoUrl: normalizeOrigin(process.env.REPO_URL || 'https://github.com/NumaBorelli/Claude-Cloud'),
  repoSubdir: 'Dropshipping',
};

export default defineConfig({
  site: siteOrigin || undefined,
  base,
  trailingSlash: 'ignore',
  output: 'static',
  outDir: './dist',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
  vite: {
    define: {
      __DASHBOARD_ENV__: JSON.stringify(dashboardEnv),
    },
  },
});
