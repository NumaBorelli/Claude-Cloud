// Deutsche Rechtstexte (Schweiz zuerst, optionale Abschnitte für EU/EWR).
// Schweizer Rechtschreibung: "ss" statt "ß".
// Gleiche Struktur wie en.js: jede Seitenfunktion erhält das Hilfsobjekt aus
// common.js und gibt Abschnitte { id, heading, body } zurück.

import { html } from '../html.js';
import { PRIVACY_LINKS } from './common.js';
import { importCharges } from '../import-charges.js';

export const titles = {
  impressum: 'Impressum',
  privacy: 'Datenschutzerklärung',
  terms: 'Allgemeine Geschäftsbedingungen (AGB)',
  shipping: 'Versand',
  returns: 'Rückgabe und Gewährleistung',
};

/**
 * Meta descriptions (70–155 characters with a typical store name). The store may
 * pass its own description to override one.
 * @type {Record<string, (h: any) => string>}
 */
export const descriptions = {
  impressum: (h) => `Impressum von ${h.storeNameText()}: wer den Online-Shop betreibt, wie Sie uns erreichen und wer für den Inhalt dieser Website verantwortlich ist.`,
  privacy: (h) => `Datenschutz bei ${h.storeNameText()}: welche Personendaten wir bei Besuch, Kontakt und Bestellung bearbeiten, wie lange wir sie aufbewahren und Ihre Rechte.`,
  terms: (h) => `AGB von ${h.storeNameText()}: Vertragsschluss, Preise, Zahlung, Lieferung, Gewährleistung, Rückgabe, Haftung und anwendbares Recht für Bestellungen.`,
  shipping: (h) => `Versand bei ${h.storeNameText()}: Lieferländer, Bearbeitungs- und Lieferzeiten, Versandkosten, Zölle und Einfuhrabgaben sowie Sendungsverfolgung.`,
  returns: (h) => `Rückgabe und Gewährleistung bei ${h.storeNameText()}: freiwillige Rückgabe, Rücksendung und ihre Kosten, Rückerstattung und was bei Mängeln gilt.`,
};

export const storeNameFallback = 'diesem Online-Shop';
export const missingWord = 'Fehlt';
export const lastUpdated = 'Stand';
export const previewNote =
  'Vorschau: Dieser Text ist eine Vorlage. Er wird vervollständigt und geprüft, bevor der Shop Bestellungen annimmt. Er wurde noch nicht anwaltlich geprüft.';

export const placeholderLabels = {
  'store.name': 'Name des Shops',
  'operator.legal_name': 'rechtlicher Name des Betreibers',
  'operator.street': 'Strasse und Hausnummer',
  'operator.postal_code': 'Postleitzahl',
  'operator.city': 'Ort',
  'operator.country': 'Land',
  'operator.email': 'Kontakt-E-Mail-Adresse',
  'operator.phone': 'Telefonnummer (für Verbraucherinnen und Verbraucher in der EU/im EWR erforderlich)',
  'operator.eu_representative': 'Vertreter in der EU nach Art. 27 DSGVO (Entscheid des Betreibers)',
  'policies.return_to': 'Land der Rücksendeadresse',
  'policies.withdrawal_url': 'Online-Widerrufsfunktion (Art. 11a Richtlinie 2011/83/EU, anwendbar ab 19. Juni 2026)',
  'analytics.eu_consent': 'Einwilligung vor dem Laden der Webanalyse (für Besucherinnen und Besucher aus der EU/dem EWR erforderlich)',
  'policies.ships_to': 'Lieferländer',
  'policies.ships_from': 'Versandort des Lieferanten',
  'policies.processing_days': 'Bearbeitungszeit in Arbeitstagen',
  'policies.delivery_days': 'geschätzte Lieferzeit in Arbeitstagen',
  'policies.shipping_fee': 'Versandkosten',
  'policies.duties': 'wer Zölle und Einfuhrmehrwertsteuer trägt',
  'policies.returns_window_days': 'freiwillige Rückgabefrist in Tagen',
  'policies.return_shipping_paid_by': 'wer die Rücksendekosten trägt',
  'policies.refund_days': 'Frist für die Rückerstattung in Tagen',
  'contact.form_provider': 'Anbieter des Kontaktformulars',
  'checkout.provider': 'Angaben zum Zahlungsanbieter',
  'analytics.provider': 'Angaben zum Analyse-Anbieter',
};

const PROVIDER_NAMES = {
  'paypal-standard-cart': 'PayPal',
  'stripe-payment-links': 'Stripe',
  'stripe-checkout': 'Stripe',
};

/** @param {any} h */
function providerName(h) {
  const id = h.checkoutProvider;
  if (PROVIDER_NAMES[id]) return PROVIDER_NAMES[id];
  // Future adapters (e.g. a server-backed Stripe Checkout) keep the provider prefix.
  if (id.startsWith('stripe')) return 'Stripe';
  if (id.startsWith('paypal')) return 'PayPal';
  return null;
}

/** @param {any} h */
function vatSentence(h) {
  return h.optional('vat_id')
    ? 'Sie enthalten die schweizerische Mehrwertsteuer (MWST).'
    : 'Der Verkäufer ist nicht im schweizerischen Mehrwertsteuerregister eingetragen; es wird keine Mehrwertsteuer erhoben.';
}

/** @param {any} h */
function returnCostSentence(h) {
  const who = h.policy('return_shipping_paid_by');
  if (who === 'customer') return html`Sie tragen die unmittelbaren Kosten der Rücksendung der Waren.`;
  if (who === 'seller') return html`Wir tragen die Kosten der Rücksendung der Waren.`;
  return h.missing('policies.return_shipping_paid_by');
}

// ---------------------------------------------------------------------------

