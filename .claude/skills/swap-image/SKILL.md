---
name: swap-image
description: Replace a picture on the site, or add one where a field is empty, and rewrite its alt text. Use for any request about photos, images, pictures, logos or a page's share picture. Not for videos.
---

# Swap image

## Steps

1. **Find where the picture is used**: search `src/content/` for its file
   name — or, when the request names a card or a page as a visitor sees it, for
   that entry's `title`, `label` or `heading`. The picture fields are:
   - an item's `cover` (with `coverAlt`), in `src/assets/items/`;
   - a page's `ogImage` — the picture shown when the page is shared — in
     `src/assets/pages/`;
   - the `image` of a `split` section or of a card in a `cards` section (each
     `src` with its own `alt`), in `src/assets/pages/`;
   - a logo in a `logos` section, named by `slug`: the file
     `src/assets/clients/<slug>.svg`;
   - a post's `cover` (with its own `alt`), in `src/assets/posts/`.
2. **Put the new file in that folder.** Use a plain, descriptive file name:
   lower case, hyphens. Any of `.avif`, `.webp`, `.jpg` or `.png` is fine as
   supplied — the build converts and resizes pictures itself, so do not convert
   one. A cover is cropped to 3:2 and served up to 1200 pixels wide: a smaller
   one still works but looks soft on a large screen, so say so in the PR. A logo
   is an `.svg` that draws in `currentColor`, so it follows the page's
   colours.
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
7. **Change only the use you were asked about.** If the old picture is also
   used somewhere else, leave that use alone and mention it in the PR. Remove
   the old file only if nothing uses it any more: search `src/content/` for its
   name first.

## Finish

Follow **How to make a change** in `AGENTS.md` (Editing mode), steps 1–5.
