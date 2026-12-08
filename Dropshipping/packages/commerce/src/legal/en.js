// English legal page templates (Switzerland first, optional EU/EEA sections).
// Each page function receives the helper object from common.js and returns
// an array of sections { id, heading, body } (falsy entries are skipped).
// All interpolations go through the `html` tag, which escapes them.

import { html } from '../html.js';
import { PRIVACY_LINKS } from './common.js';
import { importCharges } from '../import-charges.js';

export const titles = {
  impressum: 'Impressum',
  privacy: 'Privacy policy',
  terms: 'Terms and conditions',
  shipping: 'Shipping',
  returns: 'Returns and warranty',
};

/**
 * Meta descriptions (70–155 characters with a typical store name). The store may
 * pass its own description to override one.
 * @type {Record<string, (h: any) => string>}
 */
export const descriptions = {
  impressum: (h) => `Impressum (legal notice) of ${h.storeNameText()}: who operates the online shop, how to contact us and who is responsible for the content of this website.`,
  privacy: (h) => `Privacy policy of ${h.storeNameText()}: which personal data we process when you visit, contact us or order, how long we keep it and your rights.`,
  terms: (h) => `Terms and conditions of ${h.storeNameText()}: conclusion of the contract, prices, payment, delivery, warranty, returns, liability and applicable law.`,
  shipping: (h) => `Shipping at ${h.storeNameText()}: delivery countries, processing and delivery times, shipping costs, import duties and taxes, and parcel tracking.`,
  returns: (h) => `Returns and warranty at ${h.storeNameText()}: voluntary returns, how to send a product back and who pays, refunds, and what applies to defects.`,
};

export const storeNameFallback = 'this online shop';
export const missingWord = 'Missing';
export const lastUpdated = 'Last updated';
export const previewNote =
  'Preview: this text is a template. It will be completed and reviewed before the store accepts orders. It has not yet been reviewed by a lawyer.';

export const placeholderLabels = {
  'store.name': 'store name',
  'operator.legal_name': 'legal name of the operator',
  'operator.street': 'street and number',
  'operator.postal_code': 'postal code',
  'operator.city': 'city',
  'operator.country': 'country',
  'operator.email': 'contact email address',
  'operator.phone': 'telephone number (required for consumers in the EU/EEA)',
  'operator.eu_representative': 'EU representative under Art. 27 GDPR (decision of the operator)',
  'policies.return_to': 'country of the return address',
  'policies.withdrawal_url': 'online withdrawal function (Art. 11a Directive 2011/83/EU, applies from 19 June 2026)',
  'analytics.eu_consent': 'consent mechanism before analytics loads (required for visitors in the EU/EEA)',
  'policies.ships_to': 'delivery countries',
  'policies.ships_from': 'dispatch location of the supplier',
  'policies.processing_days': 'processing time in business days',
  'policies.delivery_days': 'estimated delivery time in business days',
  'policies.shipping_fee': 'shipping costs',
  'policies.duties': 'who pays import duties and import VAT',
  'policies.returns_window_days': 'voluntary return period in days',
  'policies.return_shipping_paid_by': 'who pays for return shipping',
  'policies.refund_days': 'refund period in days',
  'contact.form_provider': 'name of the contact form provider',
  'checkout.provider': 'details of the payment provider',
  'analytics.provider': 'details of the analytics provider',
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
    ? 'They include Swiss value added tax (VAT).'
    : 'The seller is not registered for Swiss value added tax (VAT), so no VAT is charged.';
}

