import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEGAL_PAGES,
  LEGAL_LANGS,
  EU_EEA_COUNTRIES,
  hasEuMarket,
  legalTitle,
  renderLegalPage,
} from '../src/legal/index.js';

// Obviously fake operator data, never real personal data.
const operator = {
  legal_name: 'Example Seller',
  street: 'Musterstrasse 1',
  postal_code: '8000',
  city: 'Zurich',
  country: 'CH',
  email: 'seller@example.com',
  phone: null,
  vat_id: null,
};

const policies = {
  ships_to: ['CH'],
  ships_from: 'China',
  processing_days: '1-3',
  delivery_days: '10-18',
  shipping_fee: { amount: 4.9, currency: 'CHF' },
  free_shipping_from: { amount: 60, currency: 'CHF' },
  duties: 'customer',
  returns_window_days: 14,
  return_shipping_paid_by: 'customer',
  refund_days: 14,
  return_to: 'CN',
};

function makeStore(overrides = {}) {
  return {
    slug: 'demo-store',
    name: 'Demo Store',
    markets: ['CH'],
    currency: 'CHF',
    languages: ['en'],
    checkout: { provider: 'none', status: 'awaiting-configuration' },
    analytics: { provider: 'none' },
    ...overrides,
  };
}

function ctx(overrides = {}) {
  return {
    lang: 'en',
    store: makeStore(),
    operator: null,
    siteUrl: '/Claude-Cloud/demo-store/',
    hosting: 'github-pages',
    preview: true,
    updated: '2026-12-08',
    ...overrides,
  };
}

test('exports the documented constants', () => {
  assert.deepEqual([...LEGAL_PAGES], ['impressum', 'privacy', 'terms', 'shipping', 'returns']);
  assert.deepEqual([...LEGAL_LANGS], ['en', 'de']);
  assert.equal(EU_EEA_COUNTRIES.length, 30);
  assert.ok(EU_EEA_COUNTRIES.includes('DE'));
  assert.ok(!EU_EEA_COUNTRIES.includes('CH'));
});

test('hasEuMarket', () => {
  assert.equal(hasEuMarket(['CH']), false);
  assert.equal(hasEuMarket(['CH', 'de']), true);
  assert.equal(hasEuMarket(['LI']), true);
  assert.equal(hasEuMarket(undefined), false);
  assert.equal(hasEuMarket([]), false);
});

test('legalTitle in both languages, unknown language falls back to en', () => {
  assert.equal(legalTitle('privacy', 'en'), 'Privacy policy');
  assert.equal(legalTitle('privacy', 'de'), 'Datenschutzerklärung');
  assert.equal(legalTitle('terms', 'de'), 'Allgemeine Geschäftsbedingungen (AGB)');
  assert.equal(legalTitle('returns', 'fr'), 'Returns and warranty');
  assert.throws(() => legalTitle('nope', 'en'));
});

test('renderLegalPage throws on an unknown page', () => {
  assert.throws(() => renderLegalPage('nope', ctx()), /Unknown legal page/);
});

test('every page renders in every language, with and without operator, for every provider', () => {
  const providers = ['none', 'paypal-standard-cart', 'stripe-payment-links', 'some-future-provider'];
  const analytics = ['none', 'cloudflare-web-analytics', 'goatcounter'];
  for (const page of LEGAL_PAGES) {
    for (const lang of [...LEGAL_LANGS, 'fr']) {
      for (const op of [null, operator]) {
        for (const provider of providers) {
          for (const a of analytics) {
            for (const markets of [['CH'], ['CH', 'DE', 'AT']]) {
              const store = makeStore({ markets, checkout: { provider }, analytics: { provider: a }, policies });
              const out = renderLegalPage(page, ctx({ lang, operator: op, store }));
              assert.equal(out.page, page);
              assert.equal(out.lang, lang === 'fr' ? 'en' : lang);
              assert.equal(typeof out.html, 'string');
              assert.ok(out.html.length > 200);
              assert.ok(Array.isArray(out.toc) && out.toc.length > 0);
              assert.ok(!/<h1/i.test(out.html), 'no h1 in legal html');
              assert.ok(!/<script/i.test(out.html), 'no script in legal html');
              assert.ok(!/style=/i.test(out.html), 'no inline styles');
              for (const entry of out.toc) assert.ok(out.html.includes(`id="${entry.id}"`));
            }
          }
        }
      }
    }
  }
});

