---
name: new-item
description: Add an item — a new card in the items list — or change an existing item's details. Use when the site's owners want something new listed.
---

# New item

An item is one file, `src/content/items/<slug>.md`. Its fields and what each is
for are in the `items` schema in `src/content.config.ts`; copy the shape of an
existing `.md` item. (`.mdx` items are developer-owned: do not copy or edit
one.)

## Steps

1. **Ask for what you were not given**: the title, a one-line summary, the
   cover picture and what is in it. Do not write claims, figures or prices
   yourself.
2. **Pick the `slug`**: lower case, words joined by hyphens, not used by
   another item (the build fails on a duplicate and names both files). Name the
   file after it.
3. **Pick the `order`**: its position in the list, as the existing items number
   theirs (1, 2, 3 …). If it goes between two items, renumber the ones after
   it.
4. **The cover** goes in `src/assets/items/` (see the swap-image skill), and
   `coverAlt` describes what is actually in that picture.
5. **`draft: true`** keeps an item off the site until it is ready; say so in
   the PR if you leave one in draft.
6. Items appear wherever a page has an `items` section — on the template, the
   home page. Say in the PR which pages change.

## Finish

Follow **How to make a change** in `AGENTS.md` (Editing mode), steps 1–5.