/** @param {any} h */
export function impressum(h) {
  const phone = h.optional('phone');
  const vat = h.optional('vat_id');
  return [
    {
      id: 'operator',
      heading: 'Betreiber',
      body: html`<p>${h.storeName()} wird betrieben von:</p><p>${h.address()}</p><p>Rechtsform: ${h.optional('legal_form') ?? 'Einzelunternehmen'}${h.optional('uid') ? html`<br>Unternehmens-Identifikationsnummer (UID): ${h.optional('uid')}` : ''}${h.optional('commercial_register') ? html`<br>Handelsregister: ${h.optional('commercial_register')}` : ''}</p>`,
    },
    {
      id: 'contact',
      heading: 'Kontakt',
      body: html`<p>E-Mail: ${h.mail()}${phone ? html`<br>Telefon: ${phone}` : h.eu ? html`<br>Telefon: ${h.missing('operator.phone')}` : ''}</p>`,
    },
    vat && {
      id: 'vat',
      heading: 'Mehrwertsteuernummer',
      body: html`<p>${vat}</p>`,
    },
    {
      id: 'responsible',
      heading: 'Verantwortlich für den Inhalt',
      body: html`<p>${h.op('legal_name')}, Adresse wie oben.</p>`,
    },
    {
      id: 'legal-basis',
      heading: 'Weshalb diese Angaben veröffentlicht werden',
      body: html`<p>Wer im elektronischen Geschäftsverkehr Waren oder Dienstleistungen anbietet, muss nach Schweizer Recht klare und vollständige Angaben über seine Identität und seine Kontaktadresse einschliesslich der E-Mail-Adresse machen (Art. 3 Abs. 1 lit. s des Bundesgesetzes gegen den unlauteren Wettbewerb, UWG).</p>`,
    },
    {
      id: 'external-links',
      heading: 'Externe Links',
      body: html`<p>Diese Website enthält Links zu Websites Dritter, zum Beispiel von Zahlungsanbietern. Auf deren Inhalte haben wir keinen Einfluss und übernehmen dafür keine Verantwortung. Für den Inhalt einer verlinkten Website ist deren Betreiber verantwortlich.</p>`,
    },
  ];
}

// ---------------------------------------------------------------------------

