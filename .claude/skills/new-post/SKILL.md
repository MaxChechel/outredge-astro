---
name: new-post
description: Write a new post, or change an existing one's words, date or cover. Use for any request about posts, articles, news or blog entries.
---

# New post

A post is one file, `src/content/posts/<slug>.md`: front matter, then its
body in Markdown. Its fields and what each is for are in the `posts` schema in
`src/content.config.ts`; copy the shape of an existing post. It appears at
`/posts/<slug>` and in the list on `/posts`, newest first.

## Steps

1. **Ask for what you were not given**: the words of the post, its title and
   the day it is published. A post states things in the site owners' name, so
   do not write its claims yourself; if you were given notes rather than
   finished text, draft from the notes only and say so in the PR.
2. **Pick the `slug`**: lower case, words joined by hyphens, not used by
   another post (the build fails on a duplicate and names both files). Name the
   file after it.
3. **`description`**: 50 to 160 characters, a sentence or two saying what the
   post is about. It shows under the title in the list and in search results.
4. **`date`** is the publication day, written `YYYY-MM-DD`. **`updated`** is
   for a later change in substance (not a typo); leave it out until there is
   one, and it can never be before `date`.
5. **The body** is plain Markdown: paragraphs, `##` and `###` subheadings,
   lists, links, bold, italic, quotes, inline code. No pictures and no HTML in
   the body; the build names the tag if there is one. One picture can go at the
   top as `cover`.
6. **A cover** goes in `src/assets/posts/` (see the swap-image skill), and its
   `alt` describes what is actually in that picture.
7. **Changing a live post's slug** changes its URL: use the rename-or-remove
   skill, which adds the redirect.

## Finish

Follow **How to make a change** in `AGENTS.md` (Editing mode), steps 1–5. List
`/posts` and `/posts/<slug>` as the pages affected.
