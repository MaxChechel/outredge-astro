import type { APIRoute } from 'astro';
import { isGroup, type NavLink } from '../data/navigation';
import { indexedPaths } from '../lib/routes';
import { SITE, getFooterLinks, getNavigation, pageIndex } from '../lib/site';
import { postIndex } from '../lib/posts';
import { canonicalUrl } from '../lib/urls';

/**
 * /llms.txt — a Markdown index of the site for language models (llmstxt.org).
 *
 * The required shape: one H1, a blockquote summary, then H2 sections of
 * `- [name](url): note` links. A Markdown file served as .txt, so its comments
 * would be `<!-- -->`, and its `#` lines are headings — the comment contract
 * reads it that way (§9).
 *
 * GENERATED, like the sitemap, and from the same page list (`indexedPaths`), so
 * every link in it is a page the build emits, none of them noindexed, and the
 * two files cannot disagree about which pages exist. Asserted on the built file
 * by the contract `llms.txt resolves`.
 *
 * A PAGE'S NAME is its entry's `label` (src/content/pages/), else the label a
 * visitor clicks in the menus; its NOTE is the description the nav gives it,
 * where it gives one. A page in neither is named by its path — plain, and never
 * wrong.
 *
 * PROJECT: content with its own pages contributes a section of its own, derived
 * from its adapter and never typed out. Leave out anything without a URL (the
 * starter's items have none, so they are not here) and anything noindexed:
 *
 *     const items = await getItems();
 *     sections.push(['Work', items.map((i) => ({ name: i.title, path: `/work/${i.slug}`, note: i.summary }))]);
 */
type Entry = { name: string; path: string; note?: string };

/** Every internal link the menus show, keyed by its exact path. First label wins. */
async function menuLinks(): Promise<Map<string, NavLink>> {
  const links = new Map<string, NavLink>();
  for (const link of [
    ...(await getFooterLinks()),
    ...(await getNavigation()).flatMap((item) => (isGroup(item) ? item.columns.flatMap((column) => column.links) : [item])),
  ]) {
    if (!links.has(link.href)) links.set(link.href, link);
  }
  return links;
}

/** Collapse whitespace; escape what would end a link's text early. */
const inline = (text: string): string => text.replace(/\s+/g, ' ').trim();
const linkText = (text: string): string => inline(text).replace(/([\\[\]])/g, '\\$1');

export const GET: APIRoute = async ({ site }) => {
  if (!site) throw new Error('llms.txt: `site` must be set in astro.config.mjs.');

  const links = await menuLinks();
  const labels = new Map((await pageIndex()).map((p) => [p.path, p.label]));
  /* Posts get their own heading, each with its description: the same indexed
     paths, split, so a post is listed once and only if it is indexed. */
  const posts = new Map((await postIndex()).map((p) => [p.path, p]));
  const indexed = await indexedPaths();
  const pages: Entry[] = indexed
    .filter((path) => !posts.has(path))
    .map((path) => {
      const link = links.get(path);
      return { name: labels.get(path) ?? link?.label ?? path, path, note: link?.description };
    });
  /* Newest first, as /posts lists them (postIndex's order), not by path. */
  const indexedSet = new Set(indexed);
  const postEntries: Entry[] = [...posts.values()]
    .filter((p) => indexedSet.has(p.path))
    .map((p) => ({ name: p.title, path: p.path, note: p.description }));
  const sections: [string, Entry[]][] = [['Pages', pages], ...(postEntries.length ? [['Posts', postEntries] as [string, Entry[]]] : [])];

  const body = [
    `# ${inline(SITE.name)}`,
    '',
    `> ${inline(SITE.description)}`,
    '',
    ...sections.flatMap(([heading, entries]) => [
      `## ${heading}`,
      '',
      ...entries.map(
        ({ name, path, note }) => `- [${linkText(name)}](${canonicalUrl(path, site)})${note ? `: ${inline(note)}` : ''}`,
      ),
      '',
    ]),
  ].join('\n');

  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
};
