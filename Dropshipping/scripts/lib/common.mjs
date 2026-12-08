// Shared helpers for the platform scripts (Node 22, no dependencies).
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The Dropshipping/ project root (parent of scripts/). */
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DATA = join(ROOT, 'data');
export const SITE_DIR = join(ROOT, '_site');

/** Store statuses that are built and deployed (GitHub Pages staging or Cloudflare). */
export const BUILD_STATUSES = Object.freeze(['building', 'preview', 'live']);

/**
 * @param {string} file
 * @param {any} [fallback]  returned when the file does not exist
 */
export function readJson(file, fallback) {
  if (!existsSync(file)) {
    if (fallback !== undefined) return fallback;
    throw new Error(`Missing file: ${file}`);
  }
  return JSON.parse(readFileSync(file, 'utf8'));
}

/** Write JSON with 2-space indentation and a trailing newline (LF). */
export function writeJson(file, data) {
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

/** Load a .env file from the project root into process.env (existing vars win). */
export function loadDotEnv() {
  const file = join(ROOT, '.env');
  if (existsSync(file) && typeof process.loadEnvFile === 'function') process.loadEnvFile(file);
}

/** Today's date YYYY-MM-DD (UTC). */
export function today() {
  return new Date().toISOString().slice(0, 10);
}

/** Path relative to ROOT with forward slashes, for messages. */
export function rel(p) {
  return p.startsWith(ROOT) ? p.slice(ROOT.length + 1).replace(/\\/g, '/') : p.replace(/\\/g, '/');
}

/**
 * Run `npm <args>` in a directory, streaming output. Resolves with the exit code.
 * Uses the npm CLI that launched this script when available (no shell needed).
 * @param {string[]} args
 * @param {{cwd: string, env?: NodeJS.ProcessEnv}} opts
 * @returns {Promise<number>}
 */
export function runNpm(args, { cwd, env = process.env }) {
  const npmCli = process.env.npm_execpath;
  const useCli = npmCli && /\.c?js$/.test(npmCli) && existsSync(npmCli);
  const command = useCli ? process.execPath : process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const argv = useCli ? [npmCli, ...args] : args;
  return new Promise((resolvePromise) => {
    const child = spawn(command, argv, {
      cwd,
      env,
      stdio: 'inherit',
      shell: !useCli && process.platform === 'win32',
    });
    child.on('close', (code) => resolvePromise(code ?? 1));
    child.on('error', () => resolvePromise(1));
  });
}

/** Minimal coloured logging (no colours on CI logs that don't support them). */
const color = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code, s) => (color ? `\u001b[${code}m${s}\u001b[0m` : s);
export const log = {
  info: (s) => console.log(s),
  ok: (s) => console.log(paint(32, `ok    ${s}`)),
  warn: (s) => console.log(paint(33, `warn  ${s}`)),
  error: (s) => console.error(paint(31, `error ${s}`)),
  step: (s) => console.log(paint(36, `\n== ${s}`)),
};

/** GitHub Actions annotations when running in CI. */
export const gh = {
  error: (msg, file) => process.env.GITHUB_ACTIONS && console.log(`::error${file ? ` file=${file}` : ''}::${msg}`),
  warning: (msg, file) => process.env.GITHUB_ACTIONS && console.log(`::warning${file ? ` file=${file}` : ''}::${msg}`),
  notice: (msg) => process.env.GITHUB_ACTIONS && console.log(`::notice::${msg}`),
};
