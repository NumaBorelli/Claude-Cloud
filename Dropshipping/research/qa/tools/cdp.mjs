// Tiny Chrome DevTools Protocol driver (no dependencies; Node >= 22 has WebSocket).
// Launches the locally installed Chrome headless with a throw-away profile.

import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch({ port = 9333 } = {}) {
  const exe = CANDIDATES.find((p) => existsSync(p));
  if (!exe) throw new Error('No Chrome/Edge found; set CHROME_PATH');
  const profile = mkdtempSync(join(tmpdir(), 'qa-chrome-'));
  const proc = spawn(exe, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-sync',
    'about:blank',
  ], { stdio: 'ignore' });
  let info;
  for (let i = 0; i < 100 && !info; i++) {
    await sleep(100);
    info = await fetch(`http://127.0.0.1:${port}/json/version`).then((r) => r.json()).catch(() => null);
  }
  if (!info) throw new Error('Chrome did not start');
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true });
    ws.addEventListener('error', rej, { once: true });
  });
  let seq = 0;
  const pending = new Map();
  const listeners = new Set();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej, method } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(`${method}: ${msg.error.message}`)) : res(msg.result);
    } else for (const l of listeners) l(msg);
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((res, rej) => {
      const id = ++seq;
      pending.set(id, { res, rej, method });
      ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });

  async function newPage() {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const s = (m, p) => send(m, p, sessionId);
    const events = [];
    const on = (fn) => {
      const l = (msg) => msg.sessionId === sessionId && fn(msg);
      listeners.add(l);
      return () => listeners.delete(l);
    };
    on((msg) => events.push(msg));
    await s('Page.enable');
    await s('Runtime.enable');
    await s('Log.enable');
    await s('Network.enable');
    const waitFor = (method, timeout = 15000) =>
      new Promise((res, rej) => {
        const off = on((msg) => {
          if (msg.method === method) {
            off();
            clearTimeout(t);
            res(msg.params);
          }
        });
        const t = setTimeout(() => {
          off();
          rej(new Error(`timeout waiting for ${method}`));
        }, timeout);
      });
    const page = {
      sessionId,
      targetId,
      events,
      send: s,
      async goto(url) {
        events.length = 0;
        const loaded = waitFor('Page.loadEventFired');
        await s('Page.navigate', { url });
        await loaded;
        await sleep(150);
      },
      async reload() {
        events.length = 0;
        const loaded = waitFor('Page.loadEventFired');
        await s('Page.reload', {});
        await loaded;
        await sleep(150);
      },
      async eval(expression) {
        const r = await s('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
        if (r.exceptionDetails) throw new Error(`eval failed: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}\n${expression}`);
        return r.result.value;
      },
      async key(key, opts = {}) {
        const map = { Tab: { code: 'Tab', keyCode: 9 }, Enter: { code: 'Enter', keyCode: 13, text: '\r' }, Escape: { code: 'Escape', keyCode: 27 }, ' ': { code: 'Space', keyCode: 32, text: ' ' }, ArrowRight: { code: 'ArrowRight', keyCode: 39 }, ArrowDown: { code: 'ArrowDown', keyCode: 40 } };
        const k = map[key] ?? { code: key, keyCode: 0 };
        const modifiers = opts.shift ? 8 : 0;
        await s('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code: k.code, windowsVirtualKeyCode: k.keyCode, modifiers });
        if (k.text) await s('Input.dispatchKeyEvent', { type: 'char', key, text: k.text, modifiers });
        await s('Input.dispatchKeyEvent', { type: 'keyUp', key, code: k.code, windowsVirtualKeyCode: k.keyCode, modifiers });
        await sleep(40);
      },
      async viewport(width, height, dpr = 1, mobile = false) {
        await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile });
      },
      async screenshot(full = false) {
        const r = await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full });
        return Buffer.from(r.data, 'base64');
      },
      errors() {
        return events
          .filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error'))
          .map((e) => e.params.exceptionDetails?.exception?.description ?? e.params.exceptionDetails?.text ?? e.params.entry?.text ?? e.params.args?.map((a) => a.value ?? a.description).join(' '));
      },
      /** Bytes received per request since the last navigation (Network.loadingFinished). */
      network() {
        const resp = new Map();
        const reqUrl = new Map();
        for (const e of events) if (e.method === 'Network.requestWillBeSent') reqUrl.set(e.params.requestId, e.params.request.url);
        for (const e of events) if (e.method === 'Network.responseReceived') resp.set(e.params.requestId, { url: e.params.response.url, type: e.params.type, status: e.params.response.status });
        const out = [];
        for (const e of events) if (e.method === 'Network.loadingFinished' && resp.has(e.params.requestId)) out.push({ ...resp.get(e.params.requestId), bytes: e.params.encodedDataLength });
        for (const e of events) if (e.method === 'Network.loadingFailed') out.push({ url: reqUrl.get(e.params.requestId) ?? e.params.requestId, failed: e.params.errorText, canceled: e.params.canceled, type: e.params.type });
        return out;
      },
      close: () => send('Target.closeTarget', { targetId }),
    };
    return page;
  }

  async function close() {
    try {
      await send('Browser.close');
    } catch {
      /* already closed */
    }
    ws.close();
    await sleep(300);
    proc.kill();
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {
      /* Chrome may still hold files on Windows */
    }
  }
  return { newPage, close, version: info.Browser };
}