/** @param {any} h */
export function privacy(h) {
  const provider = h.checkoutProvider;
  const analytics = h.analyticsProvider;
  const formEndpoint = h.contact.form_endpoint;
  const formProvider = h.contact.form_provider;
  const formPrivacy = h.contact.form_privacy_url;
  const ordering = provider !== 'none';

  const hosting =
    h.hosting === 'cloudflare-pages'
      ? html`<p>Diese Website wird bei Cloudflare Pages gehostet, einem Dienst der Cloudflare, Inc., USA. Beim Aufruf einer Seite übermittelt Ihr Browser technische Daten an den Server, etwa Ihre IP-Adresse, Datum und Uhrzeit, die aufgerufene Seite, die zuvor besuchte Seite sowie Browser und Betriebssystem. Cloudflare bearbeitet diese Daten, um die Website auszuliefern und vor Angriffen zu schützen. Wir haben keinen Zugriff auf diese Logs.</p><p>Zweck: Bereitstellung und Sicherheit der Website. Einzelheiten: ${h.link(PRIVACY_LINKS['cloudflare-pages'], 'Datenschutzerklärung von Cloudflare')}.</p>`
      : html`<p>Diese Website wird bei GitHub Pages gehostet, einem Dienst der GitHub, Inc., USA. Beim Aufruf einer Seite übermittelt Ihr Browser technische Daten an den Server, etwa Ihre IP-Adresse, Datum und Uhrzeit, die aufgerufene Seite, die zuvor besuchte Seite sowie Browser und Betriebssystem. GitHub speichert IP-Adressen zu Sicherheitszwecken. Wir haben keinen Zugriff auf diese Logs.</p><p>Zweck: Bereitstellung und Sicherheit der Website. Einzelheiten: ${h.link(PRIVACY_LINKS['github-pages'], 'Datenschutzerklärung von GitHub (GitHub General Privacy Statement)')}.</p>`;

  let contact;
  if (formEndpoint) {
    const name = formProvider ? html`${formProvider}` : h.missing('contact.form_provider');
    contact = html`<p>Wenn Sie uns per E-Mail oder über das Kontaktformular kontaktieren, bearbeiten wir Ihre E-Mail-Adresse, gegebenenfalls Ihren Namen und den Inhalt Ihrer Nachricht, um Ihre Anfrage zu beantworten.</p><p>Das Kontaktformular wird von ${name} verarbeitet, der die eingegebenen Daten (Name, E-Mail-Adresse, Nachricht) in unserem Auftrag entgegennimmt.${formPrivacy ? html` Einzelheiten: ${h.link(formPrivacy, html`Datenschutzerklärung von ${name}`)}.` : ''}</p>`;
  } else {
    contact = html`<p>Wenn Sie uns per E-Mail kontaktieren, bearbeiten wir Ihre E-Mail-Adresse, gegebenenfalls Ihren Namen und den Inhalt Ihrer Nachricht, um Ihre Anfrage zu beantworten. Das Kontaktformular dieser Website sendet keine Daten an einen Server: Es öffnet Ihr eigenes E-Mail-Programm mit einer vorbereiteten Nachricht, die Sie selbst absenden.</p>`;
  }

  let orders;
  if (!ordering) {
    orders = html`<p>Dieser Shop nimmt noch keine Bestellungen an. Es werden keine Bestell- oder Zahlungsdaten bearbeitet.</p>`;
  } else {
    const name = providerName(h);
    const intro = html`<p>Wenn Sie bestellen, bearbeiten wir Ihren Namen, Ihre Lieferadresse, Ihre E-Mail-Adresse, die bestellten Produkte und den Zahlungsstatus, um den Vertrag zu erfüllen (Kauf und Lieferung), Ihre Fragen zu beantworten und gesetzliche Aufbewahrungspflichten zu erfüllen.</p>`;
    if (name === 'PayPal') {
      orders = html`${intro}<p>Die Zahlung wird über PayPal abgewickelt. Beim Bezahlen werden Sie auf die Website von PayPal weitergeleitet. PayPal erhebt dort Ihre Zahlungsdaten und Ihre Lieferadresse als eigenständiger Verantwortlicher gemäss seiner eigenen Datenschutzerklärung. Wir erhalten von PayPal die für die Abwicklung nötigen Angaben (Name, Lieferadresse, E-Mail-Adresse, Betrag und Zahlungsstatus), nicht aber Ihre Karten- oder Kontodaten. Einzelheiten: ${h.link(PRIVACY_LINKS['paypal-standard-cart'], 'Datenschutzerklärung von PayPal')}.</p>`;
    } else if (name === 'Stripe') {
      orders = html`${intro}<p>Die Zahlung wird über Stripe abgewickelt. Beim Bezahlen werden Sie auf eine von Stripe betriebene Zahlungsseite weitergeleitet. Stripe erhebt dort Ihre Zahlungsdaten und, soweit nötig, Ihre Lieferadresse als eigenständiger Verantwortlicher gemäss seiner eigenen Datenschutzerklärung. Wir erhalten von Stripe die für die Abwicklung nötigen Angaben (Name, Lieferadresse, E-Mail-Adresse, Telefonnummer, Betrag und Zahlungsstatus), nicht aber Ihre vollständigen Kartendaten. Die Telefonnummer verwenden wir nur für die Zustellung (siehe Abschnitt Auftragsabwicklung). Einzelheiten: ${h.link(PRIVACY_LINKS['stripe-payment-links'], 'Datenschutzerklärung von Stripe')}.</p>`;
    } else {
      orders = html`${intro}<p>Die Zahlung wird über einen externen Zahlungsanbieter abgewickelt: ${h.missing('checkout.provider')}</p>`;
    }
  }

  if (ordering && provider === 'stripe-checkout') {
    orders = html`${orders}<p>Um die Zahlung zu starten, sendet Ihr Browser die Produkte und Mengen in Ihrem Warenkorb an einen Checkout-Dienst, den wir auf Cloudflare Workers (Cloudflare, Inc., USA) betreiben. Der Dienst ermittelt die Preise und erstellt die Zahlungssitzung bei Stripe. Ausser technischen Verbindungsdaten wie Ihrer IP-Adresse erhält er keine Personendaten. Er speichert nichts, mit einer Ausnahme zum Schutz vor Missbrauch: Cloudflare kann für den Dienst zählen, wie oft von Ihrer IP-Adresse aus eine Zahlung gestartet wird. Dieser Zähler gilt jeweils für höchstens eine Minute.</p>`;
  }
  const supplierName = h.policy('supplier_name');
  if (ordering && h.orderService === 'orders-worker') {
    orders = html`${orders}<p>Nach der Zahlung meldet Stripe die Bestellung an einen zweiten Dienst, den wir ebenfalls auf Cloudflare Workers (Cloudflare, Inc., USA) betreiben. Er erhält von Stripe Ihren Namen, Ihre Lieferadresse, Ihre E-Mail-Adresse, Ihre Telefonnummer (falls angegeben) und die bestellten Produkte und gibt diese Angaben unmittelbar an unseren Lieferanten${supplierName ? html` ${supplierName}` : ''} weiter, der Ihre Bestellung herstellt und versendet. Name, Lieferadresse, E-Mail-Adresse und Telefonnummer speichert der Dienst nicht. Er speichert die Bestellnummer, die bestellten Produkte, die Beträge, den Bestellstatus und die Sendungsnummer des Pakets.</p>`;
  }
  // Mailbox provider (G3), when configured in stores.json contact.mailbox_provider.
  const mailbox = h.contact.mailbox_provider;
  if (mailbox) {
    const mp = h.contact.mailbox_privacy_url;
    contact = html`${contact}<p>E-Mails werden bei unserem E-Mail-Anbieter gespeichert: ${mailbox}.${mp ? html` ${h.link(mp, 'Datenschutzerklärung')}.` : ''}</p>`;
  }

  const fulfilment = ordering && {
    id: 'fulfilment',
    heading: 'Auftragsabwicklung',
    body: html`<p>Die Produkte werden direkt von unserem Lieferanten versandt (Dropshipping). ${h.orderService === 'orders-worker' ? html`Zur Lieferung geben wir Ihren Namen, Ihre Lieferadresse, Ihre E-Mail-Adresse, Ihre Telefonnummer (falls angegeben) und die bestellten Produkte an den Lieferanten${supplierName ? html` (${supplierName})` : ''} und über ihn an die beteiligten Versand- und Logistikunternehmen weiter.` : 'Zur Lieferung geben wir Ihren Namen, Ihre Lieferadresse und die bestellten Produkte sowie, falls der Transporteur dies verlangt, Ihre E-Mail-Adresse oder Telefonnummer an den Lieferanten und über ihn an die beteiligten Versand- und Logistikunternehmen weiter.'} Versandort des Lieferanten: ${h.pol('ships_from')}.</p>`,
  };

  const optOut = html`<p>Sie können die Zählung jederzeit verhindern, indem Sie das Analyse-Skript mit einem Inhaltsblocker blockieren oder JavaScript für diese Website deaktivieren. Der Shop funktioniert auch ohne.</p>`;
  let analyticsBody;
  if (analytics === 'none') {
    analyticsBody = html`<p>Wir verwenden keine Webanalyse- oder Tracking-Werkzeuge.</p>`;
  } else if (analytics === 'cloudflare-web-analytics') {
    analyticsBody = html`<p>Wir verwenden Cloudflare Web Analytics (Cloudflare, Inc., USA), um Seitenaufrufe zu zählen. Nach Angaben von Cloudflare verwendet der Dienst weder Cookies noch lokalen Speicher oder andere clientseitige Speicherung und erstellt keine Fingerabdrücke von Besucherinnen und Besuchern anhand der IP-Adresse oder des Browsers. Pro Seitenaufruf werden technische Daten wie die Adresse der Seite, die zuvor besuchte Seite, Browser- und Gerätetyp sowie das aus der IP-Adresse abgeleitete Land bearbeitet.</p><p>Zweck: Wir möchten verstehen, welche Seiten genutzt werden, um den Shop zu verbessern. Einzelheiten: ${h.link(PRIVACY_LINKS['cloudflare-web-analytics'], 'Datenschutzerklärung von Cloudflare')}.</p>${optOut}`;
  } else if (analytics === 'goatcounter') {
    analyticsBody = html`<p>Wir verwenden GoatCounter, um Seitenaufrufe zu zählen. Nach Angaben von GoatCounter setzt der Dienst keine Cookies, nutzt keinen lokalen Speicher und speichert keine IP-Adressen; er wird in der EU betrieben. Pro Seitenaufruf werden Daten wie die Adresse der Seite, die zuvor besuchte Seite, der Browser, die Bildschirmgrösse und das aus der IP-Adresse abgeleitete Land bearbeitet, um zusammengefasste Statistiken zu erstellen.</p><p>Zweck: Wir möchten verstehen, welche Seiten genutzt werden, um den Shop zu verbessern. Einzelheiten: ${h.link(PRIVACY_LINKS.goatcounter, 'Datenschutzerklärung von GoatCounter')}.</p>${optOut}`;
  } else {
    analyticsBody = html`<p>Wir verwenden einen Analysedienst, um Seitenaufrufe zu zählen: ${h.missing('analytics.provider')}</p>${optOut}`;
  }

  const safeguards = 'gestützt auf die in seiner Datenschutzerklärung genannten Garantien, zum Beispiel eine Zertifizierung unter dem Swiss-U.S. Data Privacy Framework oder Standardvertragsklauseln (Art. 16 DSG)';
  const abroadItems = [
    html`<li>${h.hosting === 'cloudflare-pages' ? 'Cloudflare, Inc.' : 'GitHub, Inc.'} (Hosting), USA: ${safeguards};</li>`,
  ];
  if (analytics === 'cloudflare-web-analytics') {
    abroadItems.push(html`<li>Cloudflare, Inc. (Webanalyse), USA: ${safeguards};</li>`);
  } else if (analytics === 'goatcounter') {
    abroadItems.push(html`<li>GoatCounter (Webanalyse), EU: Staaten mit vom Bundesrat anerkanntem angemessenem Datenschutz (Art. 16 Abs. 1 DSG);</li>`);
  } else if (analytics !== 'none') {
    abroadItems.push(html`<li>der Analyse-Anbieter: ${h.missing('analytics.provider')};</li>`);
  }
  if (ordering) {
    const pname = providerName(h);
    if (provider === 'stripe-checkout') abroadItems.push(html`<li>Cloudflare, Inc. (Checkout-Dienst), USA: ${safeguards};</li>`);
    if (h.orderService === 'orders-worker') abroadItems.push(html`<li>Cloudflare, Inc. (Bestelldienst), USA: ${safeguards};</li>`);
    abroadItems.push(html`<li>${pname ? html`${pname} (Zahlung)` : 'der Zahlungsanbieter'}, der Daten auch in anderen Staaten bearbeiten kann: gestützt auf die in seiner Datenschutzerklärung genannten Garantien;</li>`);
    abroadItems.push(html`<li>der Lieferant und die beteiligten Versand- und Logistikunternehmen (Versandort: ${h.pol('ships_from')}): Die Bekanntgabe steht in unmittelbarem Zusammenhang mit der Abwicklung des Vertrags mit Ihnen (Art. 17 Abs. 1 lit. b Ziff. 1 DSG).</li>`);
  }

  return [
    {
      id: 'controller',
      heading: 'Verantwortlicher',
      body: html`<p>Verantwortlich für die Bearbeitung von Personendaten auf dieser Website («wir») ist:</p><p>${h.address()}<br>E-Mail: ${h.mail()}</p><p>Für alle Fragen zum Datenschutz erreichen Sie uns unter dieser E-Mail-Adresse.</p>`,
    },
    {
      id: 'overview',
      heading: 'Überblick',
      body: html`<p>Diese Datenschutzerklärung erläutert, welche Personendaten wir bearbeiten, wenn Sie ${h.storeName()} besuchen, uns kontaktieren oder bestellen, weshalb wir das tun und welche Rechte Sie haben. Sie stützt sich auf das Bundesgesetz über den Datenschutz (DSG), in Kraft seit dem 1. September 2023${h.eu ? ', und für Besucherinnen und Besucher aus der EU/dem EWR auf die Datenschutz-Grundverordnung (DSGVO)' : ''}.</p><p>Wir bearbeiten so wenige Personendaten wie möglich. Diese Website setzt keine Cookies, ${analytics === 'none' ? 'verwendet keine Webanalyse- oder Tracking-Werkzeuge' : 'verwendet nur die unten beschriebene Webanalyse ohne Cookies'} und lädt ihre Schriften vom eigenen Server, sodass keine Daten an Schriftarten-Dienste übermittelt werden.</p>`,
    },
    { id: 'hosting', heading: 'Hosting und Server-Logs', body: hosting },
    {
      id: 'cart',
      heading: 'Warenkorb (lokaler Speicher)',
      body: html`<p>Ihr Warenkorb wird ausschliesslich im lokalen Speicher (localStorage) Ihres Browsers auf Ihrem Gerät gespeichert. Er wird weder an uns noch an Dritte übermittelt, bevor Sie den Bestellvorgang starten. Sie können ihn jederzeit löschen, indem Sie den Warenkorb leeren oder die Websitedaten in Ihrem Browser löschen.</p>`,
    },
    { id: 'contact', heading: 'Kontakt', body: contact },
    { id: 'orders', heading: 'Bestellungen und Zahlung', body: orders },
    fulfilment,
    { id: 'analytics', heading: 'Webanalyse', body: analyticsBody },
    {
      id: 'abroad',
      heading: 'Bekanntgabe ins Ausland',
      body: html`<p>Einige der oben genannten Empfänger bearbeiten Personendaten ausserhalb der Schweiz. Empfänger, Staaten und Grundlage der Bekanntgabe:</p><ul>${abroadItems}</ul>`,
    },
    {
      id: 'retention',
      heading: 'Aufbewahrung',
      body: html`<p>Wir bewahren Personendaten nur so lange auf, wie es für den jeweiligen Zweck nötig ist. E-Mails bewahren wir auf, bis Ihre Anfrage erledigt ist, und so lange, wie sie als Beweismittel benötigt werden können. Bestell- und Buchhaltungsunterlagen bewahren wir 10 Jahre auf, wie es das Obligationenrecht vorschreibt (Art. 958f OR). Server-Logs werden vom Hosting-Anbieter nach dessen eigenen Regeln aufbewahrt.</p>`,
    },
    {
      id: 'rights',
      heading: 'Ihre Rechte',
      body: html`<p>Nach dem DSG haben Sie insbesondere das Recht:</p><ul><li>Auskunft über Ihre Personendaten zu verlangen, kostenlos und in der Regel innert 30 Tagen (Art. 25 DSG);</li><li>Personendaten, die Sie uns bekanntgegeben haben, in einem gängigen elektronischen Format herauszuverlangen oder einem anderen Verantwortlichen übertragen zu lassen (Art. 28 DSG);</li><li>unrichtige Daten berichtigen zu lassen;</li><li>der Bearbeitung zu widersprechen und die Löschung zu verlangen, soweit wir die Daten nicht von Gesetzes wegen aufbewahren müssen.</li></ul><p>Für die Ausübung Ihrer Rechte genügt eine E-Mail an ${h.mail()}. Wir können einen Identitätsnachweis verlangen. Sie können sich zudem an den Eidgenössischen Datenschutz- und Öffentlichkeitsbeauftragten (EDÖB) wenden: ${h.link(PRIVACY_LINKS.fdpic, 'www.edoeb.admin.ch')}.</p>`,
    },
    h.eu && {
      id: 'eu',
      heading: 'Zusätzliche Informationen für die EU und den EWR',
      body: html`<p>Wenn Sie sich in der EU oder im EWR befinden, kann zusätzlich die Datenschutz-Grundverordnung (DSGVO) anwendbar sein (Art. 3 Abs. 2 DSGVO).</p><p>Rechtsgrundlagen: Vertragserfüllung und vorvertragliche Massnahmen (Art. 6 Abs. 1 lit. b DSGVO) für Bestellungen und Anfragen; Erfüllung rechtlicher Verpflichtungen (Art. 6 Abs. 1 lit. c DSGVO) für gesetzliche Aufbewahrungspflichten; berechtigte Interessen (Art. 6 Abs. 1 lit. f DSGVO) am sicheren Betrieb der Website.${analytics === 'none' ? '' : h.store.analytics?.eu_consent === true ? html` Für Besucherinnen und Besucher aus der EU/dem EWR wird die Webanalyse erst nach Ihrer Einwilligung geladen (Art. 6 Abs. 1 lit. a DSGVO); Sie können die Einwilligung jederzeit mit Wirkung für die Zukunft widerrufen.` : html` Webanalyse für Besucherinnen und Besucher aus der EU/dem EWR: ${h.missing('analytics.eu_consent')}`}</p><p>Sie haben die Rechte nach Art. 15 bis 22 DSGVO: Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit sowie Widerspruch gegen Verarbeitungen aufgrund berechtigter Interessen. Sie haben das Recht, sich bei einer Aufsichtsbehörde zu beschweren, insbesondere im Mitgliedstaat Ihres gewöhnlichen Aufenthalts (Art. 77 DSGVO).</p><p>Vertreter in der EU (Art. 27 DSGVO): ${h.policy('eu_representative') ?? h.missing('operator.eu_representative')}</p>`,
    },
    {
      id: 'changes',
      heading: 'Änderungen',
      body: html`<p>Wir passen diese Datenschutzerklärung an, wenn sich unsere Datenbearbeitungen ändern. Es gilt die auf dieser Seite veröffentlichte Fassung.</p>`,
    },
  ];
}

