import { defineCollection, type SchemaContext } from 'astro:content';
import { file, glob } from 'astro/loaders';
/* Imported from zod directly: astro:content's `z` re-export is deprecated as of
   Astro 7, and a deprecated import is a migration someone else has to do later. */
import { z } from 'zod';
import { action, LENGTH_CAPS, picture, section, type SectionType } from './schema/sections';
import { ALT, CAPS, long, short } from './schema/fields.ts';
import { PROJECT_SECTION_TYPES } from './schema/project-sections.ts';

/**
 * Content collections (§5).
 *
 * THE CONTENT LAYER IS CMS-SHAPED FROM DAY ONE. All repeating content lives in a
 * collection from the first commit — not in a typed module that "will become a
 * collection later", because that migration never happens for free.
 *
 * The schema below is written as the FUTURE CMS SCHEMA: the same field names,
 * the same types, the same optionality it will have in Sanity (§11). Swapping
 * `glob()` for a CMS loader is then a one-line change here, and nothing
 * downstream moves — because nothing downstream ever saw a `CollectionEntry`.
 * Components consume view models from `src/lib/items.ts`, which is the only file
 * that knows where the data came from.
 *
 * `.strict()` everywhere: an unknown frontmatter key is a typo or a
 * half-finished rename, and either way it should fail the build rather than be
 * silently ignored.
 *
 * `image()` is the one field whose TYPE is loader-specific — a glob loader gives
 * an ImageMetadata, a CMS loader gives a URL and dimensions. That is precisely
 * what the adapter normalizes away, and precisely why components never touch
 * these types directly.
 *
 * THE GENERATED ENTRY TYPES CHECK NOTHING. `CollectionEntry<'items'>['data']`
 * is `any` here: assigning it, or `data.title`, to a `number` type-checks clean
 * (probed against `astro check`, with a control error beside it). Astro infers
 * the type through its own zod re-export, and this schema is built with `zod`.
 * So an adapter annotated with `CollectionEntry` is annotated with nothing. Each
 * schema is a NAMED factory with its inferred type exported beside it, and the
 * adapter reads `data` through that type — the only annotation that checks.
 */
const itemSchema = ({ image }: SchemaContext) =>
  z
    .object({
      title: short(CAPS.title),
      /**
       * A FIELD, NOT THE ENTRY ID. Every filename here happens to equal its
       * slug, so a lookup by `entry.id` would work today and break silently the
       * day a CMS loader makes the id a document id. Read `entry.data.slug`;
       * never `entry.id`. A CMS query projects it (`"slug": slug.current`).
       */
      slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'lowercase words joined by hyphens'),
      summary: long(),
      cover: image(),
      /** Non-null alt, always (§7). Required by the schema, not by review. */
      coverAlt: z.string().min(1).max(ALT, `alt text is one sentence: at most ${ALT} characters.`),
      /** Explicit ordering; editors do not get to rely on filename sort. */
      order: z.number().int().nonnegative(),
      tags: z.array(short(CAPS.tag)).default([]),
      publishedAt: z.coerce.date().optional(),
      /** Drafts are filtered in the adapter, in one place. */
      draft: z.boolean().default(false),
    })
    .strict();

/** What an `items` entry's `data` really is — see above. */
export type ItemData = z.infer<ReturnType<typeof itemSchema>>;

/**
 * THE ENTRY ID IS THE FILE PATH, never the `slug` field. glob()'s default id is
 * the frontmatter `slug` when there is one, and two entries with one id do not
 * fail: one REPLACES the other, and the build exits 0 with a page or a card
 * fewer. When the two files differ the loader logs a `[WARN]` (verify's `build
 * warnings` fails on it); when one is a copy of the other — the commonest way to
 * start a new page — it says nothing at all (measured: its digest check returns
 * before the warning). Either way every duplicate-slug check downstream
 * (items.ts, site.ts) sees ONE entry and passes; the items check could never
 * fire before this. Keyed by path, both files survive the loader and the adapter
 * fails the build naming both.
 */
const idFromPath = ({ entry }: { entry: string }): string => entry.replace(/\.mdx?$/, '');

const items = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/items', generateId: idFromPath }),
  schema: itemSchema,
});

