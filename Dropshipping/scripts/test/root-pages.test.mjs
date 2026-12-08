// Tests for the GitHub Pages root pages (scripts/lib/root-pages.mjs), QA-18.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { root404, rootIndex } from '../lib/root-pages.mjs';

const built = [
  { slug: 'fadenabend', name: 'Fadenabend', status: 'building', path: '/Claude-Cloud/fadenabend/' },
  { slug: 'niton', name: 'Niton', status: 'building', path: '/Claude-Cloud/niton/' },
];

/** Run the 404 page's inline script against a stub DOM for one request path. */
function runScript(html, pathname) {
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const links = [{ href: '' }, { href: '' }];
  const names = [{ textContent: '' }, { textContent: '' }];
  const box = { hidden: true, getElementsByTagName: () => links, querySelectorAll: () => names };
  runInNewContext(script, { location: { pathname }, document: { getElementById: (id) => (id === 'store-home' ? box : null) } });
  return { hidden: box.hidden, hrefs: links.map((l) => l.href), names: names.map((n) => n.textContent) };
}

test('QA-18: the root 404 is German first, then English, and noindex', () => {
  const html = root404({ built, prefix: '/Claude-Cloud' });
  assert.match(html, /<html lang="de">/);
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(html, /<title>Seite nicht gefunden · Page not found<\/title>/);
  const de = html.indexOf('<h1>Seite nicht gefunden</h1>');
  const en = html.indexOf('<h2 lang="en">Page not found</h2>');
  assert.ok(de > 0 && en > de, 'German heading before the English one');
  assert.match(html, /<p lang="en">This page does not exist/);
  assert.equal((html.match(/<h1>/g) ?? []).length, 1, 'one h1');
});

test('QA-18: the root 404 links every built store and the overview', () => {
  const html = root404({ built, prefix: '/Claude-Cloud' });
  assert.match(html, /<li><a href="\/Claude-Cloud\/fadenabend\/">Fadenabend<\/a><\/li>/);
  assert.match(html, /<li><a href="\/Claude-Cloud\/niton\/">Niton<\/a><\/li>/);
  assert.match(html, /<a href="\/Claude-Cloud\/">Übersicht<\/a> <span lang="en">\(overview\)<\/span>/);
  // without a prefix (local build) the links stay root-relative
  const local = root404({ built: [{ ...built[1], path: '/niton/' }], prefix: '' });
  assert.match(local, /<a href="\/niton\/">Niton<\/a>/);
  assert.match(local, /<a href="\/">Übersicht<\/a>/);
  // no stores built: still a valid page with the overview link
  assert.match(root404({ built: [], prefix: '/Claude-Cloud' }), /<ul><li><a href="\/Claude-Cloud\/">Übersicht<\/a>/);
});

test('QA-18: inside a store, the 404 puts that store\'s home link first (de and en)', () => {
  const html = root404({ built, prefix: '/Claude-Cloud' });
  assert.match(html, /<p id="store-home" hidden><a href="\/Claude-Cloud\/">Zur Startseite von <span data-store-name><\/span><\/a><br><a href="\/Claude-Cloud\/" lang="en">Go to the <span data-store-name><\/span> home page<\/a><\/p>/);
  assert.deepEqual(runScript(html, '/Claude-Cloud/niton/products/gone/'), { hidden: false, hrefs: ['/Claude-Cloud/niton/', '/Claude-Cloud/niton/'], names: ['Niton', 'Niton'] });
  assert.equal(runScript(html, '/Claude-Cloud/nowhere/').hidden, true);
  assert.equal(runScript(html, '/elsewhere/niton/').hidden, true);
  const local = root404({ built: [{ ...built[0], path: '/fadenabend/' }], prefix: '' });
  assert.deepEqual(runScript(local, '/fadenabend/x').hrefs, ['/fadenabend/', '/fadenabend/']);
});

test('QA-18: store names cannot break out of the markup or the script', () => {
  const evil = [{ slug: 'x', name: '</script><img src=x onerror=alert(1)>', status: 'building', path: '/p/x/' }];
  const html = root404({ built: evil, prefix: '/p' });
  assert.equal((html.match(/<\/script>/g) ?? []).length, 1, 'only the closing tag of the page script');
  assert.ok(!html.includes('<img'), html);
  assert.equal(runScript(html, '/p/x/y').names[0], evil[0].name, 'the script sets the name as text');
});

test('the root index still lists the built stores', () => {
  const html = rootIndex({ built, liveStores: [], dashboard: true, prefix: '/Claude-Cloud' });
  assert.match(html, /<a href="\/Claude-Cloud\/niton\/">Niton<\/a> <small>\(building\)<\/small>/);
  assert.match(html, /<a href="\/Claude-Cloud\/dashboard\/">Dashboard<\/a>/);
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
});
