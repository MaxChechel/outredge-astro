import type { APIRoute } from 'astro';
import { SITE } from '../consts';
import { footerLinks, navigation, isGroup, type NavLink } from '../data/navigation';
import { indexedPaths } from '../lib/routes';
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
 * A PAGE'S NAME AND NOTE come from the site's own link lists (navigation.ts):
 * the label a visitor clicks, and the description where the nav gives one. A
 * page in no list is named by its path — plain, and never wrong.
 *
 * PROJECT: content with its own pages contributes a section of its own, derived
 * from its adapter and never typed out. Leave out anything without a URL (the
 * starter's items have none, so they are not here) and anything noindexed:
 *
 *     const items = await getItems();
 *     sections.push(['Work', items.map((i) => ({ name: i.title, path: `/work/${i.slug}`, note: i.summary }))]);
 */
type Entry = { name: string; path: string; note?: string };

/** Every internal link the site shows, keyed by its exact path. First label wins. */
const labels = new Map<string, NavLink>();
for (const link of [
  ...footerLinks,
  ...navigation.flatMap((item) => (isGroup(item) ? item.columns.flatMap((column) => column.links) : [item])),
]) {
  if (!labels.has(link.href)) labels.set(link.href, link);
}

/** Collapse whitespace; escape what would end a link's text early. */
const inline = (text: string): string => text.replace(/\s+/g, ' ').trim();
const linkText = (text: string): string => inline(text).replace(/([\\[\]])/g, '\\$1');

export const GET: APIRoute = ({ site }) => {
  if (!site) throw new Error('llms.txt: `site` must be set in astro.config.mjs.');

  const pages: Entry[] = indexedPaths.map((path) => {
    const link = labels.get(path);
    return { name: link?.label ?? path, path, note: link?.description };
  });
  const sections: [string, Entry[]][] = [['Pages', pages]];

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