/* ==========================================================================
   THE EDITABLE LAYER — pages, the site entry, redirects (ARCHITECTURE.md,
   "Agent editing"). Every word a visitor reads on a page lives in one of these
   files, and the comment above each field says what it is and where it shows.
   ========================================================================== */

/** The built-in pages, each drawn by its own file in src/pages/. */
const ROUTES = ['home', 'contact', '404', 'posts'] as const;

/**
 * URLs a new page may not take, because the system already answers them: the
 * built-in pages, the styleguide (dev and styleguide builds), and every file
 * the build writes at its root. A slug here would fail to build or quietly lose
 * to the system's own route.
 */
export const RESERVED_SLUGS = [
  'index',
  'home',
  'contact',
  '404',
  'styleguide',
  'posts',
  'api',
  'robots.txt',
  'sitemap.xml',
  'llms.txt',
  'favicon.ico',
  'favicon.svg',
  'apple-touch-icon.png',
  '_astro',
  '_headers',
  '_redirects',
] as const;

/**
 * Which section types each built-in page draws, and what a new page may use.
 * A new page may use every type, base and project: a type Section mode adds
 * (src/schema/project-sections.ts) is usable on a new page the moment it
 * exists. A built-in page's list is part of its design and stays a
 * developer's.
 */
const SECTIONS_BY_ROUTE: Record<(typeof ROUTES)[number], readonly SectionType[]> = {
  home: ['items', 'cta'],
  contact: [],
  '404': [],
  posts: ['cta'],
};
const NEW_PAGE_SECTIONS: readonly SectionType[] = [
  'items',
  'faq',
  'cta',
  'logos',
  'prose',
  'split',
  'features',
  'cards',
  'stats',
  'quote',
  ...(PROJECT_SECTION_TYPES as readonly SectionType[]),
];

/** A search-result snippet is useful from 50 characters and cut off past 160. */
const DESCRIPTION = { min: 50, max: 160 } as const;

const pageSchema = ({ image }: SchemaContext) =>
  z
    .object({
      /** One of the built-in pages. Do not change it, and do not use it on a new page. */
      route: z.enum(ROUTES).optional(),
      /**
       * A NEW page's URL: /<slug>. Lower case, words joined by hyphens, and not
       * one of RESERVED_SLUGS. Changing it on a live page changes its URL: add a
       * redirect from the old one (src/content/redirects.yaml) in the same change.
       */
      slug: z
        .string()
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug: lower case letters, digits and single hyphens, e.g. "pricing-guide".')
        .optional(),
      /** The browser tab and the headline of a search result. */
      title: z.string(),
      /** The snippet under the headline in a search result: 50 to 160 characters, written for the page. */
      description: z.string(),
      /** The page's short name: its entry in llms.txt. "Home", "Contact". */
      label: short(CAPS.pageLabel),
      /** The small line above the page's heading. */
      eyebrow: short(CAPS.eyebrow).optional(),
      /** The page's H1. */
      heading: short(CAPS.pageHeading),
      /** The paragraph beside or under the H1. */
      lede: long().optional(),
      /** Actions under the heading, in order: the first button is the primary one. At most two. */
      actions: z.array(action).max(2).default([]),
      /**
       * The picture shown when the page is shared. Cropped to 1200 × 630, so it
       * must be at least that big (checked in src/lib/site.ts, where the
       * picture's size is known). Leave out for none.
       */
      ogImage: image().optional(),
      /** true keeps the page out of search results, the sitemap and llms.txt. */
      noindex: z.boolean().default(false),
      /** The bands under the heading, in order. Types: src/schema/sections.ts. */
      sections: z.array(section(image)).default([]),
    })
    .strict()
    .superRefine((page, ctx) => {
      const where = page.route ?? page.slug ?? '(no route or slug)';
      if (Boolean(page.route) === Boolean(page.slug)) {
        ctx.addIssue({
          code: 'custom',
          path: ['route'],
          message: `page "${where}": give exactly one of \`route\` (a built-in page) or \`slug\` (a new page).`,
        });
      }
      if (page.slug && (RESERVED_SLUGS as readonly string[]).includes(page.slug)) {
        ctx.addIssue({
          code: 'custom',
          path: ['slug'],
          message: `slug "${page.slug}" is reserved: the site already has a page or file at /${page.slug}. Choose another.`,
        });
      }
      /* One body, so one place to draw it. Whether a body exists is known only
         to the entry, not its data: src/lib/site.ts checks the other half. */
      const prose = page.sections.flatMap((s, index) => (s.type === 'prose' ? [index] : []));
      for (const index of prose.slice(1)) {
        ctx.addIssue({
          code: 'custom',
          path: ['sections', index, 'type'],
          message: `page "${where}" has more than one "prose" section. Its body is drawn once: keep one, and put the text in it.`,
        });
      }
      const allowed = page.route ? SECTIONS_BY_ROUTE[page.route] : NEW_PAGE_SECTIONS;
      page.sections.forEach((s, index) => {
        if (!allowed.includes(s.type)) {
          ctx.addIssue({
            code: 'custom',
            path: ['sections', index, 'type'],
            message:
              `page "${where}" cannot use a "${s.type}" section. It can use: ${allowed.join(', ') || 'none'}. ` +
              'A new kind of section is Section mode\'s work (AGENTS.md); a new section on a built-in page is a developer change.',
          });
        }
      });
      const { length } = page.description;
      if (length < DESCRIPTION.min || length > DESCRIPTION.max) {
        ctx.addIssue({
          code: 'custom',
          path: ['description'],
          message:
            `page "${where}": description is ${length} characters; write ${DESCRIPTION.min} to ${DESCRIPTION.max}. ` +
            (length < DESCRIPTION.min ? 'Shorter is not useful in a search result.' : 'Search results cut it off mid-sentence.'),
        });
      }
      const cap = (field: 'heading' | 'lede', max: number) => {
        const value = page[field];
        if (value && value.length > max) {
          ctx.addIssue({
            code: 'custom',
            path: [field],
            message: `page "${where}": ${field} is ${value.length} characters; the layout is drawn for at most ${max} (LENGTH_CAPS in src/schema/sections.ts).`,
          });
        }
      };
      if (page.route === 'home') {
        cap('heading', LENGTH_CAPS.homeHeading);
        cap('lede', LENGTH_CAPS.homeLede);
      }
    });

