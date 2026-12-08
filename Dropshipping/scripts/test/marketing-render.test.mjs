// Tests for helpers of the posting-package renderer (marketing/render.mjs):
// no-break spaces in wrap(), relative cta_url resolution and the per-brand
// caption-box alpha. Importing the module does not start a render.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_CAPTION_BOX_ALPHA, buildUrl, checklistMd, loadBrand, loadFontMetrics, resolveCtaUrl, wrap } from '../../marketing/render.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
/** Monospace stand-in: every character is 10 px wide at any size. */
const mono = { measure: (s) => [...s].length * 10, has: () => true, lineH: (size) => size };
const NBSP = ' ';

test('wrap: a no-break space keeps its words together when breaking', () => {
  // "Format 50 × 70 cm" is 17 characters; at 100 px a line holds 10.
  assert.deepEqual(wrap('Format 50 × 70 cm', mono, 1, 100), ['Format 50', '× 70 cm']);
  assert.deepEqual(wrap(`Format 50${NBSP}×${NBSP}70${NBSP}cm`, mono, 1, 100), ['Format', '50 × 70 cm']);
  // narrow no-break space (U+202F) and figure space (U+2007) too
  assert.deepEqual(wrap('Format 50 × 70 cm', mono, 1, 100), ['Format', '50 × 70 cm']);
  // a unit wider than the line stays whole on its own line (layoutBlock then shrinks the font)
  assert.deepEqual(wrap(`a ${'x'.repeat(6)}${NBSP}${'y'.repeat(6)} b`, mono, 1, 100), ['a', 'xxxxxx yyyyyy', 'b']);
  // explicit line breaks are kept
  assert.deepEqual(wrap(`Bis 198${NBSP}m.\nDaten: © swisstopo`, mono, 1, 200), ['Bis 198 m.', 'Daten: © swisstopo']);
});

test('wrap: the no-break unit is measured as one piece, with the width of a space', () => {
  const fm = loadFontMetrics(join(ROOT, 'marketing', 'fonts', 'Lato-Bold.ttf'));
  assert.equal(fm.ok, true);
  // room for "Tiefe 198" but not "Tiefe 198 m": a plain space breaks before "m", a no-break space moves "198 m" as a whole
  const narrow = fm.measure('Tiefe 198', 76) + 1;
  assert.deepEqual(wrap('Tiefe 198 m', fm, 76, narrow), ['Tiefe 198', 'm']);
  assert.deepEqual(wrap(`Tiefe 198${NBSP}m`, fm, 76, narrow), ['Tiefe', '198 m']);
  // exactly as wide as the same text with a plain space: still one line
  assert.deepEqual(wrap(`Tiefe 198${NBSP}m`, fm, 76, fm.measure('Tiefe 198 m', 76)), ['Tiefe 198 m']);
  for (const line of wrap(`Alle 10${NBSP}m eine Tiefenlinie, bis 198${NBSP}m.`, fm, 76, 400)) assert.ok(!line.includes(NBSP), 'lines are drawn with plain spaces');
});

test('resolveCtaUrl: a relative cta_url resolves against the live store url only', () => {
  const live = { slug: 'niton', status: 'live', url: 'https://niton.example.ch' };
  assert.equal(resolveCtaUrl('products/hoehenlinien-saentis/', live).url?.href, 'https://niton.example.ch/products/hoehenlinien-saentis/');
  assert.equal(resolveCtaUrl('products/hoehenlinien-saentis/', live).kind, 'resolved');
  // a store under a path prefix (GitHub Pages) keeps the prefix; a leading "/" still means the store root
  const pages = { status: 'live', url: 'https://numaborelli.github.io/Claude-Cloud/niton' };
  assert.equal(resolveCtaUrl('/shop/', pages).url?.href, 'https://numaborelli.github.io/Claude-Cloud/niton/shop/');
  assert.equal(resolveCtaUrl('shop/?a=1', pages).url?.href, 'https://numaborelli.github.io/Claude-Cloud/niton/shop/?a=1');
  // not live, no url, or a url that is not http(s): no link
  for (const store of [{ status: 'building', url: 'https://niton.example.ch' }, { status: 'preview', url: 'https://niton.example.ch' }, { status: 'live', url: null }, { status: 'live', url: 'ftp://x.example' }, null]) {
    assert.deepEqual(resolveCtaUrl('products/x/', store), { url: null, kind: 'relative-not-live', raw: 'products/x/' }, JSON.stringify(store));
  }
  // absolute URLs are used as they are; other schemes are refused
  assert.equal(resolveCtaUrl('https://other.example/p', null).kind, 'absolute');
  assert.equal(resolveCtaUrl('javascript:alert(1)', live).kind, 'invalid');
  assert.equal(resolveCtaUrl('', live).kind, 'missing');
  assert.equal(resolveCtaUrl(null, live).kind, 'missing');
});

test('buildUrl adds the UTM parameters to a resolved link', () => {
  const concept = { id: 'niton-e1a', cta_url: 'products/hoehenlinien-saentis/', hook_variant: 'A' };
  const link = buildUrl(concept, { status: 'live', url: 'https://niton.example.ch/' });
  assert.equal(link.url, 'https://niton.example.ch/products/hoehenlinien-saentis/?utm_source=tiktok&utm_medium=organic&utm_campaign=niton-e1a&utm_content=A');
  assert.equal(buildUrl(concept, { status: 'building', url: null }).url, null);
});

test('checklist: link step for a resolved link, a store that is not live yet, and a missing cta_url', () => {
  const brand = { name: 'Niton' };
  const concept = { id: 'c1', cta_url: 'products/seetiefen-zugersee/', hashtags: ['a'] };
  const step7 = (store, c = concept) => checklistMd({ concept: c, lang: 'de', music: null, link: buildUrl(c, store), brand }).split('\n').find((l) => l.startsWith('7. '));
  assert.match(step7({ status: 'live', url: 'https://niton.example.ch' }), /bio link points to https:\/\/niton\.example\.ch\/products\/seetiefen-zugersee\/\./);
  const later = step7({ status: 'building', url: null });
  assert.match(later, /^7\. Link: Link folgt, sobald der Shop live ist\./);
  assert.match(later, /"products\/seetiefen-zugersee\/"/);
  assert.doesNotMatch(later, /no cta_url was set/);
  assert.match(step7(null, { id: 'c2' }), /no cta_url was set in the concept/);
});

test('caption-box alpha: brand kit value, default, and a refused value', () => {
  const nitonNotes = [];
  const niton = loadBrand('niton', { name: 'Niton', niche: 'swiss-map-art-pod' }, null, nitonNotes);
  assert.equal(niton.captionBoxAlpha, 0.7);
  assert.equal(niton.accent, '#1c4b6e', 'the video block does not change the colour lookup');
  assert.equal(DEFAULT_CAPTION_BOX_ALPHA, 0.58);
  assert.equal(loadBrand('fadenabend', { name: 'Fadenabend', niche: 'adult-slow-craft-kits' }, null, []).captionBoxAlpha, 0.58);
  assert.equal(loadBrand('none', null, null, []).captionBoxAlpha, 0.58);
  const dir = mkdtempSync(join(tmpdir(), 'brand-'));
  try {
    writeFileSync(join(dir, 'tokens.json'), JSON.stringify({ accent: '#123456', video: { captionBoxAlpha: 1.5 } }));
    const notes = [];
    assert.equal(loadBrand('x', null, dir, notes).captionBoxAlpha, 0.58);
    assert.ok(notes.some((n) => /captionBoxAlpha must be a number from 0 to 1/.test(n)), notes.join('\n'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
