import { isNoindexed } from '../consts';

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
 * Excluded, and why:
 * - underscore-prefixed files, and anything under a `_` directory — not routes
 *   (that is how the styleguide is gated);
 * - dynamic routes — they cannot be enumerated from a filename. PROJECT: a
 *   collection-driven route contributes its own entries, derived from its
 *   adapter, at each consumer (see sitemap.xml.ts);
 * - 404 — a crawler should find it by getting a 404, not by being told;
 * - every noindexed path — the same list BaseLayout emits the robots meta from.
 *   A page told not to be indexed and then listed is a page giving a crawler two
 *   contradictory instructions.
 */
const pageModules = import.meta.glob('../pages/**/*.astro');

export const indexedPaths: readonly string[] = Object.keys(pageModules)
  .map((file) => file.replace(/^\.\.\/pages\//, '').replace(/\.astro$/, ''))
  .filter((name) => !name.split('/').some((segment) => segment.startsWith('_')))
  .filter((name) => !name.includes('['))
  .filter((name) => name !== '404')
  .map((name) => (name === 'index' ? '/' : `/${name.replace(/\/index$/, '')}`))
  .filter((path) => !isNoindexed(path))
  .sort();
