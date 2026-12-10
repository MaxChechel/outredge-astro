import { isNoindexedPath, pageIndex } from './site';
import { postIndex } from './posts';

/**
 * The pages a crawler is told about — ONE list, read by `sitemap.xml` and
 * `llms.txt`.
 *
 * DERIVED from the routes that exist, never written out: a hand-kept list of
 * pages is a second source of truth for what the site contains, and §5's rule
 * about second lists applies to URLs as much as to content. Two generators
 * each deriving their own copy is the same mistake one step removed — the day
 * one learns a new exclusion and the other does not, the sitemap and llms.txt
 * disagree about which pages exist.
 *
 * Two sources, both derived:
 * - the page FILES in src/pages/, minus underscore-prefixed files and anything
 *   under a `_` directory (not routes — that is how the styleguide is gated),
 *   dynamic routes (they cannot be enumerated from a filename) and 404 (a
 *   crawler should find it by getting a 404, not by being told);
 * - the pages added AS CONTENT (`slug` entries in src/content/pages/), which
 *   src/pages/[slug].astro builds — from the same adapter, so a page that
 *   exists is listed and a page that is listed exists;
 * - the posts (src/content/posts/), which src/pages/posts/[slug].astro builds,
 *   from src/lib/posts.ts in the same way. PROJECT: another collection-driven
 *   route contributes its entries here the same way.
 *
 * Then every noindexed path comes out, by THE ONE RULE BaseLayout's robots tag
 * reads (`isNoindexedPath`). A page told not to be indexed and then listed is a
 * page giving a crawler two contradictory instructions.
 */
const pageModules = import.meta.glob('../pages/**/*.astro');

const filePaths: readonly string[] = Object.keys(pageModules)
  .map((file) => file.replace(/^\.\.\/pages\//, '').replace(/\.astro$/, ''))
  .filter((name) => !name.split('/').some((segment) => segment.startsWith('_')))
  .filter((name) => !name.includes('['))
  .filter((name) => name !== '404')
  .map((name) => (name === 'index' ? '/' : `/${name.replace(/\/index$/, '')}`));

let paths: Promise<readonly string[]> | undefined;
export function indexedPaths(): Promise<readonly string[]> {
  paths ??= (async () => {
    const contentPaths = [
      ...(await pageIndex()).filter((p) => p.isNew).map((p) => p.path),
      ...(await postIndex()).map((p) => p.path),
    ];
    const all = [...new Set([...filePaths, ...contentPaths])];
    const kept = await Promise.all(all.map(async (path) => ((await isNoindexedPath(path)) ? [] : [path])));
    return kept.flat().sort();
  })();
  return paths;
}
