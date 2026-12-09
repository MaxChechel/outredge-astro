import { z } from 'zod';

/**
 * THE SECTION VOCABULARY — what a page entry in src/content/pages/ may be built
 * from (§5, "Agent editing" in ARCHITECTURE.md).
 *
 * A page is a hero (the page entry's own fields) and then an ordered list of
 * typed sections. The order is data, not template: one list of discriminated-
 * union members says what is on the page and in what order, and the renderer
 * (src/components/SectionStack.astro) is a `switch`.
 *
 * BASE + PROJECT. The base set is generic and every project gets it; each one
 * is a block this system already has (SectionHeader, ItemCard, Faq, CtaBanner,
 * LogoStrip) — nothing here was invented ahead of a page that draws it. A
 * project ADDS its own types to `projectSections`; it never edits a base type
 * to get one.
 *
 * Whoever edits content composes pages from these and never adds to them. A
 * page that needs a type that is not here is a developer change.
 *
 * `discriminatedUnion` because zod then names the valid types when `type` is
 * wrong, and checks only the matching branch when it is right. Every branch is
 * `.strict()`: a key from another type is an error, not silent extra data.
 */

/**
 * A link a section shows as a button: a label and where it goes. A path on this
 * site starts with "/"; every one is checked against the build (contract
 * `internal links resolve`).
 */
export const action = z
  .object({
    label: z.string(),
    href: z.string().regex(/^(\/|https?:\/\/|mailto:)/, 'href: start with "/" for a page on this site, or a full https:// URL.'),
  })
  .strict();

/** The heading a section opens with. */
const header = {
  /** The small line above the heading. */
  eyebrow: z.string().optional(),
  heading: z.string(),
  /** The paragraph beside or under the heading. */
  lede: z.string().optional(),
};

/** Every item in the items collection, as cards, in their `order`. */
const itemsSection = z
  .object({
    type: z.literal('items'),
    ...header,
  })
  .strict();

/** Questions and answers. Each answer is a list of paragraphs. */
const faqSection = z
  .object({
    type: z.literal('faq'),
    ...header,
    items: z
      .array(z.object({ question: z.string(), answer: z.array(z.string()).min(1) }).strict())
      .min(1),
  })
  .strict();

/**
 * The call-to-action band that closes a page: a heading, a line and up to two
 * buttons. (Buttons at the TOP of a page are the page's own `actions`.)
 */
const ctaSection = z
  .object({
    type: z.literal('cta'),
    /** The small line above the heading. */
    eyebrow: z.string().optional(),
    /** Required: the band's heading, drawn at h2 size. A few words. */
    heading: z.string(),
    /** One line under the heading. */
    body: z.string().optional(),
    /** The first is the primary button. Links to routes this build lacks are dropped. */
    /** `dark` draws the band as a dark island; `light` keeps the page's ground. */
    theme: z.enum(['light', 'dark']).default('dark'),
    actions: z.array(action).min(1).max(2),
  })
  .strict();

/**
 * A row of client logos. `slug` is a file name, without extension, in
 * src/assets/clients/ — adding a logo is adding that file, which is a picture
 * change.
 */
const logosSection = z
  .object({
    type: z.literal('logos'),
    /** The small caption shown above the row, saying what it is: "Clients we have worked with". */
    label: z.string(),
    logos: z.array(z.object({ name: z.string(), slug: z.string() }).strict()).min(1),
  })
  .strict();

/** The base set: every project gets these. */
export const baseSections = [itemsSection, faqSection, ctaSection, logosSection] as const;

/**
 * PROJECT: this project's own section types, on top of the base set. Empty in
 * the template. Add a type here, draw it in SectionStack.astro (the `switch`
 * will not compile until you do), and list it where pages may use it
 * (content.config.ts). Never edit a base type to get a project one.
 */
export const projectSections = [] as const;

export const section = z.discriminatedUnion('type', [...baseSections, ...projectSections]);

/** A section as zod infers it — the type SectionStack switches on. */
export type SectionInput = z.infer<typeof section>;

/**
 * LENGTH CAPS on the few fields a layout is drawn to.
 *
 * A heading set in a fixed measure wraps into a shape nobody drew when it is
 * much longer than the design's. A line-count check would be brittle across
 * seven widths, so the guard is a cap: the starter's own copy plus about 10%,
 * so an edit cannot be an order of magnitude off. The preview is still the
 * visual review. PROJECT: re-measure against the real design and its copy.
 */
export const LENGTH_CAPS = {
  /** Home H1 ("A page is a stack of Sections.", 31). */
  homeHeading: 40,
  /** Home hero lede, set beside the heading (211). */
  homeLede: 240,
} as const;
