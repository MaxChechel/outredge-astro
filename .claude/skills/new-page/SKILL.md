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

1. **Check the request fits the sections that exist.** A new page may use the
   types in `NEW_PAGE_SECTIONS` (`src/content.config.ts`), each defined in
   `src/schema/sections.ts`. If the request needs anything else — a new kind of
   block, a form, a different layout — **say plainly that it needs a
   developer** and describe what would have to be built. Do not approximate it
   with the wrong section.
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
4. **Do not invent content** to fill the page. Ask for it.
5. **Ask whether the page belongs in the menus.** A new page is not added to
   them automatically. If it does, add a link to `nav` or `footer` in
   `src/content/site/site.md`. Every link is checked against the build.
6. **To keep a page out of search engines** (a draft, a campaign page), set
   `noindex: true`: it then leaves the sitemap and llms.txt as well.

## Finish

Follow **How to make a change** in `AGENTS.md` (Editing mode), steps 1–5.