test('missing operator renders placeholders', () => {
  for (const lang of LEGAL_LANGS) {
    for (const page of ['impressum', 'privacy', 'terms']) {
      const out = renderLegalPage(page, ctx({ lang, operator: null }));
      assert.ok(out.html.includes('legal-placeholder'), `${page}/${lang} shows a placeholder`);
      assert.ok(out.placeholders.includes('operator.legal_name'), `${page}/${lang} lists operator.legal_name`);
    }
    // Shipping and returns (CH-only) need only the contact email; the EU
    // withdrawal section of the returns page also needs the full identity.
    for (const page of ['shipping', 'returns']) {
      const out = renderLegalPage(page, ctx({ lang, operator: null }));
      assert.ok(out.html.includes('legal-placeholder'));
      assert.ok(out.placeholders.includes('operator.email'), `${page}/${lang} lists operator.email`);
    }
    const euReturns = renderLegalPage('returns', ctx({ lang, operator: null, store: makeStore({ markets: ['CH', 'DE'] }) }));
    assert.ok(euReturns.placeholders.includes('operator.legal_name'));
  }
  const de = renderLegalPage('impressum', ctx({ lang: 'de', operator: null }));
  assert.ok(de.html.includes('[Fehlt: '));
  const en = renderLegalPage('impressum', ctx({ lang: 'en', operator: null }));
  assert.ok(en.html.includes('[Missing: '));
  assert.ok(en.html.includes('data-placeholder="operator.legal_name"'));
});

test('placeholders are unique and in a stable order', () => {
  const a = renderLegalPage('returns', ctx({ operator: null }));
  const b = renderLegalPage('returns', ctx({ operator: null }));
  assert.deepEqual(a.placeholders, b.placeholders);
  assert.equal(new Set(a.placeholders).size, a.placeholders.length);
});

test('complete operator and policies give zero placeholders for a CH-only store', () => {
  for (const lang of LEGAL_LANGS) {
    for (const provider of ['none', 'paypal-standard-cart', 'stripe-payment-links']) {
      for (const page of LEGAL_PAGES) {
        const store = makeStore({ checkout: { provider }, policies });
        const out = renderLegalPage(page, ctx({ lang, operator, store, preview: false }));
        assert.deepEqual(out.placeholders, [], `${page}/${lang}/${provider} has no placeholders`);
        assert.ok(!out.html.includes('legal-placeholder'));
      }
    }
  }
});

test('missing policies are placeholders', () => {
  const out = renderLegalPage('shipping', ctx({ operator, store: makeStore() }));
  for (const key of ['policies.ships_from', 'policies.processing_days', 'policies.delivery_days', 'policies.shipping_fee', 'policies.duties']) {
    assert.ok(out.placeholders.includes(key), key);
  }
  const ret = renderLegalPage('returns', ctx({ operator, store: makeStore() }));
  for (const key of ['policies.returns_window_days', 'policies.return_shipping_paid_by', 'policies.refund_days', 'policies.return_to']) {
    assert.ok(ret.placeholders.includes(key), key);
  }
});

test('return address country is stated (research A7/A8)', () => {
  const out = renderLegalPage('returns', ctx({ operator, store: makeStore({ policies }) }));
  assert.match(out.html, /Returns go to an address in: China\./);
  const de = renderLegalPage('returns', ctx({ lang: 'de', operator, store: makeStore({ policies }) }));
  assert.match(de.html, /Rücksendungen gehen an eine Adresse in: China\./);
});

