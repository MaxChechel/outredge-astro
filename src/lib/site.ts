import { getCollection, type CollectionEntry } from 'astro:content';
import { getImage } from 'astro:assets';
import type { PageData, SiteData } from '../content.config';
import type { SectionInput } from '../schema/sections';
import { SITE, isNoindexed } from '../consts';
import { getItems, type ItemView } from './items';
import { routed, type NavItem, type NavLink } from '../data/navigation';

/**
 * The pages-and-site adapter (§5): the only file that reads the `pages` and
 * `site` collections. Pages, the nav, the footer, the sitemap and llms.txt all
 * ask it, and get view models — never a `CollectionEntry`.
 *
 * Entries are read through `PageData` / `SiteData`, the schemas' own inferred
 * types: `CollectionEntry<…>['data']` is `any` here (content.config.ts).
 */

type PageEntry = Omit<CollectionEntry<'pages'>, 'data'> & { data: PageData };
type Route = NonNullable<PageData['route']>;

/** Where each built-in page lives. */
const ROUTE_PATHS: Record<Route, string> = { home: '/', contact: '/contact', '404': '/404' };

/** A link drawn as a button. `external` when it leaves this site. */
export interface LinkView {
  label: string;
  href: string;
  external: boolean;
}

/** A button: `primary` for the first one written, `secondary` after it. */
export interface ActionView extends LinkView {
  variant: 'primary' | 'secondary';
}

export type SectionView =
  | { type: 'items'; eyebrow?: string; heading: string; lede?: string; items: ItemView[] }
  | { type: 'faq'; eyebrow?: string; heading: string; lede?: string; items: { question: string; answer: string[] }[] }
  | {
      type: 'cta';
      eyebrow?: string;
      heading: string;
      body?: string;
      theme: 'light' | 'dark';
      primary?: LinkView;
      secondary?: LinkView;
    }
  | { type: 'logos'; label: string; logos: { name: string; slug: string }[] };

export interface PageView {
  path: string;
  title: string;
  description: string;
  label: string;
  eyebrow?: string;
  heading: string;
  lede?: string;
  actions: ActionView[];
  /** Root-relative URL of the share picture, already 1200 × 630. */
  ogImage?: string;
  noindex: boolean;
  sections: SectionView[];
}

const pathOf = (page: PageData): string => (page.route ? ROUTE_PATHS[page.route] : `/${page.slug}`);

let entries: Promise<PageEntry[]> | undefined;
/** Every page entry, checked once: one entry per route, one per slug. */
async function pageEntries(): Promise<PageEntry[]> {
  entries ??= (async () => {
    const all = (await getCollection('pages')) as PageEntry[];
    const seen = new Map<string, string>();
    for (const entry of all) {
      const path = pathOf(entry.data);
      const other = seen.get(path);
      if (other) throw new Error(`pages: ${path} is claimed by both ${other} and ${entry.id}. Each page needs its own route or slug.`);
      seen.set(path, entry.id);
    }
    for (const route of Object.keys(ROUTE_PATHS)) {
      if (!all.some((e) => e.data.route === route)) {
        throw new Error(`pages: no entry for the built-in page "${route}". Add src/content/pages/${route}.md with \`route: ${route}\`.`);
      }
    }
    return all;
  })();
  return entries;
}

/**
 * Buttons as written, minus any to a route this build does not emit (the
 * styleguide outside dev and styleguide builds). The variant follows the
 * position AS WRITTEN, so dropping the first button does not promote the
 * second: what an editor wrote as the quiet option stays quiet.
 */
