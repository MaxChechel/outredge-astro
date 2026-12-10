import { z } from 'zod';

/**
 * THE FIELDS EVERY SECTION TYPE IS BUILT FROM, base and project alike
 * (ARCHITECTURE §13). Foundation: Section mode uses these and never edits them.
 *
 * EVERY STRING HAS A CAP, and the contract `section fields are capped`
 * (scripts/verify/contracts.mjs) fails a section type with one that has none.
 * There are two kinds, and choosing between them is the decision:
 *
 *   short(cap)  a field drawn in a fixed layout: a heading, a title, a label, an
 *               eyebrow, a caption, an attribution. The cap is what the layout
 *               holds at 320px without breaking it or turning a heading into a
 *               paragraph (measured: WORKLOG, Phase 6). Pick the role below;
 *               a new role is a new measurement.
 *   long()      text that flows (a paragraph, an answer, a lede). A cap there
 *               would cut good content rather than protect a layout, so its
 *               ceiling is generous: it stops runaway text, nothing else.
 *
 * A field that is not drawn as words (a path, a file name) takes `z.string()`
 * with its own `.max()` and a format, like `href` below.
 */

/** Astro's `image()` from the collection's schema context: a picture in src/assets/. */
export type ImageFn = () => z.ZodType<ImageMetadata>;

/**
 * What each role's layout holds, in characters. Measured, not guessed: every
 * field at its cap, on /sections, at 320–1440px, with overflow swept and the
 * shapes looked at (WORKLOG, Phase 6). PROJECT: re-measure against the real
 * design and type scale before handover.
 */
export const CAPS = {
  /** The small line above a heading. One line at 320px. */
  eyebrow: 40,
  /** A section heading, h2 size. At most three lines at 320px. */
  heading: 70,
  /** A card or feature title, h3 size. At most three lines in a 320px card. */
  title: 60,
  /** A button or link label. Buttons do not wrap, so it must fit one line at 320px. */
  label: 28,
  /** A caption above a row (the logos label). */
  caption: 80,
  /** One line under a CTA heading. */
  line: 160,
  /** A question, as the summary of an answer. */
  question: 120,
  /** A figure's label, under the figure. */
  statLabel: 40,
  /** Who said a quote. */
  attribution: 60,
  /** Their role, or the work it comes from. */
  source: 80,
  /** A name read by assistive technology, not drawn (a logo's name). */
  name: 60,

  /* Outside the section types: the page hero, posts, items and the menus. */
  /** A page's H1 (the home page has its own, tighter cap: LENGTH_CAPS). At most three lines at 320px. */
  pageHeading: 60,
  /** A page's short name, in llms.txt and as a post's way back to the list. */
  pageLabel: 30,
  /** A post's headline: its H1 and its line in the list. */
  postTitle: 90,
  /** A tag on an item's card. */
  tag: 24,
  /** A menu entry: a link or a group in the header, a column title or a link in a panel, a footer link. */
  navLink: 30,
  /** The line under a link in a menu panel. */
  navDescription: 60,
  /** The header's contact button. It sits beside the logo and the menu button at 320px. */
  headerButton: 16,
  /** Words read by assistive technology or set small (skip link, menu button name, "Updated"). */
  ui: 40,
} as const;

/** The ceiling on text that flows: about a long paragraph. */
export const LONG = 1500;

/** Alt text: one sentence, generously. */
export const ALT = 300;

/** A field drawn in a fixed layout, capped at what that layout holds. */
export const short = (cap: number) =>
  z.string().max(cap, `the layout is drawn for at most ${cap} characters (CAPS in src/schema/fields.ts). Shorten it.`);

/** Text that flows. The ceiling only stops runaway text. */
export const long = () =>
  z.string().max(LONG, `at most ${LONG} characters. Split it into paragraphs, or into more than one section.`);

/**
 * A link: its words and where it goes. A path on this site starts with "/";
 * every one is checked against the build (contract `internal links resolve`).
 */
export const linkFields = {
  label: short(CAPS.label),
  href: z
    .string()
    .max(2048)
    .regex(/^(\/|https?:\/\/|mailto:)/, 'href: start with "/" for a page on this site, or a full https:// URL.'),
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
export const band = {
  theme: z.enum(['light', 'dark']).optional(),
};

/** The heading a section opens with. */
export const header = {
  /** The small line above the heading. */
  eyebrow: short(CAPS.eyebrow).optional(),
  heading: short(CAPS.heading),
  /** The paragraph beside or under the heading. */
  lede: long().optional(),
};

/**
 * A picture and the sentence that replaces it for anyone who cannot see it. The
 * file lives in src/assets/pages/ (or another folder under src/assets/); the
 * path is relative to the entry. Alt text is
 * required: describe what is IN the picture, specifically, in a sentence.
 */
export const picture = (image: ImageFn) =>
  z
    .object({
      src: image(),
      alt: z
        .string()
        .min(1, 'describe what is in the picture, in a sentence.')
        .max(ALT, `alt text is one sentence: at most ${ALT} characters.`),
    })
    .strict();