// ---------------------------------------------------------------------------

/** @param {any} h */
export function terms(h) {
  const provider = h.checkoutProvider;
  const ordering = provider !== 'none';
  const name = providerName(h);
  const currency = String(h.store.currency || 'CHF').toUpperCase();

  let contract;
  if (!ordering) {
    contract = html`<p>Dieser Shop nimmt noch keine Bestellungen an. Die Produktdarstellungen auf dieser Website sind keine verbindlichen Angebote.</p>`;
  } else {
    const providerLabel = name ? html`${name}` : h.missing('checkout.provider');
    contract = html`<p>Die Darstellung der Produkte auf dieser Website ist kein verbindliches Angebot. Diese AGB sind vor der Bestellung abrufbar und gelten für Ihre Bestellung. Eine Bestellung erfolgt in diesen Schritten:</p><ol><li>Legen Sie Produkte in den Warenkorb.</li><li>Öffnen Sie den Warenkorb. Dort können Sie alle Produkte prüfen, Mengen ändern und Produkte entfernen. So korrigieren Sie Eingabefehler vor der Bestellung.</li><li>Wählen Sie die Schaltfläche zum Bezahlen. Sie gelangen auf die Zahlungsseite von ${providerLabel}. Dort wird der Gesamtpreis einschliesslich Versandkosten angezeigt, und Sie geben Ihre Lieferadresse und Zahlungsdaten ein oder bestätigen sie. Vor der Bestätigung können Sie Ihre Angaben dort korrigieren oder zum Warenkorb zurückkehren.</li><li>Mit der Bestätigung der Zahlung geben Sie eine verbindliche Bestellung ab.</li><li>Wir bestätigen den Eingang Ihrer Bestellung unverzüglich per E-Mail. Mit dieser Bestätigung kommt der Vertrag zustande.</li></ol>${provider === 'stripe-payment-links' ? html`<p>Jeder Bezahlvorgang umfasst ein Produkt. Wenn Sie mehrere verschiedene Produkte bestellen möchten, schliessen Sie für jedes einen eigenen Bezahlvorgang ab.</p>` : ''}<p>Vertragssprache ist ${h.languages()}. Die Bestelldaten erhalten Sie mit der Bestätigungs-E-Mail.</p>`;
  }

  const langs = Array.isArray(h.store.languages) ? h.store.languages : [];
  const languageClause =
    langs.length > 1
      ? html`<p>Diese AGB sind auf ${h.languages()} veröffentlicht. Weichen die Sprachfassungen voneinander ab, gilt die Fassung auf ${h.language(langs[0])}.</p>`
      : '';

  let payment;
  if (!ordering) payment = html`<p>Dieser Shop nimmt noch keine Bestellungen an; es werden keine Zahlungsarten angeboten.</p>`;
  else if (name) payment = html`<p>Die Zahlung erfolgt über ${name} mit den dort angebotenen Zahlungsarten. Der Preis ist mit der Bestellung fällig (Vorauszahlung).</p>`;
  else payment = html`<p>Die Zahlung erfolgt über ${h.missing('checkout.provider')}. Der Preis ist mit der Bestellung fällig (Vorauszahlung).</p>`;

  return [
    {
      id: 'scope',
      heading: 'Geltungsbereich',
      body: html`<p>Diese AGB gelten für alle Bestellungen im Online-Shop ${h.storeName()}. Abweichende Bedingungen der Käuferin oder des Käufers gelten nicht.</p>${languageClause}`,
    },
    {
      id: 'seller',
      heading: 'Verkäufer',
      body: html`<p>Verkäufer und Ihr Vertragspartner ist ${h.addressLine()} (${h.optional('legal_form') ?? 'Einzelunternehmen'}), E-Mail ${h.mail()}. Siehe auch das ${h.link(h.page('impressum'), 'Impressum')}.</p>`,
    },
    { id: 'contract', heading: 'Vertragsschluss', body: contract },
    {
      id: 'prices',
      heading: 'Preise',
      body: html`<p>Alle Preise sind Endpreise in ${currency === 'CHF' ? 'Schweizer Franken (CHF) gemäss der Preisbekanntgabeverordnung (PBV)' : currency}. ${vatSentence(h)} ${shippingIncluded(h) ? html`Der Versand an die Lieferadressen in den Lieferländern ist in den Produktpreisen inbegriffen; es kommen keine Versandkosten hinzu. Ob Zölle und Einfuhrmehrwertsteuer im Preis enthalten sind, steht auf der ${h.link(h.page('shipping'), 'Seite Versand')}.` : html`Die Versandkosten sind nicht in den Produktpreisen enthalten; sie sind auf der ${h.link(h.page('shipping'), 'Seite Versand')} aufgeführt und werden vor der Bestellung angezeigt. Ob Zölle und Einfuhrmehrwertsteuer im Preis enthalten sind, steht ebenfalls auf der Seite Versand.`}</p>`,
    },
    { id: 'payment', heading: 'Zahlung', body: payment },
    {
      id: 'delivery',
      heading: 'Lieferung',
      body: html`<p>Wir liefern nur an Adressen in: ${h.shipsTo()}. Voraussichtliche Lieferzeiten, Versandkosten und Einfuhrabgaben sind auf der ${h.link(h.page('shipping'), 'Seite Versand')} beschrieben. Lieferzeiten sind Schätzungen, keine garantierten Termine; was bei einer verspäteten Lieferung gilt, steht ebenfalls dort.</p>`,
    },
    {
      id: 'warranty',
      heading: 'Gewährleistung',
      body: html`<p>Es gilt die gesetzliche Gewährleistung nach Schweizer Recht (Art. 197 ff. des Obligationenrechts, OR); wir schliessen sie weder aus noch schränken wir sie ein. Ist ein Produkt mangelhaft, können Sie zwischen einer Rückerstattung (Wandelung), einer Preisminderung oder, bei Gattungsware, einem Ersatzprodukt wählen (Art. 205 und 206 OR). Für mangelhafte Produkte tragen Sie keine Rücksendekosten. Bitte prüfen Sie die Ware nach Erhalt und melden Sie Mängel umgehend, sobald Sie sie entdecken (Art. 201 OR). Gewährleistungsansprüche verjähren zwei Jahre nach der Ablieferung (Art. 210 OR). Das Vorgehen ist auf der ${h.link(h.page('returns'), 'Seite Rückgabe und Gewährleistung')} beschrieben.</p>`,
    },
    {
      id: 'returns',
      heading: 'Rückgabe',
      body: html`<p>Unsere freiwillige Rückgaberegelung ist auf der ${h.link(h.page('returns'), 'Seite Rückgabe und Gewährleistung')} beschrieben.</p>`,
    },
    {
      id: 'liability',
      heading: 'Haftung',
      body: html`<p>Wir haften nach den gesetzlichen Bestimmungen. Die zwingende Haftung, insbesondere nach dem Produktehaftpflichtgesetz, bleibt vorbehalten.</p>`,
    },
    {
      id: 'privacy',
      heading: 'Datenschutz',
      body: html`<p>Wie wir Personendaten bearbeiten, ist in der ${h.link(h.page('privacy'), 'Datenschutzerklärung')} beschrieben.</p>`,
    },
    {
      id: 'law',
      heading: 'Anwendbares Recht und Gerichtsstand',
      body: html`<p>Diese AGB und die darunter geschlossenen Verträge unterstehen schweizerischem Recht. Das Übereinkommen der Vereinten Nationen über Verträge über den internationalen Warenkauf (Wiener Kaufrecht, CISG) ist nicht anwendbar.</p><p>Für Konsumentinnen und Konsumenten mit Wohnsitz in der Schweiz gilt der zwingende Gerichtsstand nach Art. 32 der Zivilprozessordnung (ZPO): Sie können an Ihrem Wohnsitz oder am Sitz des Verkäufers klagen; der Verkäufer kann Sie nur an Ihrem Wohnsitz einklagen.</p>`,
    },
    h.eu && {
      id: 'eu',
      heading: 'Verbraucherinnen und Verbraucher in der EU und im EWR',
      body: html`<p>Wenn Sie als Verbraucherin oder Verbraucher Ihren gewöhnlichen Aufenthalt in der EU oder im EWR haben, entzieht Ihnen die Wahl des schweizerischen Rechts nicht den Schutz der zwingenden Verbraucherschutzbestimmungen Ihres Aufenthaltsstaats (Art. 6 Abs. 2 der Rom-I-Verordnung). Ihr gesetzliches Widerrufsrecht und die gesetzliche Gewährleistung sind auf der ${h.link(h.page('returns'), 'Seite Rückgabe und Gewährleistung')} beschrieben.</p>`,
    },
  ];
}

