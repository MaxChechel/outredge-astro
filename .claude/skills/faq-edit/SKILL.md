---
name: faq-edit
description: Add, edit, reorder or remove questions in a page's FAQ, or add an FAQ to a page. Use for any request about questions and answers on the site.
---

# FAQ edit

An FAQ is a `faq` section in a page's `sections` list
(`src/content/pages/<page>.md`). Its fields are `faqSection` in
`src/schema/sections.ts`. To find every FAQ on the site:
`grep -rln "type: faq" src/content/pages/`. A page is named in a request by
what a visitor sees — match it by its `label` or `heading`, not its file
name.

## Steps

1. Open the page's entry and find the `- type: faq` section.
2. **Each item is a `question` and an `answer`.** The answer is a LIST of
   paragraphs, one per `-` line — never one long string with line breaks. An
   item needs at least one paragraph: the build refuses an empty answer.
3. **Add** an item where it belongs in the order; **reorder** by moving items;
   **remove** by deleting the item (a section needs at least one item; to
   remove the last, remove the whole section).
4. **Never invent an answer's facts.** If an answer needs a figure, a date, a
   price or a claim you were not given, ask, or leave the item out of the PR and
   say why.
5. Keep the voice of the existing answers: short, plain, specific.
6. **Adding an FAQ to a page that has none** is adding a section: a
   `- type: faq` item with a `heading` and `items`, where it belongs in
   `sections`. Not every page may have one — each built-in page lists the
   section types it may use (`SECTIONS_BY_ROUTE` in `src/content.config.ts`),
   and the build names them if you pick another. A page that cannot have an FAQ
   needs a developer to allow it.

## Finish

Follow **How to make a change** in `AGENTS.md` (Editing mode), steps 1–5.