/** What a page entry's `data` really is (see the note above `itemSchema`). */
export type PageData = z.infer<ReturnType<typeof pageSchema>>;

/** Only .md: a Markdown file cannot import a component; MDX can (§4.5). */
const pages = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pages', generateId: idFromPath }),
  schema: pageSchema,
});

/**
 * POSTS: articles, one file each in src/content/posts/, listed newest first on
 * /posts and drawn at /posts/<slug> (src/lib/posts.ts, the only reader).
 *
 * Only .md, like pages: the body is plain Markdown, checked against the same
 * closed prose vocabulary as a page body (src/lib/site.ts, PROSE_TAGS).
 */
const postSchema = ({ image }: SchemaContext) =>
  z
    .object({
      /**
       * The post's URL: /posts/<slug>. Lower case, words joined by hyphens.
       * Changing it on a live post changes its URL: add a redirect from the
       * old one (src/content/redirects.yaml) in the same change.
       */
      slug: z
        .string()
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug: lower case letters, digits and single hyphens, e.g. "spring-update".'),
      /** The post's headline: its H1, its line in the list, and the browser tab. */
      title: short(CAPS.postTitle),
      /** The snippet under the headline in a search result, and under the title in the list: 50 to 160 characters. */
      description: z.string(),
      /** The day it was published, written YYYY-MM-DD. The list is ordered by it. */
      date: z.coerce.date(),
      /** The day it last changed in substance, YYYY-MM-DD. Leave out until it has. */
      updated: z.coerce.date().optional(),
      /** A picture at the top of the post. src/assets/posts/; alt text required. Leave out for none. */
      cover: picture(image).optional(),
    })
    .strict()
    .superRefine((post, ctx) => {
      const { length } = post.description;
      if (length < DESCRIPTION.min || length > DESCRIPTION.max) {
        ctx.addIssue({
          code: 'custom',
          path: ['description'],
          message:
            `post "${post.slug}": description is ${length} characters; write ${DESCRIPTION.min} to ${DESCRIPTION.max}. ` +
            (length < DESCRIPTION.min ? 'Shorter is not useful in a search result.' : 'Search results cut it off mid-sentence.'),
        });
      }
      if (post.updated && post.updated < post.date) {
        ctx.addIssue({
          code: 'custom',
          path: ['updated'],
          message: `post "${post.slug}": updated is before date. A post cannot change before it was published.`,
        });
      }
    });