const toLink = (a: { label: string; href: string }): LinkView => ({ ...a, external: /^https?:\/\//.test(a.href) });
const toActions = (actions: readonly { label: string; href: string }[]): ActionView[] =>
  actions.flatMap((a, i) =>
    routed(a) ? [{ ...toLink(a), variant: i === 0 ? ('primary' as const) : ('secondary' as const) }] : [],
  );

async function toSection(s: SectionInput): Promise<SectionView> {
  switch (s.type) {
    case 'items':
      return { ...s, items: await getItems() };
    case 'faq':
      return s;
    case 'cta': {
      const [primary, secondary] = s.actions.filter(routed).map(toLink);
      return { type: 'cta', eyebrow: s.eyebrow, heading: s.heading, body: s.body, theme: s.theme, primary, secondary };
    }
    case 'logos':
      return s;
    default: {
      const unhandled: never = s;
      throw new Error(`site.ts: no view for section ${JSON.stringify(unhandled)}`);
    }
  }
}

/** The share picture's size, as og:image:width/height declare it. */
const OG = { width: 1200, height: 630 } as const;

async function toView(page: PageData): Promise<PageView> {
  /* TOO SMALL IS AN ERROR, AND IT IS CAUGHT HERE, NOT IN THE SCHEMA: when the
     schema runs, `image()` is still a placeholder string ("__ASTRO_IMAGE_…") —
     its size is filled in afterwards — so a refine there sees no width and
     fails every picture (measured). Here it is the real metadata. A picture
     smaller than the crop is scaled UP, and every share card is soft. */
  if (page.ogImage && (page.ogImage.width < OG.width || page.ogImage.height < OG.height)) {
    throw new Error(
      `pages: "${page.route ?? page.slug}" ogImage is ${page.ogImage.width} × ${page.ogImage.height}; ` +
        `it must be at least ${OG.width} × ${OG.height}, the size it is cropped to.`,
    );
  }
  const og = page.ogImage
    ? await getImage({ src: page.ogImage, ...OG, fit: 'cover', format: 'jpeg' })
    : undefined;
  return {
    path: pathOf(page),
    title: page.title,
    description: page.description,
    label: page.label,
    eyebrow: page.eyebrow,
    heading: page.heading,
    lede: page.lede,
    actions: toActions(page.actions),
    ogImage: og?.src,
    noindex: page.noindex,
    sections: await Promise.all(page.sections.map(toSection)),
  };
}

/** A built-in page's words and sections. */
export async function getPage(route: Route): Promise<PageView> {
  const entry = (await pageEntries()).find((e) => e.data.route === route);
  if (!entry) throw new Error(`pages: no entry for "${route}"`);
  return toView(entry.data);
}

/** Every page added as content (a `slug` entry), for src/pages/[slug].astro. */
export async function getNewPages(): Promise<PageView[]> {
  const all = (await pageEntries()).filter((e) => e.data.slug);
  return Promise.all(all.map((e) => toView(e.data)));
}

/** Every page entry's path, label and noindex flag — cheap, no images. */
export async function pageIndex(): Promise<{ path: string; label: string; noindex: boolean; isNew: boolean }[]> {
  return (await pageEntries()).map((e) => ({
    path: pathOf(e.data),
    label: e.data.label,
    noindex: e.data.noindex,
    isNew: Boolean(e.data.slug),
  }));
}

/**
 * THE ONE NOINDEX RULE. A path is kept out of search results, the sitemap and
 * llms.txt when the system says so (SITE.noindex — its own routes) or its page
 * entry does (`noindex: true`). BaseLayout's robots tag, the sitemap and
 * llms.txt all ask this, so they cannot disagree.
 */
export async function isNoindexedPath(path: string): Promise<boolean> {
  if (isNoindexed(path)) return true;
  return (await pageIndex()).some((p) => p.noindex && p.path === path);
}

let site: Promise<SiteData> | undefined;
async function siteData(): Promise<SiteData> {
  site ??= (async () => {
    const all = await getCollection('site');
    if (all.length !== 1) {
      throw new Error(`site: expected exactly one entry (src/content/site/site.md), found ${all.length}.`);
    }
    return all[0].data as SiteData;
  })();
  return site;
}

/** The shared labels. */
export async function getLabels(): Promise<SiteData['labels']> {
  return (await siteData()).labels;
}

/**
 * The header menu, minus links to routes this build does not emit, and minus any
 * column or group left empty. A group's id — which wires its button, panel and
 * `aria-controls` — is derived from its label.
 */
export async function getNavigation(): Promise<NavItem[]> {
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return (await siteData()).nav.flatMap((item): NavItem[] => {
    if (!('columns' in item)) return routed(item) ? [item] : [];
    const columns = item.columns
      .map((column) => ({ ...column, links: column.links.filter(routed) }))
      .filter((column) => column.links.length > 0);
    return columns.length ? [{ label: item.label, id: `nav-${slug(item.label)}`, columns }] : [];
  });
}

/** The footer's links, minus links to routes this build does not emit. */
export async function getFooterLinks(): Promise<NavLink[]> {
  return (await siteData()).footer.filter(routed);
}

/* The site's identity — name, origin, locale — is not content: it is set once,
   by a developer, in src/consts.ts (README, checklist step 1). */
export { SITE };