// ---------------------------------------------------------------------------

/** Shipping is included in the product prices (store policy shipping_fee = 0). @param {any} h */
function shippingIncluded(h) {
  const fee = h.policy('shipping_fee');
  return Boolean(fee) && Number(fee.amount) === 0;
}

/** @param {any} h */
export function shipping(h) {
  const fee = h.policy('shipping_fee');
  const freeFrom = h.policy('free_shipping_from');
  let costs;
  if (!fee) {
    costs = html`<p>Versandkosten pro Bestellung: ${h.missing('policies.shipping_fee')}</p>`;
  } else if (Number(fee.amount) === 0) {
    costs = html`<p>Der Versand ist in den Produktpreisen inbegriffen. Es kommen keine Versandkosten hinzu, unabhängig vom Bestellwert.</p>`;
  } else {
    costs = html`<p>Versandkosten pro Bestellung: ${h.money(fee)}.${freeFrom ? html` Ab einem Bestellwert von ${h.money(freeFrom)} ist der Versand kostenlos.` : ''}</p><p>Die Versandkosten werden vor der Bestellung angezeigt.</p>`;
  }

  const duties = h.policy('duties');
  const dutiesIntro = 'Sendungen aus dem Ausland können Einfuhrmehrwertsteuer, Zollabgaben und Verzollungsgebühren des Transporteurs auslösen.';
  let dutiesBody;
  if (duties === 'included') {
    dutiesBody = html`<p>${dutiesIntro} Für Lieferungen in die oben genannten Länder sind diese Abgaben in unseren Preisen enthalten; bei der Zustellung fallen für Sie keine zusätzlichen Kosten an. Sollte ein Transporteur dennoch solche Abgaben verlangen, kontaktieren Sie uns bitte unter ${h.mail()}.</p>`;
  } else if (duties === 'customer') {
    dutiesBody = html`<p>${dutiesIntro} Diese Abgaben sind nicht in unseren Preisen enthalten. Sie werden bei der Zustellung vom Transporteur bei Ihnen erhoben.</p>${swissImport(h)}`;
  } else {
    dutiesBody = html`<p>${dutiesIntro} ${h.missing('policies.duties')}</p>`;
  }

  return [
    {
      id: 'destinations',
      heading: 'Lieferländer',
      body: html`<p>Wir liefern nach: ${h.shipsTo()}.</p>`,
    },
    {
      id: 'dispatch',
      heading: 'Versand durch den Lieferanten',
      body: html`<p>Die Produkte werden direkt von unserem Lieferanten versandt (Dropshipping). Versandort: ${h.pol('ships_from')}. Wenn Sie mehrere Produkte bestellen, können diese in getrennten Paketen ankommen.</p>`,
    },
    {
      id: 'times',
      heading: 'Bearbeitungs- und Lieferzeiten',
      body: html`<p>Bestellungen werden in der Regel innerhalb von ${h.pol('processing_days')} Arbeitstagen an den Transporteur übergeben. Die Zustellung dauert danach in der Regel ${h.pol('delivery_days')} Arbeitstage.</p><p>Dies sind Schätzungen auf Grundlage üblicher Lieferzeiten, keine garantierten Liefertermine. Verzögerungen sind möglich, etwa bei der Verzollung oder in Spitzenzeiten.</p>`,
    },
    { id: 'costs', heading: 'Versandkosten', body: costs },
    { id: 'duties', heading: 'Zölle und Einfuhrabgaben', body: dutiesBody },
    {
      id: 'tracking',
      heading: 'Sendungsverfolgung',
      body: html`<p>Sobald Ihre Bestellung versandt ist, senden wir Ihnen die Sendungsnummer per E-Mail, sofern die Versandart eine Sendungsverfolgung bietet.</p>`,
    },
    {
      id: 'problems',
      heading: 'Verspätete, verlorene oder beschädigte Sendungen',
      body: html`<p>Ist Ihr Paket nach der geschätzten Lieferzeit nicht angekommen oder beschädigt eingetroffen, kontaktieren Sie uns bitte unter ${h.mail()} mit Ihrer Bestellnummer. Wir klären den Status mit dem Lieferanten und dem Transporteur und informieren Sie über das weitere Vorgehen.</p><p>Ist die Lieferung auch nach einer angemessenen Nachfrist, die wir mit Ihnen vereinbaren, nicht eingetroffen, können Sie die Bestellung für die nicht erhaltenen Produkte stornieren, und wir erstatten Ihnen den dafür bezahlten Betrag.</p>`,
    },
  ];
}

