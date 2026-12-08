// Build-time search index: <base>search-index.json (listed items only).
import { buildSearchIndex } from '@portfolio/commerce/search';
import { assetPath, items, productPath } from '../lib/site.js';

export function GET() {
  // Fadenabend: show the SVG twin of an illustration (see site.js vectorTwin).
  const web = items.map((i) => ({ ...i, images: i.images.map((im) => ({ ...im, src: im.web ?? im.src })) }));
  const index = buildSearchIndex(web, { itemUrl: productPath, imageUrl: assetPath });
  return new Response(JSON.stringify(index), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
