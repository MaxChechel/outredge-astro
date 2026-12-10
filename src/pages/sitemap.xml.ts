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
 * that exist and the pages added as content, and shared with llms.txt so the
 * two cannot disagree about which pages the site has. The exclusions — `_`
 * files, dynamic routes, 404, noindexed paths — are stated there, once, and a
 * collection-driven route adds its entries there, not here.
 */
export const GET: APIRoute = async ({ site }) => {
  if (!site) throw new Error('sitemap.xml: `site` must be set in astro.config.mjs.');

  const urls = (await indexedPaths())
    .map((path) => `  <url><loc>${new URL(canonicalPath(path), site).href}</loc></url>`)
    .join('\n');

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

  return new Response(body, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
};