// ---------------------------------------------------------------------------

/** @param {any} h */
export function returns(h) {
  const windowDays = h.policy('returns_window_days');
  let voluntary;
  if (windowDays === null) {
    voluntary = html`<p>Rückgabefrist: ${h.missing('policies.returns_window_days')}</p>`;
  } else if (Number(windowDays) === 0) {
    voluntary = html`<p>Mangelfreie Produkte nehmen wir nicht zurück. Ihre Gewährleistungsrechte bei mangelhaften Produkten bleiben unberührt.</p>`;
  } else {
    voluntary = html`<p>Sie können Produkte innerhalb von ${windowDays} Tagen nach Erhalt ohne Angabe von Gründen zurückgeben. Die Produkte müssen unbenutzt und vollständig sein und, wenn möglich, in der Originalverpackung zurückgesandt werden.</p>`;
  }

  const who = h.policy('return_shipping_paid_by');
  let costs;
  if (who === 'customer') costs = html`<p>Bei freiwilligen Rückgaben tragen Sie die Kosten der Rücksendung.</p>`;
  else if (who === 'seller') costs = html`<p>Bei freiwilligen Rückgaben tragen wir die Kosten der Rücksendung.</p>`;
  else costs = html`<p>${h.missing('policies.return_shipping_paid_by')}</p>`;
  costs = html`${costs}<p>Für mangelhafte Produkte tragen Sie nie Rücksendekosten.</p>`;

  const returnTo = h.policy('return_to');

  const eu = h.eu && {
    id: 'eu-withdrawal',
    heading: 'Widerrufsrecht für Verbraucherinnen und Verbraucher in der EU und im EWR',
    body: html`<p>Wenn Sie als Verbraucherin oder Verbraucher Ihren gewöhnlichen Aufenthalt in der EU oder im EWR haben, steht Ihnen zusätzlich zu unserer freiwilligen Rückgaberegelung das folgende gesetzliche Widerrufsrecht zu (Richtlinie 2011/83/EU).</p>
<h3>Widerrufsrecht</h3>
<p>Sie haben das Recht, binnen vierzehn Tagen ohne Angabe von Gründen diesen Vertrag zu widerrufen. Die Widerrufsfrist beträgt vierzehn Tage ab dem Tag, an dem Sie oder ein von Ihnen benannter Dritter, der nicht der Beförderer ist, die Waren in Besitz genommen haben bzw. hat. Haben Sie mehrere Waren bestellt, die getrennt geliefert werden, beginnt die Frist mit der Inbesitznahme der letzten Ware.</p>
<p>Um Ihr Widerrufsrecht auszuüben, müssen Sie uns (${h.addressLine()}, E-Mail ${h.mail()}) mittels einer eindeutigen Erklärung (z. B. ein mit der Post versandter Brief oder eine E-Mail) über Ihren Entschluss, diesen Vertrag zu widerrufen, informieren. Sie können dafür das untenstehende Muster-Widerrufsformular verwenden, das jedoch nicht vorgeschrieben ist. Zur Wahrung der Widerrufsfrist reicht es aus, dass Sie die Mitteilung über die Ausübung des Widerrufsrechts vor Ablauf der Widerrufsfrist absenden.</p>
<h3>Folgen des Widerrufs</h3>
<p>Wenn Sie diesen Vertrag widerrufen, haben wir Ihnen alle Zahlungen, die wir von Ihnen erhalten haben, einschliesslich der Lieferkosten (mit Ausnahme der zusätzlichen Kosten, die sich daraus ergeben, dass Sie eine andere Art der Lieferung als die von uns angebotene, günstigste Standardlieferung gewählt haben), unverzüglich und spätestens binnen vierzehn Tagen ab dem Tag zurückzuzahlen, an dem die Mitteilung über Ihren Widerruf dieses Vertrags bei uns eingegangen ist. Für diese Rückzahlung verwenden wir dasselbe Zahlungsmittel, das Sie bei der ursprünglichen Transaktion eingesetzt haben, es sei denn, mit Ihnen wurde ausdrücklich etwas anderes vereinbart; in keinem Fall werden Ihnen wegen dieser Rückzahlung Entgelte berechnet. Wir können die Rückzahlung verweigern, bis wir die Waren wieder zurückerhalten haben oder bis Sie den Nachweis erbracht haben, dass Sie die Waren zurückgesandt haben, je nachdem, welches der frühere Zeitpunkt ist.</p>
<p>Sie haben die Waren unverzüglich und in jedem Fall spätestens binnen vierzehn Tagen ab dem Tag, an dem Sie uns über den Widerruf dieses Vertrags unterrichten, an uns unter der oben genannten Adresse oder an die von uns mitgeteilte Rücksendeadresse zurückzusenden oder zu übergeben. Die Frist ist gewahrt, wenn Sie die Waren vor Ablauf der Frist von vierzehn Tagen absenden. ${returnCostSentence(h)} Sie müssen für einen etwaigen Wertverlust der Waren nur aufkommen, wenn dieser Wertverlust auf einen zur Prüfung der Beschaffenheit, Eigenschaften und Funktionsweise der Waren nicht notwendigen Umgang mit ihnen zurückzuführen ist.</p>
<h3>Muster-Widerrufsformular</h3>
<p>(Wenn Sie den Vertrag widerrufen wollen, dann füllen Sie bitte dieses Formular aus und senden Sie es zurück.)</p>
<ul><li>An ${h.addressLine()}, E-Mail ${h.mail()}:</li><li>Hiermit widerrufe(n) ich/wir (*) den von mir/uns (*) abgeschlossenen Vertrag über den Kauf der folgenden Waren (*)/die Erbringung der folgenden Dienstleistung (*)</li><li>Bestellt am (*)/erhalten am (*)</li><li>Name des/der Verbraucher(s)</li><li>Anschrift des/der Verbraucher(s)</li><li>Unterschrift des/der Verbraucher(s) (nur bei Mitteilung auf Papier)</li><li>Datum</li></ul>
<p>(*) Unzutreffendes streichen.</p>
<h3>Widerrufsfunktion</h3>
<p>${h.policy('withdrawal_url') ? html`Sie können den Widerruf auch online über unsere ${h.link(String(h.policy('withdrawal_url')), 'Widerrufsfunktion')} erklären. Wir bestätigen den Eingang Ihres Widerrufs unverzüglich per E-Mail.` : h.missing('policies.withdrawal_url')}</p>
<h3>Gesetzliche Gewährleistung</h3>
<p>Verbraucherinnen und Verbraucher in der EU und im EWR können sich auf die gesetzliche Gewährleistung nach dem Recht ihres Aufenthaltsstaats berufen; sie beträgt mindestens zwei Jahre ab Lieferung (Richtlinie (EU) 2019/771). Bei einem Mangel, der innerhalb eines Jahres nach der Lieferung offenbar wird, wird vermutet, dass er bereits bei der Lieferung bestand.</p>`,
  };

  return [
    {
      id: 'overview',
      heading: 'Überblick',
      body: html`<p>Das Schweizer Recht sieht für Online-Käufe kein allgemeines gesetzliches Widerrufsrecht vor. Rückgaben richten sich deshalb nach unserer freiwilligen Rückgaberegelung unten. Ihre gesetzlichen Gewährleistungsrechte bei mangelhaften Produkten bleiben unberührt.${h.eu ? ' Als Verbraucherin oder Verbraucher in der EU oder im EWR haben Sie zusätzlich ein gesetzliches Widerrufsrecht, das unten beschrieben ist.' : ''}</p>`,
    },
    { id: 'voluntary', heading: 'Freiwillige Rückgabe', body: voluntary },
    {
      id: 'how',
      heading: 'So senden Sie ein Produkt zurück',
      body: html`<p>Bevor Sie etwas zurücksenden, kontaktieren Sie uns bitte unter ${h.mail()} mit Ihrer Bestellnummer und den Produkten, die Sie zurückgeben möchten. Rücksendungen gehen an eine Adresse in: ${returnTo ? html`${h.country(String(returnTo))}` : h.missing('policies.return_to')}. Die genaue Rücksendeadresse senden wir Ihnen per E-Mail.</p>`,
    },
    { id: 'costs', heading: 'Kosten der Rücksendung', body: costs },
    {
      id: 'refunds',
      heading: 'Rückerstattung',
      body: html`<p>Wir erstatten den Kaufpreis innerhalb von ${h.pol('refund_days')} Tagen nach Eingang der Rücksendung über das ursprüngliche Zahlungsmittel.</p>`,
    },
    {
      id: 'defects',
      heading: 'Beschädigte oder mangelhafte Produkte (Gewährleistung)',
      body: html`<p>Ist ein Produkt beschädigt oder mangelhaft, kontaktieren Sie uns bitte unter ${h.mail()} mit Ihrer Bestellnummer, einer Beschreibung des Mangels und Fotos. In vielen Fällen genügen die Fotos, und Sie müssen das Produkt nicht zurücksenden. Benötigen wir es zurück, tragen wir die Rücksendekosten.</p><p>Es gilt die gesetzliche Gewährleistung nach Schweizer Recht (Art. 197 ff. OR): Sie können zwischen einer Rückerstattung, einer Preisminderung oder, bei Gattungsware, einem Ersatzprodukt wählen (Art. 205 und 206 OR). Die Ansprüche verjähren zwei Jahre nach der Ablieferung (Art. 210 OR). Bitte melden Sie Mängel umgehend, sobald Sie sie entdecken (Art. 201 OR).</p>`,
    },
    eu,
  ];
}

