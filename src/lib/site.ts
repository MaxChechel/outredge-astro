import { getCollection, type CollectionEntry } from 'astro:content';
import { getImage } from 'astro:assets';
import type { PageData, SiteData } from '../content.config';
import type { SectionInput } from '../schema/sections';
import { PROJECT_SECTION_TYPES, type ProjectSectionInput } from '../schema/project-sections';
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
const ROUTE_PATHS: Record<Route, string> = { home: '/', contact: '/contact', '404': '/404', posts: '/posts' };

/** A link drawn as a button. `external` when it leaves this site. */
export interface LinkView {
  label: string;
  href: string;
  external: boolean;
}

/**
 * A picture, normalised to a plain shape (the same one `ItemImage` is, in
 * src/lib/items.ts): what an <img> needs, and nothing about where it came from.
 */
export interface PictureView {
  src: string;
  /** `url 400w, url 800w, …` — every candidate at or below the source's real width. */
  srcset: string;
  width: number;
  height: number;
  alt: string;
}

/**
 * An action: a button, or a text link (`style`). A button is `primary` when it
 * is the first action written, `secondary` after it.
 */
export interface ActionView extends LinkView {
  style: 'button' | 'link';
  variant: 'primary' | 'secondary';
}

/**
 * A PROJECT section's view, derived from its schema by shape (§13): a picture
 * becomes a sized picture, a list of actions becomes buttons and links, a link
 * becomes a link or nothing (its page is not built), and the rest passes
 * through. Section mode adds types without touching this file; `toProjectView`
 * below is the same mapping at run time.
 */
type ViewOf<T> = T extends { src: ImageMetadata; alt: string }
  ? PictureView
  : T extends readonly (infer U)[]
    ? U extends { label: string; href: string; style: 'button' | 'link' }
      ? ActionView[]
      : ViewOf<U>[]
    : T extends { label: string; href: string }
      ? LinkView | undefined
      : T extends object
        ? { [K in keyof T]: ViewOf<T[K]> }
        : T;
export type ProjectSectionView = ViewOf<ProjectSectionInput>;

/** Every section but the CTA can set its band's theme (src/schema/sections.ts, `band`). */
export type SectionView = (
  | ProjectSectionView
  | { type: 'items'; eyebrow?: string; heading: string; lede?: string; items: ItemView[] }
  | { type: 'faq'; eyebrow?: string; heading: string; lede?: string; items: { question: string; answer: string[] }[] }
  | {
      type: 'cta';
      eyebrow?: string;
      heading: string;
      body?: string;
      theme: 'light' | 'dark';
      actions: ActionView[];
    }
  | { type: 'logos'; label: string; logos: { name: string; slug: string }[] }
  | { type: 'prose'; eyebrow?: string; heading?: string; lede?: string; html: string }
  | {
      type: 'split';
      eyebrow?: string;
      heading: string;
      lede?: string;
      body: string[];
      actions: ActionView[];
      image: PictureView;
      imageSide: 'start' | 'end';
    }
  | { type: 'features'; eyebrow?: string; heading: string; lede?: string; features: { title: string; body: string }[] }
  | {
      type: 'cards';
      eyebrow?: string;
      heading: string;
      lede?: string;
      cards: { title: string; body: string; image?: PictureView; link?: LinkView }[];
    }
  | { type: 'stats'; eyebrow?: string; heading?: string; lede?: string; stats: { value: string; label: string }[] }
  | { type: 'quote'; quote: string; attribution: string; source?: string }
) & { theme?: 'light' | 'dark' };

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
 * Actions as written, minus any to a route this build does not emit (the
 * styleguide outside dev and styleguide builds). The primary button is the
 * first BUTTON as written, so dropping it does not promote the next one: what
 * an editor wrote as the quiet option stays quiet. A text link has no variant
 * to speak of; it carries `secondary` and the renderer ignores it.
 */
