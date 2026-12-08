// Build-time environment, injected by astro.config.mjs (vite.define).
/* global __DASHBOARD_ENV__ */
export const ENV = __DASHBOARD_ENV__;

/** Internal link under the dashboard base, e.g. url('stores/') -> '/Claude-Cloud/dashboard/stores/'. */
export function url(path = '') {
  return ENV.base + String(path).replace(/^\/+/, '');
}

/** Link to a file in the public repository (for repo-relative paths such as research/x.md). */
export function repoUrl(repoPath) {
  const clean = String(repoPath).replace(/^\.?\/+/, '');
  return `${ENV.repoUrl}/blob/main/${ENV.repoSubdir}/${clean}`;
}

/** Where the data folder is, described without leaking an absolute local path. */
export function dataDirLabel() {
  const root = ENV.projectRoot.replace(/\\/g, '/').replace(/\/+$/, '');
  const dir = ENV.dataDir.replace(/\\/g, '/').replace(/\/+$/, '');
  if (dir === `${root}/data`) return 'data/ (default)';
  if (dir.startsWith(`${root}/`)) return `${dir.slice(root.length + 1)}/ (DATA_DIR)`;
  return 'a custom DATA_DIR outside the project';
}
