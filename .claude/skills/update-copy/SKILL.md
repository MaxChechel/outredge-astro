---
name: update-copy
description: Change any text on the site — a heading, a paragraph, a button label, a menu link's words, a search description. Use for any request to reword, correct or replace copy.
---

# Update copy

Every word on the site lives in `src/content/`. Nothing you need is in a
component or a page template; if you think it is, it is a developer change.

## Steps

1. **Find the entry that owns the words.** Search for a distinctive phrase:
   `grep -rn "phrase" src/content/`. A request names a page as a visitor sees
   it — match its `label` or `heading`, not its file name. A page's words are in `pages/` (the hero
   is the entry's own fields, then its `sections`; long-form text is the
   Markdown below the front matter, drawn by its `prose` section), the cards are in `items/`,
   and words every page shares — the skip link, the menu labels, the menus
   themselves — are in `site/site.md`.
2. **Read the comment above that field** in `src/content.config.ts` (section
   fields: `src/schema/sections.ts`, or `src/schema/project-sections.ts` for
   the site's own types). It says where the field appears and any limit on it.
3. **Edit only that field.** Keep the tone, and keep the length close to the
   original unless asked otherwise.
4. **Every text field has a length limit.** Short ones drawn to a fixed
   shape (headings, titles, labels) are tight: `CAPS` in
   `src/schema/fields.ts`, and `LENGTH_CAPS` in `src/schema/sections.ts`. Stay
   near the current length; the limit is a ceiling, not a target.
5. **A `description` is a search-result snippet**: 50 to 160 characters,
   written for that page. If you change what a page says, re-read its
   description.
6. **When you change a fact** — a figure, a date, a name, a price, a claim —
   search all of `src/content/` for every other place that states it, and
   change those too or list them in the PR for the site's owners to decide.
   Never introduce a fact you were not given.
7. **If the change touches a `slug`**, stop and use the rename-or-remove skill:
   a slug is a URL. An `.mdx` file is developer-owned; do not edit one.

## Finish

Follow **How to make a change** in `AGENTS.md` (Editing mode), steps 1–5.
