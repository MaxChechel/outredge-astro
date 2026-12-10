---
name: new-section
description: Add one new kind of section to the site — a block no existing section type can draw (steps, a timeline, a pricing table) — built only from the existing atoms, blocks and design tokens. Section mode only; use when a page needs a section the site does not have.
---

# New section

A section type is three things: a **schema** (what a page writes), a
**component** (how it is drawn) and a **band on `/sections`** (where it is
checked). You add all three, plus one line in the project switch, and nothing
else. The rules are in `AGENTS.md`, Section mode; this is the recipe.

## Before you start

1. **Make sure no existing type can do it.** Open `src/content/pages/sections.md`
   (the page `/sections`): it draws every section type once. If one of them
   does the job, even with different words, use it. That is Editing mode, not
   this skill.
2. **Make sure the kit can build it.** List what the section needs to show and
   find each piece in the kit:
   - `src/components/blocks/` — a section's parts: `SectionHeader` (eyebrow,
     heading, lede), `Actions` (buttons and links), `FeatureGrid`, `CardGrid`,
     `Split`, `Stats`, `Quote`, `Faq`, `LogoStrip` and the others;
   - `src/components/atoms/` — `Button`, `TextLink`, `ClientLogo`, `Logo`,
     `VisuallyHidden`;
   - `astro:assets` — `Picture`, for a picture;
   - the classes the blocks already use, for everything between them.

   If the section needs anything the kit does not have — a new component that
   is not a section, a new colour, size or spacing, an animation, a script, a
   form, a carousel, a different width — **stop**. Say what is missing and
   that it needs a developer. Do not approximate it.
3. **Name the type**: one lower-case word or words joined by hyphens, as pages
   will write it (`steps`, `price-table`). The component is the same name in
   PascalCase (`Steps.astro`, `PriceTable.astro`).

## Steps

1. **The schema**, in `src/schema/project-sections.ts`. Read the comment at the
   top of that file, then add one `z.object({...}).strict()` to the list
   `projectSections` returns:
   - `type: z.literal('<name>')`;
   - `...band` (the band's `theme`) and, if it opens with a heading,
     `...header` (eyebrow, heading, lede);
   - every other field from `src/schema/fields.ts`: `short(CAPS.<role>)` for
     anything set in a fixed layout (a title, a label, a step's name),
     `long()` for running text, `picture(image)` for a picture,
     `z.array(action)` for buttons, `link` for one link. A list that the
     layout draws in a fixed number of columns gets a `.max()` that fits it;
   - a comment above the type (what it is for, when to use it) and above every
     field (what it is, where it shows). Editing mode reads these and nothing
     else.

   Import what you use from `./fields.ts`. Rename `_image` to `image` if you
   use a picture.
2. **The component**, `src/components/sections/<Name>.astro`. It takes
   `section: Extract<ProjectSectionView, { type: '<name>' }>` and draws the
   band's content. SectionStack already wraps it in a `Section` (with its
   `theme`, its spacing and its reveal), so it **never imports Section**.
   - Import only atoms, blocks, `astro:assets`, and `import type` from
     `src/lib/` or `src/schema/`.
   - Use classes the blocks already use: copy them from the nearest block.
     A class with a value in square brackets (`text-[13px]`) fails.
   - No `style`, no `<style>`, no `<script>`, no `set:html`.
   - Headings: the section's heading is an `h2` (SectionHeader's default);
     anything under it is `h3`.
   - A choice that varies per instance is a small enum in the schema mapped
     to literal classes in the component (`{ start: 'text-start', center:
     'text-center' }[section.align]`), never a value.
3. **The switch**, `src/components/sections/ProjectSection.astro`. Import the
   component and add one `case '<name>':` that returns it. With the first
   project type, replace `{unhandled(section)}` with the switch its comment
   shows.
4. **The band**, in `src/content/pages/sections.md`: one entry of the new type
   before the closing `cta`, with realistic copy. Write every short field
   (`short(CAPS.…)`) within a few characters of its cap at least once, and use
   the most items a list allows, so the band shows the layout at its limit.
   This is the fixture every check sweeps at every width.
5. **The page that asked for it**, if there is one: add the section to that
   page's `sections` (Editing mode's rules). A new page (`slug`) may use it at
   once. A built-in page (`route`: home, posts, contact, 404) cannot: say that
   adding it there needs a developer.
6. **Run it.** `npx astro check` fails a missing switch branch or a wrong
   prop; `npx astro build` fails a field the band gets wrong; `npm run verify`
   runs the section contracts (imports, markup, caps), and sweeps the band at
   every width for overflow, headings, contrast and the keyboard. Look at
   `/sections` yourself at a phone width and a desktop width
   (`npm run shots -- /sections`), with the band dark as well as light if it
   can be either.

## Finish

Follow **How to make a change** in `AGENTS.md`, with Section mode's
differences: the PR opens as a **draft**, it is titled `New section: <name>`,
and it says the design owner's review of the preview is what it waits for.