/** @param {any} h */
function returnCostSentence(h) {
  const who = h.policy('return_shipping_paid_by');
  if (who === 'customer') return html`You bear the direct cost of returning the goods.`;
  if (who === 'seller') return html`We bear the cost of returning the goods.`;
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
      heading: 'Operator',
      body: html`<p>${h.storeName()} is operated by:</p><p>${h.address()}</p><p>Legal form: ${h.optional('legal_form') ?? 'sole proprietorship (Einzelunternehmen)'}${h.optional('uid') ? html`<br>Business identification number (UID): ${h.optional('uid')}` : ''}${h.optional('commercial_register') ? html`<br>Commercial register: ${h.optional('commercial_register')}` : ''}</p>`,
    },
    {
      id: 'contact',
      heading: 'Contact',
      body: html`<p>Email: ${h.mail()}${phone ? html`<br>Phone: ${phone}` : h.eu ? html`<br>Phone: ${h.missing('operator.phone')}` : ''}</p>`,
    },
    vat && {
      id: 'vat',
      heading: 'VAT number',
      body: html`<p>${vat}</p>`,
    },
    {
      id: 'responsible',
      heading: 'Responsible for the content',
      body: html`<p>${h.op('legal_name')}, address as above.</p>`,
    },
    {
      id: 'legal-basis',
      heading: 'Why this information is published',
      body: html`<p>Under Swiss law, anyone who offers goods or services online must state their identity and a contact address, including an email address, clearly and completely (Art. 3 para. 1 lit. s of the Federal Act against Unfair Competition, UWG).</p>`,
    },
    {
      id: 'external-links',
      heading: 'External links',
      body: html`<p>This website contains links to websites of third parties, for example payment providers. We have no influence on their content and accept no responsibility for it. The operator of a linked website is responsible for its content.</p>`,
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
      ? html`<p>This website is hosted on Cloudflare Pages, a service of Cloudflare, Inc., USA. When you open a page, your browser transmits technical data to the server, such as your IP address, the date and time, the page requested, the referring page, and your browser and operating system. Cloudflare processes these data to deliver the website and to protect it against attacks. We have no access to these logs.</p><p>Purpose: delivering the website and keeping it secure. Details: ${h.link(PRIVACY_LINKS['cloudflare-pages'], 'Cloudflare privacy policy')}.</p>`
      : html`<p>This website is hosted on GitHub Pages, a service of GitHub, Inc., USA. When you open a page, your browser transmits technical data to the server, such as your IP address, the date and time, the page requested, the referring page, and your browser and operating system. GitHub logs IP addresses for security purposes. We have no access to these logs.</p><p>Purpose: delivering the website and keeping it secure. Details: ${h.link(PRIVACY_LINKS['github-pages'], 'GitHub General Privacy Statement')}.</p>`;

  let contact;
  if (formEndpoint) {
    const name = formProvider ? html`${formProvider}` : h.missing('contact.form_provider');
    contact = html`<p>If you contact us by email or through the contact form, we process your email address, your name if you provide it, and the content of your message in order to answer your request.</p><p>The contact form is processed by ${name}, which receives the data you enter (name, email address, message) on our behalf.${formPrivacy ? html` Details: ${h.link(formPrivacy, html`privacy policy of ${name}`)}.` : ''}</p>`;
  } else {
    contact = html`<p>If you contact us by email, we process your email address, your name if you provide it, and the content of your message in order to answer your request. The contact form on this website does not send any data to a server: it opens your own email program with a prepared message, which you then send yourself.</p>`;
  }

  let orders;
  if (!ordering) {
    orders = html`<p>This store does not accept orders yet. No order or payment data is processed.</p>`;
  } else {
    const name = providerName(h);
    const intro = html`<p>When you place an order, we process your name, delivery address, email address, the products ordered and the payment status, in order to perform the contract (sale and delivery), to answer your questions and to meet statutory record-keeping obligations.</p>`;
    if (name === 'PayPal') {
      orders = html`${intro}<p>Payment is processed by PayPal. At checkout you are redirected to the PayPal website, where PayPal collects your payment details and delivery address as an independent controller under its own privacy statement. We receive from PayPal the information needed to process the order (name, delivery address, email address, amount and payment status), but not your card or account details. Details: ${h.link(PRIVACY_LINKS['paypal-standard-cart'], 'PayPal privacy statement')}.</p>`;
    } else if (name === 'Stripe') {
      orders = html`${intro}<p>Payment is processed by Stripe. At checkout you are redirected to a payment page operated by Stripe, where Stripe collects your payment details and, where required, your delivery address as an independent controller under its own privacy policy. We receive from Stripe the information needed to process the order (name, delivery address, email address, phone number, amount and payment status), but not your full card details. We use the phone number only for delivery (see the section Order fulfilment). Details: ${h.link(PRIVACY_LINKS['stripe-payment-links'], 'Stripe privacy policy')}.</p>`;
    } else {
      orders = html`${intro}<p>Payment is processed by an external payment provider: ${h.missing('checkout.provider')}</p>`;
    }
  }

  if (ordering && provider === 'stripe-checkout') {
    orders = html`${orders}<p>To start the payment, your browser sends the products and quantities in your cart to a checkout service that we operate on Cloudflare Workers (Cloudflare, Inc., USA). The service looks up the prices and creates the payment session with Stripe. Apart from technical connection data such as your IP address, it receives no personal data. It stores nothing, with one exception to prevent abuse: Cloudflare may count, on behalf of the service, how many payments are started from your IP address. This counter covers at most one minute at a time.</p>`;
  }
  const supplierName = h.policy('supplier_name');
  if (ordering && h.orderService === 'orders-worker') {
    orders = html`${orders}<p>After payment, Stripe notifies a second service that we also operate on Cloudflare Workers (Cloudflare, Inc., USA). It receives your name, delivery address, email address, phone number (if given) and the products ordered from Stripe and passes these details directly to our supplier${supplierName ? html` ${supplierName}` : ''}, which produces and ships your order. The service does not store your name, delivery address, email address or phone number. It stores the order number, the products ordered, the amounts, the order status and the parcel's tracking number.</p>`;
  }
  // Mailbox provider (G3), when configured in stores.json contact.mailbox_provider.
  const mailbox = h.contact.mailbox_provider;
  if (mailbox) {
    const mp = h.contact.mailbox_privacy_url;
    contact = html`${contact}<p>Emails are stored with our email provider ${mailbox}.${mp ? html` ${h.link(mp, 'privacy policy')}.` : ''}</p>`;
  }

  const fulfilment = ordering && {
    id: 'fulfilment',
    heading: 'Order fulfilment',
    body: html`<p>Products are shipped directly by our supplier (dropshipping). ${h.orderService === 'orders-worker' ? html`To deliver your order, we pass your name, delivery address, email address, phone number (if given) and the products ordered to the supplier${supplierName ? html` (${supplierName})` : ''} and through it to the shipping and logistics companies involved.` : 'To deliver your order, we pass your name, your delivery address and the products ordered, and, where the carrier requires it, your email address or phone number, to the supplier and through it to the shipping and logistics companies involved.'} Dispatch location of the supplier: ${h.pol('ships_from')}.</p>`,
  };

  const optOut = html`<p>You can prevent the counting at any time by blocking the analytics script with a content blocker or by disabling JavaScript for this website. The store works without it.</p>`;
  let analyticsBody;
  if (analytics === 'none') {
    analyticsBody = html`<p>We do not use any analytics or tracking tools.</p>`;
  } else if (analytics === 'cloudflare-web-analytics') {
    analyticsBody = html`<p>We use Cloudflare Web Analytics (Cloudflare, Inc., USA) to count page views. According to Cloudflare, it does not use cookies, local storage or other client-side state, and it does not fingerprint visitors by IP address or browser. For each page view, technical data such as the page address, the referring page, the browser and device type, and the country derived from the IP address are processed.</p><p>Purpose: understanding which pages are used, in order to improve the store. Details: ${h.link(PRIVACY_LINKS['cloudflare-web-analytics'], 'Cloudflare privacy policy')}.</p>${optOut}`;
  } else if (analytics === 'goatcounter') {
    analyticsBody = html`<p>We use GoatCounter to count page views. According to GoatCounter, it does not set cookies, does not use local storage and does not store IP addresses, and the service is hosted in the EU. For each page view, data such as the page address, the referring page, the browser, the screen size and the country derived from the IP address are processed to produce aggregated statistics.</p><p>Purpose: understanding which pages are used, in order to improve the store. Details: ${h.link(PRIVACY_LINKS.goatcounter, 'GoatCounter privacy policy')}.</p>${optOut}`;
  } else {
    analyticsBody = html`<p>We use an analytics service to count page views: ${h.missing('analytics.provider')}</p>${optOut}`;
  }

  const safeguards = 'on the basis of the safeguards stated in its privacy statement, for example certification under the Swiss-U.S. Data Privacy Framework or standard contractual clauses (Art. 16 FADP)';
  const abroadItems = [
    html`<li>${h.hosting === 'cloudflare-pages' ? 'Cloudflare, Inc.' : 'GitHub, Inc.'} (hosting), USA: ${safeguards};</li>`,
  ];
  if (analytics === 'cloudflare-web-analytics') {
    abroadItems.push(html`<li>Cloudflare, Inc. (analytics), USA: ${safeguards};</li>`);
  } else if (analytics === 'goatcounter') {
    abroadItems.push(html`<li>GoatCounter (analytics), EU: countries recognised by the Swiss Federal Council as providing adequate data protection (Art. 16 para. 1 FADP);</li>`);
  } else if (analytics !== 'none') {
    abroadItems.push(html`<li>the analytics provider: ${h.missing('analytics.provider')};</li>`);
  }
  if (ordering) {
    const pname = providerName(h);
    if (provider === 'stripe-checkout') abroadItems.push(html`<li>Cloudflare, Inc. (checkout service), USA: ${safeguards};</li>`);
    if (h.orderService === 'orders-worker') abroadItems.push(html`<li>Cloudflare, Inc. (order service), USA: ${safeguards};</li>`);
    abroadItems.push(html`<li>${pname ? html`${pname} (payment)` : 'the payment provider'}, which may process data in other countries: on the basis of the safeguards stated in its privacy statement;</li>`);
    abroadItems.push(html`<li>the supplier and the shipping and logistics companies involved (dispatch location: ${h.pol('ships_from')}): the disclosure is directly connected with the performance of the contract with you (Art. 17 para. 1 lit. b no. 1 FADP).</li>`);
  }

  return [
    {
      id: 'controller',
      heading: 'Controller',
      body: html`<p>The controller responsible for processing personal data on this website ("we") is:</p><p>${h.address()}<br>Email: ${h.mail()}</p><p>For all questions about data protection, please contact us at this email address.</p>`,
    },
    {
      id: 'overview',
      heading: 'Overview',
      body: html`<p>This privacy policy explains which personal data we process when you visit ${h.storeName()}, contact us or place an order, why we do so, and what rights you have. It is based on the Swiss Federal Act on Data Protection (FADP, German: DSG), in force since 1 September 2023${h.eu ? ', and, for visitors in the EU/EEA, on the General Data Protection Regulation (GDPR)' : ''}.</p><p>We process as little personal data as possible. This website does not set cookies, ${analytics === 'none' ? 'does not use analytics or tracking tools,' : 'uses only the cookieless analytics described below,'} and loads its fonts from its own server, so no data is sent to font services.</p>`,
    },
    { id: 'hosting', heading: 'Hosting and server logs', body: hosting },
    {
      id: 'cart',
      heading: 'Shopping cart (local storage)',
      body: html`<p>Your shopping cart is stored only in the local storage (localStorage) of your browser, on your device. It is not transmitted to us or to anyone else before you start the checkout. You can delete it at any time by emptying the cart or by clearing the site data in your browser.</p>`,
    },
    { id: 'contact', heading: 'Contact', body: contact },
    { id: 'orders', heading: 'Orders and payment', body: orders },
    fulfilment,
    { id: 'analytics', heading: 'Analytics', body: analyticsBody },
    {
      id: 'abroad',
      heading: 'Disclosure abroad',
      body: html`<p>Some of the recipients named above process personal data outside Switzerland. The recipients, their countries and the basis for the disclosure are:</p><ul>${abroadItems}</ul>`,
    },
    {
      id: 'retention',
      heading: 'Retention',
      body: html`<p>We keep personal data only as long as necessary for the purpose for which it was collected. Emails are kept until your request has been dealt with and for as long as they may be needed as evidence. Order and accounting records are kept for 10 years, as required by Swiss commercial law (Art. 958f of the Swiss Code of Obligations, CO). Server logs are kept by the hosting provider under its own rules.</p>`,
    },
    {
      id: 'rights',
      heading: 'Your rights',
      body: html`<p>Under the FADP you have in particular the right to:</p><ul><li>request access to your personal data, free of charge and normally within 30 days (Art. 25 FADP);</li><li>receive personal data you have provided to us in a common electronic format, or have it transferred to another controller (Art. 28 FADP);</li><li>have incorrect data corrected;</li><li>object to the processing and request deletion, unless we are required by law to keep the data.</li></ul><p>To exercise your rights, an email to ${h.mail()} is sufficient. We may ask for proof of identity. You can also contact the Federal Data Protection and Information Commissioner (FDPIC): ${h.link(PRIVACY_LINKS.fdpic, 'www.edoeb.admin.ch')}.</p>`,
    },
    h.eu && {
      id: 'eu',
      heading: 'Additional information for the EU/EEA',
      body: html`<p>If you are in the EU or EEA, the General Data Protection Regulation (GDPR) may also apply (Art. 3(2) GDPR).</p><p>Legal bases: performance of a contract and steps prior to entering into a contract (Art. 6(1)(b) GDPR) for orders and requests; compliance with legal obligations (Art. 6(1)(c) GDPR) for statutory retention; legitimate interests (Art. 6(1)(f) GDPR) in operating a secure website.${analytics === 'none' ? '' : h.store.analytics?.eu_consent === true ? html` For visitors in the EU/EEA, analytics is loaded only after consent (Art. 6(1)(a) GDPR); you can withdraw your consent at any time with effect for the future.` : html` Analytics for visitors in the EU/EEA: ${h.missing('analytics.eu_consent')}`}</p><p>You have the rights under Art. 15 to 22 GDPR: access, rectification, erasure, restriction of processing, data portability, and objection to processing based on legitimate interests. You have the right to lodge a complaint with a supervisory authority, in particular in the member state of your habitual residence (Art. 77 GDPR).</p><p>Representative in the EU (Art. 27 GDPR): ${h.policy('eu_representative') ?? h.missing('operator.eu_representative')}</p>`,
    },
    {
      id: 'changes',
      heading: 'Changes',
      body: html`<p>We update this privacy policy when our processing changes. The version published on this page applies.</p>`,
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
    contract = html`<p>This store does not accept orders yet. The product presentations on this website are not binding offers.</p>`;
  } else {
    const providerLabel = name ? html`${name}` : h.missing('checkout.provider');
    contract = html`<p>The presentation of products on this website is not a binding offer. These terms are available before you order and apply to your order. An order is placed in the following steps:</p><ol><li>Add products to the shopping cart.</li><li>Open the cart. There you can check all products, change quantities and remove products. This is how you correct input errors before ordering.</li><li>Select the checkout button. You are taken to the payment page of ${providerLabel}, which shows the total price including shipping costs and where you enter or confirm your delivery address and payment details. Before confirming, you can correct your entries there or return to the cart.</li><li>By confirming the payment, you place a binding order.</li><li>We confirm receipt of your order by email without delay. The contract is concluded with this confirmation.</li></ol>${provider === 'stripe-payment-links' ? html`<p>Each checkout covers one product. To order several different products, complete a separate checkout for each.</p>` : ''}<p>The contract language is ${h.languages()}. You receive the order details in the confirmation email.</p>`;
  }

  const langs = Array.isArray(h.store.languages) ? h.store.languages : [];
  const languageClause =
    langs.length > 1
      ? html`<p>These terms are published in ${h.languages()}. If the language versions differ, the ${h.language(langs[0])} version prevails.</p>`
      : '';

  let payment;
  if (!ordering) payment = html`<p>This store does not accept orders yet, so no payment methods are offered.</p>`;
  else if (name) payment = html`<p>Payment is made through ${name}, using the payment methods offered there. The price is due when you place the order (advance payment).</p>`;
  else payment = html`<p>Payment is made through ${h.missing('checkout.provider')}. The price is due when you place the order (advance payment).</p>`;

  return [
    {
      id: 'scope',
      heading: 'Scope',
      body: html`<p>These terms and conditions apply to all orders placed in the online store ${h.storeName()}. Differing terms of the buyer do not apply.</p>${languageClause}`,
    },
    {
      id: 'seller',
      heading: 'Seller',
      body: html`<p>The seller and your contracting party is ${h.addressLine()} (${h.optional('legal_form') ?? 'sole proprietorship'}), email ${h.mail()}. See also the ${h.link(h.page('impressum'), 'Impressum')}.</p>`,
    },
    { id: 'contract', heading: 'Conclusion of the contract', body: contract },
    {
      id: 'prices',
      heading: 'Prices',
      body: html`<p>All prices are final prices in ${currency === 'CHF' ? 'Swiss francs (CHF), as required by the Swiss Price Indication Ordinance (PBV)' : currency}. ${vatSentence(h)} ${shippingIncluded(h) ? html`Shipping to addresses in the delivery countries is included in the product prices; no shipping costs are added. Whether import duties and import VAT are included is stated on the ${h.link(h.page('shipping'), 'shipping page')}.` : html`Shipping costs are not included in the product prices; they are listed on the ${h.link(h.page('shipping'), 'shipping page')} and shown before you place your order. Whether import duties and import VAT are included is also stated on the shipping page.`}</p>`,
    },
    { id: 'payment', heading: 'Payment', body: payment },
    {
      id: 'delivery',
      heading: 'Delivery',
      body: html`<p>We deliver only to addresses in: ${h.shipsTo()}. Estimated delivery times, shipping costs and import charges are described on the ${h.link(h.page('shipping'), 'shipping page')}. Delivery times are estimates, not guaranteed dates; what happens if a delivery is late is also described there.</p>`,
    },
    {
      id: 'warranty',
      heading: 'Warranty',
      body: html`<p>The statutory warranty under Swiss law applies (Art. 197 ff. of the Swiss Code of Obligations, CO); we do not exclude or limit it. If a product is defective, you can choose between a refund (rescission of the purchase), a price reduction or, for standard goods, a replacement (Art. 205 and 206 CO). You do not bear any return costs for defective products. Please inspect the goods when you receive them and notify us of defects promptly once you discover them (Art. 201 CO). Warranty claims expire two years after delivery (Art. 210 CO). The procedure is described on the ${h.link(h.page('returns'), 'returns and warranty page')}.</p>`,
    },
    {
      id: 'returns',
      heading: 'Returns',
      body: html`<p>Our voluntary return policy is described on the ${h.link(h.page('returns'), 'returns and warranty page')}.</p>`,
    },
    {
      id: 'liability',
      heading: 'Liability',
      body: html`<p>We are liable in accordance with the statutory provisions. Mandatory liability, in particular under the Swiss Product Liability Act, remains unaffected.</p>`,
    },
    {
      id: 'privacy',
      heading: 'Data protection',
      body: html`<p>How we process personal data is described in the ${h.link(h.page('privacy'), 'privacy policy')}.</p>`,
    },
    {
      id: 'law',
      heading: 'Applicable law and place of jurisdiction',
      body: html`<p>These terms and the contracts concluded under them are governed by Swiss law. The United Nations Convention on Contracts for the International Sale of Goods (CISG) does not apply.</p><p>For consumers domiciled in Switzerland, the mandatory place of jurisdiction under Art. 32 of the Swiss Civil Procedure Code (CPC) applies: you can sue at your own domicile or at the seller's domicile, and the seller can sue you only at your domicile.</p>`,
    },
    h.eu && {
      id: 'eu',
      heading: 'Consumers in the EU/EEA',
      body: html`<p>If you are a consumer with your habitual residence in the EU or EEA, the choice of Swiss law does not deprive you of the protection of the mandatory consumer protection provisions of your country of residence (Art. 6(2) of the Rome I Regulation). Your statutory right of withdrawal and the legal guarantee are described on the ${h.link(h.page('returns'), 'returns and warranty page')}.</p>`,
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
    costs = html`<p>Shipping costs per order: ${h.missing('policies.shipping_fee')}</p>`;
  } else if (Number(fee.amount) === 0) {
    costs = html`<p>Shipping is included in the product prices. No shipping costs are added, whatever the order value.</p>`;
  } else {
    costs = html`<p>Shipping costs per order: ${h.money(fee)}.${freeFrom ? html` Shipping is free for orders from ${h.money(freeFrom)}.` : ''}</p><p>The shipping costs are shown before you place your order.</p>`;
  }

  const duties = h.policy('duties');
  const dutiesIntro = 'Parcels sent from abroad can be subject to import VAT, customs duties and clearance fees charged by the carrier.';
  let dutiesBody;
  if (duties === 'included') {
    dutiesBody = html`<p>${dutiesIntro} For deliveries to the countries listed above, these charges are included in our prices, so you do not pay anything extra on delivery. If a carrier nevertheless asks you to pay such charges, please contact us at ${h.mail()}.</p>`;
  } else if (duties === 'customer') {
    dutiesBody = html`<p>${dutiesIntro} These charges are not included in our prices. They are collected from you by the carrier on delivery.</p>${swissImport(h)}`;
  } else {
    dutiesBody = html`<p>${dutiesIntro} ${h.missing('policies.duties')}</p>`;
  }

  return [
    {
      id: 'destinations',
      heading: 'Delivery countries',
      body: html`<p>We deliver to: ${h.shipsTo()}.</p>`,
    },
    {
      id: 'dispatch',
      heading: 'Dispatch by the supplier',
      body: html`<p>Products are shipped directly by our supplier (dropshipping). Dispatch location: ${h.pol('ships_from')}. If you order several products, they may arrive in separate parcels.</p>`,
    },
    {
      id: 'times',
      heading: 'Processing and delivery times',
      body: html`<p>Orders are usually handed to the carrier within ${h.pol('processing_days')} business days. Delivery then usually takes ${h.pol('delivery_days')} business days.</p><p>These are estimates based on typical delivery times, not guaranteed delivery dates. Delays can occur, for example during customs clearance or at peak times.</p>`,
    },
    { id: 'costs', heading: 'Shipping costs', body: costs },
    { id: 'duties', heading: 'Import duties and taxes', body: dutiesBody },
    {
      id: 'tracking',
      heading: 'Tracking',
      body: html`<p>When your order has been dispatched, we send you the tracking number by email, if the shipping method provides one.</p>`,
    },
    {
      id: 'problems',
      heading: 'Late, lost or damaged parcels',
      body: html`<p>If your parcel has not arrived within the estimated delivery time, or arrives damaged, please contact us at ${h.mail()} with your order number. We check the status with the supplier and the carrier and inform you of the next steps.</p><p>If the delivery has still not arrived after a reasonable additional period that we agree with you, you can cancel the order for the products not received, and we refund the amount paid for them.</p>`,
    },
  ];
}

// ---------------------------------------------------------------------------

/** @param {any} h */
export function returns(h) {
  const windowDays = h.policy('returns_window_days');
  let voluntary;
  if (windowDays === null) {
    voluntary = html`<p>Return period: ${h.missing('policies.returns_window_days')}</p>`;
  } else if (Number(windowDays) === 0) {
    voluntary = html`<p>We do not take back products that are free of defects. Your warranty rights for defective products remain unaffected.</p>`;
  } else {
    voluntary = html`<p>You can return products within ${windowDays} days of receiving them, without giving reasons. Products must be unused and complete and, where possible, returned in their original packaging.</p>`;
  }

  const who = h.policy('return_shipping_paid_by');
  let costs;
  if (who === 'customer') costs = html`<p>For voluntary returns, you bear the cost of returning products.</p>`;
  else if (who === 'seller') costs = html`<p>For voluntary returns, we bear the cost of returning products.</p>`;
  else costs = html`<p>${h.missing('policies.return_shipping_paid_by')}</p>`;
  costs = html`${costs}<p>You never bear return costs for defective products.</p>`;

  const returnTo = h.policy('return_to');

  const eu = h.eu && {
    id: 'eu-withdrawal',
    heading: 'Right of withdrawal for consumers in the EU/EEA',
    body: html`<p>If you are a consumer with your habitual residence in the EU or EEA, you have the following statutory right of withdrawal (Directive 2011/83/EU) in addition to our voluntary return policy.</p>
<h3>Right of withdrawal</h3>
<p>You have the right to withdraw from this contract within 14 days without giving any reason. The withdrawal period expires 14 days after the day on which you, or a third party other than the carrier and indicated by you, acquire physical possession of the goods. If you ordered several goods that are delivered separately, the period starts when you acquire physical possession of the last good.</p>
<p>To exercise the right of withdrawal, you must inform us (${h.addressLine()}, email ${h.mail()}) of your decision to withdraw from this contract by an unequivocal statement (for example, a letter sent by post or an email). You may use the model withdrawal form below, but it is not obligatory. To meet the withdrawal deadline, it is sufficient for you to send your communication concerning your exercise of the right of withdrawal before the withdrawal period has expired.</p>
<h3>Effects of withdrawal</h3>
<p>If you withdraw from this contract, we shall reimburse to you all payments received from you, including the costs of delivery (with the exception of the supplementary costs resulting from your choice of a type of delivery other than the least expensive type of standard delivery offered by us), without undue delay and in any event not later than 14 days from the day on which we are informed about your decision to withdraw from this contract. We will carry out such reimbursement using the same means of payment as you used for the initial transaction, unless you have expressly agreed otherwise; in any event, you will not incur any fees as a result of such reimbursement. We may withhold reimbursement until we have received the goods back or you have supplied evidence of having sent back the goods, whichever is the earliest.</p>
<p>You shall send back the goods to us at the address above, or to the return address we give you, without undue delay and in any event not later than 14 days from the day on which you communicate your withdrawal from this contract to us. The deadline is met if you send back the goods before the period of 14 days has expired. ${returnCostSentence(h)} You are only liable for any diminished value of the goods resulting from the handling other than what is necessary to establish the nature, characteristics and functioning of the goods.</p>
<h3>Model withdrawal form</h3>
<p>(Complete and return this form only if you wish to withdraw from the contract.)</p>
<ul><li>To ${h.addressLine()}, email ${h.mail()}:</li><li>I/We (*) hereby give notice that I/We (*) withdraw from my/our (*) contract of sale of the following goods (*)/for the provision of the following service (*),</li><li>Ordered on (*)/received on (*),</li><li>Name of consumer(s),</li><li>Address of consumer(s),</li><li>Signature of consumer(s) (only if this form is notified on paper),</li><li>Date</li></ul>
<p>(*) Delete as appropriate.</p>
<h3>Withdrawal function</h3>
<p>${h.policy('withdrawal_url') ? html`You can also withdraw online using our ${h.link(String(h.policy('withdrawal_url')), 'withdrawal function')}. We confirm receipt of your withdrawal by email without delay.` : h.missing('policies.withdrawal_url')}</p>
<h3>Legal guarantee</h3>
<p>Consumers in the EU/EEA can rely on the legal guarantee under the law of their country of residence, which lasts at least two years from delivery (Directive (EU) 2019/771). A defect that becomes apparent within one year of delivery is presumed to have existed at the time of delivery.</p>`,
  };

  return [
    {
      id: 'overview',
      heading: 'Overview',
      body: html`<p>Swiss law does not provide a general statutory right to withdraw from purchases made online. Returns are therefore governed by our voluntary return policy below. Your statutory warranty rights for defective products remain unaffected.${h.eu ? ' If you are a consumer in the EU or EEA, you also have a statutory right of withdrawal, described below.' : ''}</p>`,
    },
    { id: 'voluntary', heading: 'Voluntary returns', body: voluntary },
    {
      id: 'how',
      heading: 'How to return a product',
      body: html`<p>Before sending anything back, please contact us at ${h.mail()} with your order number and the products you want to return. Returns go to an address in: ${returnTo ? html`${h.country(String(returnTo))}` : h.missing('policies.return_to')}. We send you the exact return address by email.</p>`,
    },
    { id: 'costs', heading: 'Return shipping costs', body: costs },
    {
      id: 'refunds',
      heading: 'Refunds',
      body: html`<p>We refund the purchase price within ${h.pol('refund_days')} days of receiving the returned products, using the original means of payment.</p>`,
    },
    {
      id: 'defects',
      heading: 'Damaged or defective products (warranty)',
      body: html`<p>If a product is damaged or defective, please contact us at ${h.mail()} with your order number, a description of the defect and photos. In many cases the photos are enough and you do not need to send the product back. If we do need it back, we bear the return costs.</p><p>The statutory warranty under Swiss law applies (Art. 197 ff. CO): you can choose between a refund, a price reduction or, for standard goods, a replacement (Art. 205 and 206 CO). Claims expire two years after delivery (Art. 210 CO). Please report defects promptly once you discover them (Art. 201 CO).</p>`,
    },
    eu,
  ];
}

export const pages = { impressum, privacy, terms, shipping, returns };

/** Concrete Swiss import-VAT threshold and carrier-fee example (G4). */
function swissImport(h) {
  const markets = h.store.policies?.ships_to ?? h.store.markets ?? [];
  if (!markets.includes('CH')) return '';
  const c = importCharges(h.store.policies);
  const ex = c.carrier_example;
  return html`<p>Switzerland: import VAT is not collected when the tax amount is CHF 5 or less. At the VAT rate of ${c.vat_rate_pct} %, this corresponds to a value of about CHF ${c.threshold_chf} including shipping (${h.link(c.sources.bazg, 'Federal Office for Customs and Border Security')}). For orders above this amount, ${c.vat_rate_pct} % import VAT is due and the carrier adds a clearance fee. Example: ${ex.carrier} charges CHF ${ex.base_fee_chf} plus ${ex.percent} % of the value for parcels from ${ex.origin === 'EU' ? 'the EU' : 'outside the EU'} (as of ${c.as_of}; see the ${h.link(c.sources.carrier, "carrier's current fees")}). Before you pay, the cart shows a notice when your order exceeds about CHF ${c.threshold_chf}.</p>`;
}
