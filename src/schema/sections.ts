import { z } from 'zod';

/** Astro's `image()` from the collection's schema context: a picture in src/assets/. */
type ImageFn = () => z.ZodType<ImageMetadata>;

/**
 * THE SECTION VOCABULARY — what a page entry in src/content/pages/ may be built
 * from (§5, "Agent editing" in ARCHITECTURE.md).
 *
 * A page is a hero (the page entry's own fields) and then an ordered list of
 * typed sections. The order is data, not template: one list of discriminated-
 * union members says what is on the page and in what order, and the renderer
 * (src/components/SectionStack.astro) is a `switch`.
 *
 * BASE + PROJECT. The base set is generic and every project gets it: the
 * blocks a marketing page is usually built from, each drawn on the example page
 * src/content/pages/sections.md so the harness sweeps it. A project ADDS its own
 * types to `projectSections`; it never edits a base type to get one.
 *
 * THERE IS NO `hero` TYPE. A page's hero is the page entry's own fields
 * (eyebrow, heading, lede, actions), drawn by PageHero.astro above the
 * sections. A second way to say the same thing would be two places to look.
 *
 * Whoever edits content composes pages from these and never adds to them. A
 * page that needs a type that is not here is a developer change.
 *
 * `discriminatedUnion` because zod then names the valid types when `type` is
 * wrong, and checks only the matching branch when it is right. Every branch is
 * `.strict()`: a key from another type is an error, not silent extra data.
 */

/**
 * A link: its words and where it goes. A path on this site starts with "/";
 * every one is checked against the build (contract `internal links resolve`).
 */
const linkFields = {
  label: z.string(),
  href: z.string().regex(/^(\/|https?:\/\/|mailto:)/, 'href: start with "/" for a page on this site, or a full https:// URL.'),
};
export const link = z.object(linkFields).strict();

/**
 * One of a section's actions: a link drawn as a button (the default) or as a
 * text link. The first BUTTON written is the primary one; later buttons are
 * quieter. `style: link` suits the second, lighter option ("Read the guide").
 */
export const action = z
  .object({
    ...linkFields,
    /** `button` (the default) or `link`, a text link beside the buttons. */
    style: z.enum(['button', 'link']).default('button'),
  })
  .strict();

/**
 * How a section's band is coloured. Leave it out and the band follows the page
 * (light). `dark` draws the whole band dark, text and buttons included; use it
 * to set one section apart, not on every other one. The CTA has its own
 * `theme`, which colours the panel inside the band instead.
 */
const band = {
  theme: z.enum(['light', 'dark']).optional(),
};

/** The heading a section opens with. */
const header = {
  /** The small line above the heading. */
  eyebrow: z.string().optional(),
  heading: z.string(),
  /** The paragraph beside or under the heading. */
  lede: z.string().optional(),
};

/**
 * A picture and the sentence that replaces it for anyone who cannot see it. The
 * file lives in src/assets/pages/ (or another folder under src/assets/); the
 * path is relative to the page entry: `../../assets/pages/<file>`. `alt` is
 * required: describe what is IN the picture, specifically, in a sentence.
 */
export const picture = (image: ImageFn) =>
  z.object({ src: image(), alt: z.string().min(1, 'describe what is in the picture, in a sentence.') }).strict();

/** Every item in the items collection, as cards, in their `order`. */
const itemsSection = z
  .object({
    type: z.literal('items'),
    ...band,
    ...header,
  })
  .strict();

/** Questions and answers. Each answer is a list of paragraphs. */
const faqSection = z
  .object({
    type: z.literal('faq'),
    ...band,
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
    /** `dark` draws the band as a dark island; `light` keeps the page's ground. */
    theme: z.enum(['light', 'dark']).default('dark'),
    /** The first button is the primary one. Links to routes this build lacks are dropped. */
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
    ...band,
    /** The small caption shown above the row, saying what it is: "Clients we have worked with". */
    label: z.string(),
    logos: z.array(z.object({ name: z.string(), slug: z.string() }).strict()).min(1),
  })
  .strict();


/**
 * The page's own Markdown body — the text BELOW the entry's front matter —
 * drawn here, at this point in the page, at the reading measure. Write it as
 * ordinary Markdown: paragraphs, `##` and `###` subheadings, lists, links,
 * **bold**, *italic*, quotes, `code`.
 *
 * Only that much. A picture belongs in a `split` or `cards` section, and HTML
 * written into the body fails the build, naming the tag. A page has at most one
 * `prose` section, and a body only shows where one is: a page with a body and
 * no `prose` section fails, rather than losing the text silently.
 */