test('EU stores: phone, withdrawal function and analytics consent are required', () => {
  const eu = makeStore({ markets: ['CH', 'DE'], policies, analytics: { provider: 'goatcounter' } });
  const imp = renderLegalPage('impressum', ctx({ operator, store: eu }));
  assert.ok(imp.placeholders.includes('operator.phone'));
  const impCh = renderLegalPage('impressum', ctx({ operator, store: makeStore({ policies }) }));
  assert.ok(!impCh.placeholders.includes('operator.phone'));

  const ret = renderLegalPage('returns', ctx({ operator, store: eu }));
  assert.ok(ret.placeholders.includes('policies.withdrawal_url'));
  const retOk = renderLegalPage('returns', ctx({ operator, store: makeStore({ markets: ['DE'], policies: { ...policies, withdrawal_url: 'https://example.com/withdraw/' } }) }));
  assert.ok(!retOk.placeholders.includes('policies.withdrawal_url'));
  assert.ok(retOk.html.includes('href="https://example.com/withdraw/"'));

  const priv = renderLegalPage('privacy', ctx({ operator, store: eu }));
  assert.ok(priv.placeholders.includes('analytics.eu_consent'));
  const privOk = renderLegalPage('privacy', ctx({ operator, store: makeStore({ markets: ['DE'], policies, analytics: { provider: 'goatcounter', eu_consent: true } }) }));
  assert.ok(!privOk.placeholders.includes('analytics.eu_consent'));
  assert.match(privOk.html, /Art\. 6\(1\)\(a\) GDPR/);
  const privNone = renderLegalPage('privacy', ctx({ operator, store: makeStore({ markets: ['DE'], policies }) }));
  assert.ok(!privNone.placeholders.includes('analytics.eu_consent'));
});

test('disclosure abroad names countries and the legal basis (FADP Art. 19 para. 4)', () => {
  const store = makeStore({ policies, checkout: { provider: 'paypal-standard-cart' }, analytics: { provider: 'goatcounter' } });
  const out = renderLegalPage('privacy', ctx({ operator, store }));
  assert.match(out.html, /GitHub, Inc\. \(hosting\), USA/);
  assert.match(out.html, /GoatCounter \(analytics\), EU/);
  assert.match(out.html, /Art\. 17 para\. 1 lit\. b no\. 1 FADP/);
  assert.match(out.html, /dispatch location: China/);
  const de = renderLegalPage('privacy', ctx({ lang: 'de', operator, store }));
  assert.match(de.html, /Art\. 17 Abs\. 1 lit\. b Ziff\. 1 DSG/);
});

test('warranty is never excluded and defective returns cost the customer nothing', () => {
  for (const lang of LEGAL_LANGS) {
    const terms = renderLegalPage('terms', ctx({ lang, operator, store: makeStore({ policies }) }));
    assert.match(terms.html, lang === 'en' ? /do not exclude or limit it/ : /weder aus noch schränken wir sie ein/);
    const ret = renderLegalPage('returns', ctx({ lang, operator, store: makeStore({ policies }) }));
    assert.match(ret.html, lang === 'en' ? /never bear return costs for defective products/ : /tragen Sie nie Rücksendekosten/);
  }
});

test('language clause only when the store has several languages', () => {
  const one = renderLegalPage('terms', ctx({ operator, store: makeStore({ policies }) }));
  assert.ok(!/version prevails/.test(one.html));
  const two = renderLegalPage('terms', ctx({ operator, store: makeStore({ policies, languages: ['de', 'en'] }) }));
  assert.match(two.html, /the German version prevails/);
  const twoDe = renderLegalPage('terms', ctx({ lang: 'de', operator, store: makeStore({ policies, languages: ['de', 'en'] }) }));
  assert.match(twoDe.html, /gilt die Fassung auf Deutsch/);
});