/** What a post entry's `data` really is (see the note above `itemSchema`). */
export type PostData = z.infer<ReturnType<typeof postSchema>>;

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts', generateId: idFromPath }),
  schema: postSchema,
});

/** A link in a hand-made menu. A path on this site is checked against the build. */
const menuLink = z
  .object({
    label: short(CAPS.navLink),
    href: z.string().regex(/^(\/|https?:\/\/|mailto:)/, 'href: start with "/" for a page on this site, or a full https:// URL.'),
    /** A line under the label, where the menu has room for one (the desktop panel). */
    description: short(CAPS.navDescription).optional(),
  })
  .strict();

/**
 * SITE: the words every page shares, and the menus. One entry,
 * src/content/site/site.md.
 *
 * A menu entry is a link, or a group (a label and columns of links) that opens
 * as a panel. A link to the styleguide shows only in the builds that have it.
 */
const siteSchema = z
  .object({
    labels: z
      .object({
        /** The first thing a keyboard reaches on every page. */
        skipLink: short(CAPS.ui),
        /** The phone menu's button, for a screen reader. */
        menu: short(CAPS.ui),
        /** The button at the end of the header that goes to the contact page. */
        contact: short(CAPS.headerButton),
        /** Before a post's last-changed date: "Updated". */
        updated: short(CAPS.ui),
      })
      .strict(),
    /** The header's menu, in order. */
    nav: z.array(
      z.union([
        menuLink,
        z
          .object({
            label: short(CAPS.navLink),
            columns: z.array(z.object({ title: short(CAPS.navLink), links: z.array(menuLink).min(1) }).strict()).min(1),
          })
          .strict(),
      ]),
    ),
    /** The footer's links, in order. */
    footer: z.array(menuLink),
  })
  .strict();

export type SiteData = z.infer<typeof siteSchema>;

const site = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/site' }),
  schema: siteSchema,
});

/**
 * REDIRECTS: src/content/redirects.yaml. Each key is an OLD path; its value says
 * where it goes now. The build writes them to the host's `_redirects`
 * (src/pages/[redirects].ts). A change that removes a URL — a renamed slug, a
 * deleted page — adds one here in the same change, pointing at the nearest
 * useful page; CI's `urls` job fails the change otherwise.
 */
const redirectSchema = z
  .object({
    /** Where the old path goes: a path on this site. */
    to: z.string().regex(/^\//, 'to: a path on this site, starting with "/".'),
    /** 301 (moved for good) unless there is a reason for anything else. */
    status: z.union([z.literal(301), z.literal(302)]).default(301),
    /** Why it exists, for whoever reads this next. */
    reason: z.string(),
  })
  .strict();

export type RedirectData = z.infer<typeof redirectSchema>;

const redirects = defineCollection({
  loader: file('src/content/redirects.yaml'),
  schema: redirectSchema,
});

/**
 * BRAND: src/content/brand/brand.md, one entry. How the site sounds and what its
 * pictures show, written by the people who own the site. Nothing renders it:
 * whoever writes words for the site reads it first (AGENTS.md, Editing mode),
 * and the schema keeps it in a shape an agent can follow rule by rule.
 */
const brandSchema = z
  .object({
    /** How the site sounds, one rule per line: "Short sentences. One idea each." */
    voice: z.array(z.string().min(1)).min(1),
    /**
     * Words the site always uses, and the ones it never does. `use` is the
     * word to write; `not` lists what to write instead of it, never. `why` is
     * optional, for the reader who wonders.
     */
    terms: z
      .array(z.object({ use: z.string().min(1), not: z.array(z.string().min(1)).min(1), why: z.string().optional() }).strict())
      .default([]),
    /** What the site's pictures show, and how their alt text is written, one rule per line. */
    pictures: z.array(z.string().min(1)).min(1),
  })
  .strict();

export type BrandData = z.infer<typeof brandSchema>;

const brand = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/brand' }),
  schema: brandSchema,
});

export const collections = { items, pages, posts, site, redirects, brand };
