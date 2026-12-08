// Build-time search index: <base>search-index.json (listed items only).
import { buildSearchIndex } from '@portfolio/commerce/search';
import { assetPath, items, productPath } from '../lib/site.js';

export function GET() {
  const index = buildSearchIndex(items, { itemUrl: productPath, imageUrl: assetPath });
  return new Response(JSON.stringify(index), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