export const pages = { impressum, privacy, terms, shipping, returns };

/** Konkrete Schweizer Freigrenze der Einfuhrsteuer und Beispiel der Verzollungsgebühr (G4). */
function swissImport(h) {
  const markets = h.store.policies?.ships_to ?? h.store.markets ?? [];
  if (!markets.includes('CH')) return '';
  const c = importCharges(h.store.policies);
  const ex = c.carrier_example;
  const rate = String(c.vat_rate_pct).replace('.', ',');
  return html`<p>Schweiz: Die Einfuhrsteuer wird nicht erhoben, wenn der Steuerbetrag höchstens CHF 5 beträgt. Beim MWST-Satz von ${rate} % entspricht dies einem Warenwert von rund CHF ${c.threshold_chf} inklusive Versandkosten (${h.link(c.sources.bazg, 'Bundesamt für Zoll und Grenzsicherheit')}). Bei Bestellungen über diesem Betrag fallen ${rate} % Einfuhrsteuer an, und der Transporteur verrechnet eine Verzollungsgebühr. Beispiel: ${ex.carrier === 'Swiss Post' ? 'Die Post' : ex.carrier} verlangt für Sendungen aus ${ex.origin === 'EU' ? 'der EU' : 'Ländern ausserhalb der EU'} CHF ${ex.base_fee_chf} plus ${ex.percent} % des Warenwerts (Stand ${c.as_of}; ${h.link(c.sources.carrier, 'aktuelle Gebühren des Transporteurs')}). Übersteigt Ihre Bestellung rund CHF ${c.threshold_chf}, zeigt der Warenkorb vor der Zahlung einen Hinweis an.</p>`;
}
