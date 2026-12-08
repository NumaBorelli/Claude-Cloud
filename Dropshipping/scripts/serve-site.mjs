#!/usr/bin/env node
// Tiny static server for _site/, mounted under BASE_PREFIX like GitHub Pages.
//
//   node scripts/serve-site.mjs [--port 4322] [--dir _site] [--host 127.0.0.1]
//   then open http://127.0.0.1:4322/<BASE_PREFIX>/
//
// Listens on the loopback interface only (security review S18): _site may have
// been built with a local OPERATOR_JSON. Pass --host 0.0.0.0 only to test from
// another device on a network you trust.
//
// Behaves like GitHub Pages for what matters locally: dir/ -> dir/index.html,
// dir -> 301 dir/, unknown paths -> 404 with _site/404.html, malformed
// percent-encoding -> 400. Local use only. The handler is in lib/static-site.mjs.

import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { normalizePrefix } from '../packages/commerce/src/paths.js';
import { ROOT, log } from './lib/common.mjs';
import { createSiteHandler } from './lib/static-site.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const SITE = join(ROOT, opt('--dir', '_site'));
const port = Number(opt('--port', process.env.PORT || 4322));
const host = opt('--host', '127.0.0.1');
const info = existsSync(join(SITE, 'build.json')) ? JSON.parse(readFileSync(join(SITE, 'build.json'), 'utf8')) : {};
const prefix = normalizePrefix(info.base_prefix ?? process.env.BASE_PREFIX);

createServer(createSiteHandler({ site: SITE, prefix })).listen(port, host, () => {
  log.info(`Serving ${SITE} at http://${host.includes(':') ? `[${host}]` : host}:${port}${prefix}/`);
});