const proseSection = z
  .object({
    type: z.literal('prose'),
    ...band,
    ...header,
    heading: z.string().optional(),
  })
  .strict();

/**
 * Words on one side, a picture on the other; stacked on a phone. `imageSide`
 * puts the picture on the left (`start`) or the right (`end`) on wide screens —
 * alternate it when two splits follow each other.
 */
const splitSection = (image: ImageFn) =>
  z
    .object({
      type: z.literal('split'),
      ...band,
      ...header,
      /** The paragraphs beside the picture, one string each. */
      body: z.array(z.string()).min(1),
      /** Up to two actions under the text. The first button is the primary one. */
      actions: z.array(action).max(2).default([]),
      image: picture(image),
      imageSide: z.enum(['start', 'end']).default('end'),
    })
    .strict();

/**
 * A grid of short points — a title and a sentence or two each. Two to six read
 * best; the grid wraps to as many rows as it needs.
 */
const featuresSection = z
  .object({
    type: z.literal('features'),
    ...band,
    ...header,
    features: z.array(z.object({ title: z.string(), body: z.string() }).strict()).min(1),
  })
  .strict();

/**
 * Cards, each with an optional picture, a title, a sentence or two and an
 * optional link. Not the items collection: these are written here, on the page.
 */
const cardsSection = (image: ImageFn) =>
  z
    .object({
      type: z.literal('cards'),
      ...band,
      ...header,
      cards: z
        .array(
          z
            .object({
              title: z.string(),
              body: z.string(),
              image: picture(image).optional(),
              /** A link at the foot of the card: its words and where it goes. */
              link: link.optional(),
            })
            .strict(),
        )
        .min(1),
    })
    .strict();

/**
 * Figures in a row: a short value set large, and what it counts. Two to four.
 * Every figure is a claim a reader can hold the site to: it comes from the
 * people who own the site, never from whoever is editing.
 */
const statsSection = (caps: typeof LENGTH_CAPS) =>
  z
    .object({
      type: z.literal('stats'),
      ...band,
      ...header,
      heading: z.string().optional(),
      stats: z
        .array(
          z
            .object({
              /** The figure itself, as it should read: "7", "4.5:1", "<1s". */
              value: z
                .string()
                .max(caps.statValue, `the layout is drawn for at most ${caps.statValue} characters (LENGTH_CAPS in src/schema/sections.ts).`),
              /** What the figure counts, in a few words. */
              label: z.string(),
            })
            .strict(),
        )
        .min(2)
        .max(4),
    })
    .strict();

/**
 * One quotation, set large, and who said it. A quote is attributed to the
 * person or source who actually said or wrote it, in words they approved —
 * never paraphrased into quotation marks, never invented.
 */
const quoteSection = (caps: typeof LENGTH_CAPS) =>
  z
    .object({
      type: z.literal('quote'),
      ...band,
      quote: z
        .string()
        .max(caps.quote, `the layout is drawn for at most ${caps.quote} characters (LENGTH_CAPS in src/schema/sections.ts).`),
      /** Who said it, as they want to be named. */
      attribution: z.string(),
      /** Their role or the work it comes from, after the name. */
      source: z.string().optional(),
    })
    .strict();

/** The base set: every project gets these. */
export const baseSections = (image: ImageFn) =>
  [
    itemsSection,
    faqSection,
    ctaSection,
    logosSection,
    proseSection,
    splitSection(image),
    featuresSection,
    cardsSection(image),
    statsSection(LENGTH_CAPS),
    quoteSection(LENGTH_CAPS),
  ] as const;

/**
 * PROJECT: this project's own section types, on top of the base set. Empty in
 * the template. Add a type here, draw it in SectionStack.astro (the `switch`
 * will not compile until you do), and list it where pages may use it
 * (content.config.ts). Never edit a base type to get a project one.
 */
export const projectSections = (_image: ImageFn) => [] as const;

/** One section of a page, given the collection's `image()`. */
export const section = (image: ImageFn) =>
  z.discriminatedUnion('type', [...baseSections(image), ...projectSections(image)]);

/** A section as zod infers it — the type SectionStack switches on. */
export type SectionInput = z.infer<ReturnType<typeof section>>;

/** Every section type's name, for the lists of what each page may use. */
export type SectionType = SectionInput['type'];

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
  /** A `stats` figure, set at h2 size four across ("50–160", 6). */
  statValue: 7,
  /** A `quote`, set at h3 size inside the narrow container (91). */
  quote: 100,
} as const;