test('future provider ids keep the provider texts (e.g. server-backed Stripe Checkout)', () => {
  const store = makeStore({ policies, checkout: { provider: 'stripe-checkout-worker' } });
  const out = renderLegalPage('privacy', ctx({ operator, store }));
  assert.ok(!out.placeholders.includes('checkout.provider'));
  assert.match(out.html, /payment page operated by Stripe/);
  const terms = renderLegalPage('terms', ctx({ operator, store }));
  assert.ok(!/Each checkout covers one product/.test(terms.html));
});

test('optional legal form and UID are shown in the Impressum when provided', () => {
  const out = renderLegalPage('impressum', ctx({ operator: { ...operator, legal_form: 'Sole proprietorship', uid: 'CHE-000.000.000' } }));
  assert.ok(out.html.includes('Legal form: Sole proprietorship'));
  assert.ok(out.html.includes('(UID): CHE-000.000.000'));
  // G1: without legal_form the Impressum states the default (sole proprietorship).
  const plain = renderLegalPage('impressum', ctx({ operator }));
  assert.ok(plain.html.includes('Legal form: sole proprietorship (Einzelunternehmen)'));
  assert.ok(!plain.html.includes('(UID)'));
  const registered = renderLegalPage('impressum', ctx({ operator: { ...operator, commercial_register: 'Example register entry' } }));
  assert.ok(registered.html.includes('Commercial register: Example register entry'));
});

test('late delivery: customer can cancel after an agreed additional period', () => {
  const out = renderLegalPage('shipping', ctx({ operator, store: makeStore({ policies }) }));
  assert.match(out.html, /you can cancel the order for the products not received/);
});

test('returns_window_days 0 is a valid value (no voluntary returns), not a placeholder', () => {
  const store = makeStore({ policies: { ...policies, returns_window_days: 0 } });
  const out = renderLegalPage('returns', ctx({ operator, store }));
  assert.ok(!out.placeholders.includes('policies.returns_window_days'));
  assert.match(out.html, /do not take back products that are free of defects/);
});

