// Sitemap. Empty while the store is in preview mode (preview pages are noindex).
import { escapeHtml } from '@portfolio/commerce/html';
import { abs, items, origin, preview } from '../lib/site.js';
import { collectionPath, itemsOf, regions, styles } from '../lib/collections.js';

export function GET() {
  const paths = ['', 'shop/', 'about/', 'faq/', 'contact/', 'shipping/', 'returns/', 'privacy/', 'terms/', 'impressum/', ...[...styles, ...regions].filter((c) => itemsOf(c, items).length > 0).map((c) => collectionPath(c.kind, c.slug)), ...items.map((i) => `products/${i.id}/`)];
  const urls = preview || !origin ? [] : paths.map((p) => `<url><loc>${escapeHtml(abs(p))}</loc></url>`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
