import type { APIRoute } from 'astro';
import { canonicalPath } from '../lib/urls';
import { indexedPaths } from '../lib/routes';

/**
 * /sitemap.xml (§8).
 *
 * Hand-rolled rather than @astrojs/sitemap: the integration is one more
 * dependency for forty lines, and it would need configuring to exclude the
 * styleguide anyway. Dependencies are default-no.
 *
 * The page list is `indexedPaths` (src/lib/routes.ts), DERIVED from the routes
 * that exist and shared with llms.txt so the two cannot disagree about which
 * pages the site has. The exclusions — `_` files, dynamic routes, 404, noindexed
 * paths — are stated there, once.
 *
 * PROJECT: a collection-driven route contributes its own entries. Add them the
 * same way — derived from `getCollection`, never typed out:
 *
 *     const items = await getItems();
 *     const urls = [...indexedPaths, ...items.map((i) => `/items/${i.slug}`)];
 */
export const GET: APIRoute = ({ site }) => {
  if (!site) throw new Error('sitemap.xml: `site` must be set in astro.config.mjs.');

  const urls = indexedPaths
    .map((path) => `  <url><loc>${new URL(canonicalPath(path), site).href}</loc></url>`)
    .join('\n');

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

  return new Response(body, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
};
