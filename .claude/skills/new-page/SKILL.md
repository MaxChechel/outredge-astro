---
name: new-page
description: Create a new page from the existing section types (a guide, a landing page, an FAQ page), and optionally add it to the menus. Use when the site's owners ask for a page that does not exist yet.
---

# New page

A new page is one file, `src/content/pages/<slug>.md`, with a `slug`. It is
drawn by `src/pages/[slug].astro` and appears at `/<slug>`, in the sitemap and
in llms.txt, with no code change. Its fields are the `pages` schema in
`src/content.config.ts`; any entry in `src/content/pages/` with a `slug` is a
working example to copy the shape of.

## Steps

1. **Check the request fits the sections that exist.** A new page may use
   every section type: the base ones in `src/schema/sections.ts` and the
   site's own in `src/schema/project-sections.ts`. If the request needs a new
   kind of section, that is Section mode (`AGENTS.md`, the new-section skill).
   If it needs a form, a script or a different layout, **say plainly that it
   needs a developer** and describe what would have to be built. Never
   approximate either with the wrong section.
2. **Pick the `slug`**: lower case, words joined by hyphens, and not one of
   `RESERVED_SLUGS` (`src/content.config.ts`) — the build refuses those and
   names them. Name the file after it.
3. **Fill the page's own fields**: `title` (the browser tab; follow the pattern
   the other pages' titles use), `description` (50 to 160 characters),
   `label` (its short name in llms.txt) and `heading` (its H1); `eyebrow`,
   `lede`, up to two `actions` and an `ogImage` are optional. Then compose
   `sections`, in order.
   - **Buttons go one of two places.** `actions` sit under the H1, at the top.
     A button at the END of the page is a `cta` section, which needs its own
     `heading`: if the request gave none, that is a question for the owners
     (AGENTS.md, content rules).
   - **An action is a button unless it says `style: link`**, which draws it
     as a text link beside the buttons. Use that for the lighter second
     option ("Or write to us"). The first button written is the main one.
   - **`theme: dark` draws one section's whole band dark.** Any section but
     the `cta` can set it (the `cta` has its own `theme`, for its panel). Use
     it to set one section apart, and only when the request asks for it.
   - **Long-form text is the page's body**: Markdown written below the front
     matter, shown where a `prose` section stands. A page has one body, so at
     most one `prose` section. Plain Markdown only — no pictures, no HTML.
   - **A picture in a `split` or a card** goes in `src/assets/pages/`, with
     alt text that says what is in it (the swap-image skill).
   - **`stats` and `quote` are claims.** Every figure and every quotation, and
     who said it, comes from the site's owners. Never write one to fill a
     section.
   - `src/content/pages/sections.md` draws every section type once: copy the
     shape of the one you need from there.
4. **Do not invent content** to fill the page. Ask for it.
5. **Ask whether the page belongs in the menus.** A new page is not added to
   them automatically. If it does, add a link to `nav` or `footer` in
   `src/content/site/site.md`. Every link is checked against the build.
6. **To keep a page out of search engines** (a draft, a campaign page), set
   `noindex: true`: it then leaves the sitemap and llms.txt as well.

## Finish

Follow **How to make a change** in `AGENTS.md` (Editing mode), steps 1–5.
