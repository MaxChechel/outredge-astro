---
name: rename-or-remove
description: Change the slug (URL) of a page, or remove a page or an item. Use whenever a slug changes or something with a URL is deleted; other skills hand off to this one.
---

# Rename or remove

A slug is a URL. People and search engines have it; changing or deleting it
without a redirect turns it into a 404. CI's `urls` check fails any PR that
does, and names each URL.

## Steps

1. **Work out the old URL.** A page added as content (it has a `slug`) lives at
   `/<slug>`. The built-in pages (`route: home`, `contact`, `404`) cannot be
   renamed or removed here: that is a developer change. Items have no page of
   their own, so renaming or removing one needs no redirect.
2. **Make the change**: edit the `slug` field, and rename the file to match;
   or delete the entry.
3. **Add a redirect in the same PR** in `src/content/redirects.yaml`, keyed by
   the old path (if the file holds only `{}`, replace the `{}`):

       /old-name:
         to: /new-name
         reason: Renamed, <month year>.

   Point it at the nearest useful page: the renamed page, or for a removal the
   page that replaces it. **Not the home page by default.**
4. **Fix everything that linked to the old URL**: search `src/content/` for it
   — the menus in `site/site.md`, `actions` and section buttons, and other
   redirects whose `to` is the old path (point those straight at the new page;
   never chain one redirect into another).
5. Removing something changes the pages that showed it and the menus; say so in
   the PR.

## Finish

Follow **How to make a change** in `AGENTS.md` (Editing mode), steps 1–5.
