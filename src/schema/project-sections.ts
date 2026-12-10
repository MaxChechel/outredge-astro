import { z } from 'zod';
import { action, band, CAPS, header, long, short, type ImageFn } from './fields.ts';

/**
 * PROJECT SECTION TYPES: this site's own sections, on top of the base set in
 * src/schema/sections.ts (ARCHITECTURE §13). Section mode (AGENTS.md) adds a
 * type here, and its component in src/components/sections/, and nothing else.
 * Never edit a base type to get a project one.
 *
 * Build each type from src/schema/fields.ts, exactly like the base types:
 *
 *   - `type: z.literal('<name>')`, the name pages write;
 *   - `...band` for the band's `theme`, and `...header` for its heading;
 *   - `short(CAPS.<role>)` for every field drawn in a fixed layout, `long()`
 *     for text that flows, `picture(image)` for a picture (alt text included),
 *     `link` or `z.array(action)` for where it leads. Every string has a cap;
 *     the contract `section fields are capped` fails one that does not;
 *   - `.strict()`, so a misspelt key fails rather than vanishing;
 *   - a comment on the type saying what it is for and when to use it, and one
 *     on every field. They are its documentation: Editing mode reads them.
 *
 * The adapter (src/lib/site.ts) maps a project type to its view by shape, with
 * no code of its own: a `picture` becomes a sized picture, a list of actions
 * becomes buttons and links, a `link` becomes a link (dropped if its page is
 * not built), and everything else passes through as written.
 */

/**
 * STEPS: a short sequence the reader goes through in order: how to start, what
 * happens after they write in. Each step is numbered on the page. For points
 * in no particular order, use `features` instead.
 *
 * The template's example of a project type, built by the new-section skill.
 * PROJECT: keep it if the site uses it; otherwise remove it, its component,
 * its branch in ProjectSection.astro and its band on /sections, together.
 */
const stepsSection = z
  .object({
    type: z.literal('steps'),
    ...band,
    ...header,
    /**
     * The steps, in the order they happen: two to six. Each is numbered from 1,
     * in a grid of up to three across.
     */
    steps: z
      .array(
        z
          .object({
            /** The step's name, in a few words ("Tell us what you need"). */
            title: short(CAPS.title),
            /** What happens in this step, in one or two sentences. */
            body: long(),
          })
          .strict(),
      )
      .min(2, 'a sequence has at least two steps.')
      .max(6, 'at most six steps; a longer process reads better as a page of its own.'),
    /** Up to two buttons or links under the steps: usually where to begin. */
    actions: z.array(action).max(2).optional(),
  })
  .strict();

/** Every project section type, given the collection's `image()`. */
export const projectSections = (_image: ImageFn) => [stepsSection] as const;

/** A project section as zod infers it. */
export type ProjectSectionInput = z.infer<ReturnType<typeof projectSections>[number]>;

/** The project types' names, for the adapter and the renderer to tell them from base types. */
export const PROJECT_SECTION_TYPES: readonly string[] = projectSections((() => z.any()) as unknown as ImageFn).map(
  (s: { shape: { type: { value: string } } }) => s.shape.type.value,
);