const toLink = (a: { label: string; href: string }): LinkView => ({ ...a, external: /^https?:\/\//.test(a.href) });
const toActions = (actions: readonly { label: string; href: string; style: 'button' | 'link' }[]): ActionView[] => {
  const firstButton = actions.findIndex((a) => a.style === 'button');
  return actions.flatMap((a, i) =>
    routed(a)
      ? [{ ...toLink(a), style: a.style, variant: i === firstButton ? ('primary' as const) : ('secondary' as const) }]
      : [],
  );
};

/**
 * A picture's candidates, clamped to the source's REAL width: Astro will not
 * upscale, but `getImage()` still reports the width asked for, so an unclamped
 * candidate names a file smaller than it claims (src/lib/items.ts, same rule).
 */
export async function toPicture(p: { src: ImageMetadata; alt: string }, widths: readonly number[]): Promise<PictureView> {
  const candidates = widths.filter((w) => w < p.src.width);
  candidates.push(Math.min(Math.max(...widths), p.src.width));
  const fallback = candidates[Math.floor((candidates.length - 1) / 2)];
  const image = await getImage({ src: p.src, format: 'webp', width: fallback, widths: candidates });
  return {
    src: image.src,
    srcset: image.srcSet.attribute,
    width: fallback,
    height: Math.round((fallback * p.src.height) / p.src.width),
    alt: p.alt,
  };
}

/** A split's picture is up to half the 82rem container; a card's, a third of it. */
const SPLIT_WIDTHS = [480, 800, 1200];
const CARD_WIDTHS = [400, 800, 1200];

/**
 * THE PROSE VOCABULARY, CLOSED. What Markdown makes of a page body, and nothing
 * else: a tag or an attribute outside this list fails the build, naming it.
 * Markdown passes HTML written into it straight through, so without this a
 * body could carry an <iframe>, an inline style or a second <h1>, and none of
 * the section types would know. A picture goes in a `split` or `cards` section;
 * a fenced code block is not here because its highlighter writes inline styles.
 */
const PROSE_TAGS: Record<string, readonly string[]> = {
  p: [],
  h2: ['id'],
  h3: ['id'],
  h4: ['id'],
  ul: [],
  ol: ['start'],
  li: [],
  a: ['href'],
  strong: [],
  em: [],
  code: [],
  blockquote: [],
  hr: [],
  br: [],
};

/**
 * A rendered Markdown body, held to PROSE_TAGS. `where` names the entry in the
 * error ("pages: \"pricing\"", "posts: \"spring-update\""); `picture` says
 * where a picture goes instead, for that collection.
 */
export function checkedProse(where: string, html: string, picture: string): string {
  for (const m of html.matchAll(/<([a-zA-Z][\w-]*)((?:\s+[^\s=>]+(?:="[^"]*")?)*)\s*\/?>/g)) {
    const [, tag, attrs] = m;
    const allowed = PROSE_TAGS[tag.toLowerCase()];
    if (!allowed) {
      throw new Error(
        `${where} body has a <${tag}>. A body is plain Markdown — paragraphs, ## and ### subheadings, ` +
          `lists, links, bold, italic, quotes, inline code. ${picture}; anything else needs a developer.`,
      );
    }
    for (const [, name] of attrs.matchAll(/\s+([^\s=>]+)/g)) {
      if (!allowed.includes(name)) {
        throw new Error(`${where} body has a <${tag} ${name}=…>. HTML attributes are not part of a body: write plain Markdown.`);
      }
    }
  }
  return html;
}

const proseHtml = (entry: PageEntry): string =>
  checkedProse(
    `pages: "${entry.data.route ?? entry.data.slug}"`,
    entry.rendered?.html ?? '',
    'A picture goes in a `split` or `cards` section',
  );

/** Is this one of the project's own types (src/schema/project-sections.ts)? */
export const isProjectSection = <T extends { type: string }>(s: T): s is Extract<T, { type: ProjectSectionInput['type'] }> =>
  PROJECT_SECTION_TYPES.includes(s.type);

/** A project section's pictures are laid out by its own component, anywhere from a card to the full container. */
const PROJECT_WIDTHS = [480, 800, 1280];

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isPictureInput = (v: unknown): v is { src: ImageMetadata; alt: string } =>
  isRecord(v) && typeof v.alt === 'string' && isRecord(v.src) && 'width' in v.src && 'format' in v.src;
const isLinkInput = (v: unknown): v is { label: string; href: string } =>
  isRecord(v) && typeof v.label === 'string' && typeof v.href === 'string';
const isActionInput = (v: unknown): v is { label: string; href: string; style: 'button' | 'link' } =>
  isLinkInput(v) && ((v as { style?: unknown }).style === 'button' || (v as { style?: unknown }).style === 'link');

/** `ViewOf` at run time: the same mapping, by the same shapes. */
async function toProjectView(v: unknown): Promise<unknown> {
  if (Array.isArray(v)) return v.length > 0 && v.every(isActionInput) ? toActions(v) : Promise.all(v.map(toProjectView));
  if (isPictureInput(v)) return toPicture(v, PROJECT_WIDTHS);
  if (isLinkInput(v)) return routed(v) ? toLink(v) : undefined;
  if (isRecord(v)) return Object.fromEntries(await Promise.all(Object.entries(v).map(async ([k, x]) => [k, await toProjectView(x)])));
  return v;
}

async function toSection(s: SectionInput, entry: PageEntry): Promise<SectionView> {
  if (isProjectSection(s)) return (await toProjectView(s)) as SectionView;
  switch (s.type) {
    case 'items':
      return { ...s, items: await getItems() };
    case 'faq':
      return s;
    case 'cta': {
      return { type: 'cta', eyebrow: s.eyebrow, heading: s.heading, body: s.body, theme: s.theme, actions: toActions(s.actions) };
    }
    case 'logos':
      return s;
    case 'prose':
      return { ...s, html: proseHtml(entry) };
    case 'split':
      return {
        ...s,
        actions: toActions(s.actions),
        image: await toPicture(s.image, SPLIT_WIDTHS),
      };
    case 'features':
      return s;
    case 'cards':
      return {
        ...s,
        cards: await Promise.all(
          s.cards.map(async (c) => ({
            title: c.title,
            body: c.body,
            image: c.image && (await toPicture(c.image, CARD_WIDTHS)),
            link: c.link && routed(c.link) ? toLink(c.link) : undefined,
          })),
        ),
      };
    case 'stats':
      return s;
    case 'quote':
      return s;
    default: {
      const unhandled: never = s;
      throw new Error(`site.ts: no view for section ${JSON.stringify(unhandled)}`);
    }
  }
}

/** The share picture's size, as og:image:width/height declare it. */
const OG = { width: 1200, height: 630 } as const;

async function toView(entry: PageEntry): Promise<PageView> {
  const page = entry.data;
  /* A BODY SHOWS ONLY WHERE A `prose` SECTION IS, so a body with nowhere to go
     is an error, not text that silently never appears. (More than one `prose`
     section is the schema's to refuse.) */
  const hasBody = Boolean(entry.body?.trim());
  const hasProse = page.sections.some((s) => s.type === 'prose');
  if (hasBody !== hasProse) {
    throw new Error(
      hasBody
        ? `pages: "${page.route ?? page.slug}" has text below its front matter and no "prose" section to show it. Add \`- type: prose\` to sections where the text belongs.`
        : `pages: "${page.route ?? page.slug}" has a "prose" section and no text below its front matter for it to show.`,
    );
  }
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
    sections: await Promise.all(page.sections.map((s) => toSection(s, entry))),
  };
}

/** A built-in page's words and sections. */
export async function getPage(route: Route): Promise<PageView> {
  const entry = (await pageEntries()).find((e) => e.data.route === route);
  if (!entry) throw new Error(`pages: no entry for "${route}"`);
  return toView(entry);
}

/** Every page added as content (a `slug` entry), for src/pages/[slug].astro. */
export async function getNewPages(): Promise<PageView[]> {
  const all = (await pageEntries()).filter((e) => e.data.slug);
  return Promise.all(all.map(toView));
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
