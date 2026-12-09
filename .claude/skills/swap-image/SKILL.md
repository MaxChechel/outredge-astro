---
name: swap-image
description: Replace a picture on the site, or add one where a field is empty, and rewrite its alt text. Use for any request about photos, images, pictures, logos or a page's share picture. Not for videos.
---

# Swap image

## Steps

1. **Find where the picture is used**: search `src/content/` for its file
   name. The picture fields are:
   - an item's `cover` (with `coverAlt`), in `src/assets/items/`;
   - a page's `ogImage` — the picture shown when the page is shared — in
     `src/assets/pages/`;
   - a logo in a `logos` section, named by `slug`: the file
     `src/assets/clients/<slug>.svg`.
2. **Put the new file in that folder.** Use a plain, descriptive file name:
   lower case, hyphens. Prefer `.avif` or `.webp` for photographs. A logo is an
   `.svg` that draws in `currentColor`, so it follows the page's colours.
3. **Point the field at it** — the path is relative to the entry, e.g.
   `cover: ../../assets/items/<file>`.
4. **Rewrite the alt text against the NEW picture.** Describe what is actually
   in it, specifically, in a sentence. Never keep the old alt for a new picture.
   (A logo's accessible name is its `name`.)
5. **A share picture must be at least 1200 × 630 pixels**: it is cropped to
   exactly that, and the build refuses a smaller one and says its size.
6. **Videos are not editable here.** A clip is part of an `.mdx` file, which is
   developer-owned, and its hosting needs a person with access. Say so plainly
   and do not attempt it.
7. Remove the old file only if nothing else uses it: search `src/content/`
   for its name first.

## Finish

Follow **How to make a change** in `AGENTS.md` (Editing mode), steps 1–5.