test('operator data is escaped (no HTML injection)', () => {
  const evil = { ...operator, legal_name: '<script>alert(1)</script>', street: '"><img src=x onerror=alert(1)>' };
  for (const lang of LEGAL_LANGS) {
    for (const page of LEGAL_PAGES) {
      const out = renderLegalPage(page, ctx({ lang, operator: evil, store: makeStore({ policies, name: '<b>Shop</b>' }) }));
      assert.ok(!out.html.includes('<script>'), `${page}/${lang} has no raw script tag`);
      assert.ok(!out.html.includes('<img'), `${page}/${lang} has no injected img`);
      assert.ok(!out.html.includes('<b>Shop</b>'));
    }
  }
  const imp = renderLegalPage('impressum', ctx({ operator: evil }));
  assert.ok(imp.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
});

test('EU sections only when markets include an EU/EEA country', () => {
  const ch = makeStore({ policies, checkout: { provider: 'paypal-standard-cart' } });
  const eu = makeStore({ policies, markets: ['CH', 'DE'], checkout: { provider: 'paypal-standard-cart' } });
  for (const lang of LEGAL_LANGS) {
    const retCh = renderLegalPage('returns', ctx({ lang, operator, store: ch }));
    const retEu = renderLegalPage('returns', ctx({ lang, operator, store: eu }));
    assert.ok(!retCh.html.includes('id="eu-withdrawal"'));
    assert.ok(retEu.html.includes('id="eu-withdrawal"'));
    assert.ok(retEu.html.includes('2011/83/EU'));
    assert.ok(retEu.html.includes('2019/771'));

    const privCh = renderLegalPage('privacy', ctx({ lang, operator, store: ch }));
    const privEu = renderLegalPage('privacy', ctx({ lang, operator, store: eu }));
    assert.ok(!privCh.html.includes('id="eu"'));
    assert.ok(!privCh.placeholders.includes('operator.eu_representative'));
    assert.ok(privEu.html.includes('id="eu"'));
    assert.ok(privEu.placeholders.includes('operator.eu_representative'));

    const termsCh = renderLegalPage('terms', ctx({ lang, operator, store: ch }));
    const termsEu = renderLegalPage('terms', ctx({ lang, operator, store: eu }));
    assert.ok(!termsCh.html.includes('id="eu"'));
    assert.ok(termsEu.html.includes('id="eu"'));
  }
  // A configured EU representative removes the placeholder.
  const withRep = makeStore({ markets: ['DE'], policies: { ...policies, eu_representative: 'Example Rep GmbH, Berlin' } });
  const priv = renderLegalPage('privacy', ctx({ operator, store: withRep }));
  assert.ok(!priv.placeholders.includes('operator.eu_representative'));
  assert.ok(priv.html.includes('Example Rep GmbH, Berlin'));
});

test('preview note only in preview mode', () => {
  for (const lang of LEGAL_LANGS) {
    for (const page of LEGAL_PAGES) {
      const pre = renderLegalPage(page, ctx({ lang, preview: true }));
      const live = renderLegalPage(page, ctx({ lang, preview: false, operator }));
      assert.ok(pre.html.startsWith('<p class="legal-note">'), `${page}/${lang} preview note first`);
      assert.ok(!live.html.includes('legal-note'), `${page}/${lang} no note when not preview`);
    }
  }
});

test('no link to the discontinued EU ODR platform', () => {
  const store = makeStore({ markets: ['CH', 'DE', 'FR'], policies, checkout: { provider: 'paypal-standard-cart' } });
  for (const lang of LEGAL_LANGS) {
    for (const page of LEGAL_PAGES) {
      const out = renderLegalPage(page, ctx({ lang, operator, store }));
      assert.ok(!/ec\.europa\.eu\/consumers\/odr/i.test(out.html));
      assert.ok(!/\bODR\b/.test(out.html));
    }
  }
});

test('never mentions an "adult account holder"', () => {
  for (const lang of LEGAL_LANGS) {
    for (const page of LEGAL_PAGES) {
      const out = renderLegalPage(page, ctx({ lang, operator }));
      assert.ok(!/adult/i.test(out.html));
    }
  }
});

test('VAT statement depends on vat_id', () => {
  const store = makeStore({ policies, checkout: { provider: 'paypal-standard-cart' } });
  const noVat = renderLegalPage('terms', ctx({ operator, store }));
  assert.match(noVat.html, /not registered for Swiss value added tax/);
  const withVat = renderLegalPage('terms', ctx({ operator: { ...operator, vat_id: 'CHE-000.000.000 MWST' }, store }));
  assert.match(withVat.html, /include Swiss value added tax/);
  const imp = renderLegalPage('impressum', ctx({ operator: { ...operator, vat_id: 'CHE-000.000.000 MWST' }, store }));
  assert.ok(imp.html.includes('CHE-000.000.000 MWST'));
  const de = renderLegalPage('terms', ctx({ lang: 'de', operator, store }));
  assert.match(de.html, /nicht im schweizerischen Mehrwertsteuerregister eingetragen/);
});

test('optional phone is shown only when provided', () => {
  const without = renderLegalPage('impressum', ctx({ operator }));
  assert.ok(!without.html.includes('Phone:'));
  const withPhone = renderLegalPage('impressum', ctx({ operator: { ...operator, phone: '+41 00 000 00 00' } }));
  assert.ok(withPhone.html.includes('Phone: +41 00 000 00 00'));
});

test('shipping formats money with Intl and renders day ranges', () => {
  const store = makeStore({ policies });
  const en = renderLegalPage('shipping', ctx({ operator, store }));
  assert.match(en.html, /CHF\s4\.90/);
  assert.match(en.html, /CHF\s60\.00/);
  assert.ok(en.html.includes('10–18'));
  assert.ok(en.html.includes('Switzerland'));
  const de = renderLegalPage('shipping', ctx({ lang: 'de', operator, store }));
  assert.ok(de.html.includes('Schweiz'));
  const free = renderLegalPage('shipping', ctx({ operator, store: makeStore({ policies: { ...policies, shipping_fee: { amount: 0, currency: 'CHF' } } }) }));
  assert.match(free.html, /Shipping is included in the product prices\./);
  assert.ok(!free.html.includes('shown before you place your order'), 'no "costs shown before ordering" when there are none');
});

test('shipping included (fee 0): terms and shipping page say so in both languages, never "not included"', () => {
  const store = makeStore({ policies: { ...policies, shipping_fee: { amount: 0, currency: 'CHF' }, free_shipping_from: null } });
  const termsDe = renderLegalPage('terms', ctx({ lang: 'de', operator, store }));
  assert.match(termsDe.html, /Versand an die Lieferadressen in den Lieferländern ist in den Produktpreisen inbegriffen/);
  assert.ok(!termsDe.html.includes('nicht in den Produktpreisen enthalten'));
  const termsEn = renderLegalPage('terms', ctx({ operator, store }));
  assert.match(termsEn.html, /included in the product prices; no shipping costs are added/);
  assert.ok(!termsEn.html.includes('not included in the product prices'));
  const shipDe = renderLegalPage('shipping', ctx({ lang: 'de', operator, store }));
  assert.match(shipDe.html, /Der Versand ist in den Produktpreisen inbegriffen/);
  assert.ok(!shipDe.html.includes('kostenlos'));
  // with a fee, the terms keep the "not included" wording
  const paid = renderLegalPage('terms', ctx({ lang: 'de', operator, store: makeStore({ policies }) }));
  assert.ok(paid.html.includes('nicht in den Produktpreisen enthalten'));
});

test('German texts use Swiss orthography (no sharp s)', () => {
  const store = makeStore({ markets: ['CH', 'DE'], policies, checkout: { provider: 'paypal-standard-cart' }, analytics: { provider: 'goatcounter' } });
  for (const page of LEGAL_PAGES) {
    const out = renderLegalPage(page, ctx({ lang: 'de', operator, store }));
    assert.ok(!out.html.includes('ß'), `${page} contains no ß`);
  }
});

test('links to sibling pages use siteUrl', () => {
  const out = renderLegalPage('terms', ctx({ operator, store: makeStore({ policies }) }));
  assert.ok(out.html.includes('href="/Claude-Cloud/demo-store/privacy/"'));
  assert.ok(out.html.includes('href="/Claude-Cloud/demo-store/shipping/"'));
  const noSlash = renderLegalPage('terms', ctx({ operator, siteUrl: '/base' }));
  assert.ok(noSlash.html.includes('href="/base/privacy/"'));
});

test('hosting provider text switches', () => {
  const gh = renderLegalPage('privacy', ctx({ operator }));
  assert.ok(gh.html.includes('GitHub Pages'));
  const cf = renderLegalPage('privacy', ctx({ operator, hosting: 'cloudflare-pages' }));
  assert.ok(cf.html.includes('Cloudflare Pages'));
  assert.ok(!cf.html.includes('GitHub Pages'));
});

test('contact form provider: mailto by default, provider when configured', () => {
  const mailto = renderLegalPage('privacy', ctx({ operator }));
  assert.match(mailto.html, /opens your own email program/);
  const store = makeStore({ contact: { form_endpoint: 'https://forms.example.com/f/abc', form_provider: 'Example Forms', form_privacy_url: 'https://forms.example.com/privacy' } });
  const form = renderLegalPage('privacy', ctx({ operator, store }));
  assert.ok(form.html.includes('Example Forms'));
  assert.ok(form.html.includes('href="https://forms.example.com/privacy"'));
  const noName = renderLegalPage('privacy', ctx({ operator, store: makeStore({ contact: { form_endpoint: 'https://forms.example.com/f/abc' } }) }));
  assert.ok(noName.placeholders.includes('contact.form_provider'));
});

test('updated date is shown and returned', () => {
  const out = renderLegalPage('impressum', ctx({ updated: '2026-12-08' }));
  assert.equal(out.updated, '2026-12-08');
  assert.ok(out.html.includes('datetime="2026-12-08"'));
  assert.ok(out.html.includes('8 December 2026'));
  const de = renderLegalPage('impressum', ctx({ lang: 'de', updated: '2026-12-08' }));
  assert.ok(de.html.includes('8. Dezember 2026'));
});

test('every legal page has a generic meta description of 70-155 characters that names the store', () => {
  for (const name of ['Niton', 'Fadenabend', 'Demo Store']) {
    for (const lang of LEGAL_LANGS) {
      const seen = new Set();
      for (const page of LEGAL_PAGES) {
        const { description, title } = renderLegalPage(page, { lang, store: makeStore({ name }), operator: null });
        assert.equal(typeof description, 'string', `${lang} ${page}`);
        assert.ok(description.length >= 70 && description.length <= 155, `${lang} ${page} (${name}): ${description.length} chars`);
        assert.ok(description.includes(name), `${lang} ${page}: names the store`);
        assert.notEqual(description, `${title} · ${name}`, 'not the old short fallback');
        assert.doesNotMatch(description, /[<>]|legal-placeholder|ß/, `${lang} ${page}: plain text, Swiss spelling`);
        seen.add(description);
      }
      assert.equal(seen.size, LEGAL_PAGES.length, `${lang}: descriptions are distinct`);
    }
  }
});

test('the meta description is plain text (the page escapes it); a blank store name falls back to a neutral word', () => {
  const de = renderLegalPage('impressum', { lang: 'de', store: makeStore({ name: 'A & B <Shop>' }), operator });
  assert.match(de.description, /^Impressum von A & B <Shop>: /, 'plain text; the page template escapes it');
  const blank = renderLegalPage('shipping', { lang: 'de', store: makeStore({ name: '  ' }), operator: null });
  assert.match(blank.description, /^Versand bei diesem Online-Shop: /);
  assert.ok(blank.description.length >= 70);
  const en = renderLegalPage('returns', { lang: 'en', store: makeStore({ name: '' }), operator: null });
  assert.match(en.description, /^Returns and warranty at this online shop: /);
});

test('order service (D9): described only when checkout.order_service is orders-worker', () => {
  const pol = { ...policies, supplier_name: 'Gelato' };
  for (const lang of ['en', 'de']) {
    const plainStore = makeStore({ policies: pol, languages: [lang], checkout: { provider: 'stripe-checkout', status: 'configured' } });
    const plain = renderLegalPage('privacy', ctx({ lang, operator, store: plainStore }));
    assert.ok(!/second service|zweiten Dienst/.test(plain.html), `${lang}: no order service without the flag`);
    assert.ok(!/order service\)|Bestelldienst\)/.test(plain.html));
    assert.match(plain.html, lang === 'de' ? /falls der Transporteur dies verlangt/ : /where the carrier requires it/);

    const withStore = makeStore({ policies: pol, languages: [lang], checkout: { provider: 'stripe-checkout', status: 'configured', order_service: 'orders-worker' } });
    const out = renderLegalPage('privacy', ctx({ lang, operator, store: withStore }));
    assert.match(out.html, lang === 'de' ? /zweiten Dienst/ : /second service/);
    assert.match(out.html, lang === 'de' ? /speichert der Dienst nicht/ : /does not store your name/);
    assert.match(out.html, lang === 'de' ? /Cloudflare, Inc\. \(Bestelldienst\), USA/ : /Cloudflare, Inc\. \(order service\), USA/);
    assert.match(out.html, lang === 'de' ? /an den Lieferanten \(Gelato\)/ : /to the supplier \(Gelato\)/);
    assert.ok(!/falls der Transporteur dies verlangt|where the carrier requires it/.test(out.html));

    // The flag means nothing without stripe-checkout.
    const links = makeStore({ policies: pol, languages: [lang], checkout: { provider: 'stripe-payment-links', status: 'configured', order_service: 'orders-worker' } });
    assert.ok(!/second service|zweiten Dienst/.test(renderLegalPage('privacy', ctx({ lang, operator, store: links })).html));
  }
});
