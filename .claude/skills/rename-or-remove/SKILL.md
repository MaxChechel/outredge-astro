---
name: rename-or-remove
description: Change the slug (URL) of a page or a post, or remove a page, a post or an item. Use whenever a slug changes or something with a URL is deleted; other skills hand off to this one.
---

# Rename or remove

A slug is a URL. People and search engines have it; changing or deleting it
without a redirect turns it into a 404. CI's `urls` check fails any PR that
does, and names each URL.

## Steps

1. **Work out the old URL.** A page added as content (it has a `slug`) lives at
   `/<slug>`; a post lives at `/posts/<slug>`. The built-in pages (`route:
   home`, `contact`, `404`, `posts`) cannot be renamed or removed here: that is
   a developer change. Items have no page of their own, so renaming or removing
   one needs no redirect.
2. **Make the change**: edit the `slug` field, and rename the file to match;
   or delete the entry.
3. **Add a redirect in the same PR** in `src/content/redirects.yaml`, keyed by
   the old path. If the file's only rule line is `{}` (no redirects yet),
   replace that line and keep the comments:

       /old-name:
         to: /new-name
         reason: Renamed, <month year>.

   A rename points at the new path. A removal points at the nearest useful
   page — the one that replaces it — and **not the home page by default.** The
   `reason` is for whoever reads the file next; date it with today's month.
4. **Fix everything that linked to the old URL**: search `src/content/` for it
   — the menus in `site/site.md`, `actions` and section buttons, and other
   redirects whose `to` is the old path (point those straight at the new page;
   never chain one redirect into another).
5. If a menu link's words still name the old page, ask whether they should
   change too. Removing something changes the pages that showed it and the
   menus; say so in the PR.

## Finish

Follow **How to make a change** in `AGENTS.md` (Editing mode), steps 1–5.
