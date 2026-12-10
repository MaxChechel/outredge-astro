# Traps

Things that cost real time on a site built from this system, and that nothing
in the code would tell you. **Most traps live beside the code they bite**, as a
comment, because that is where the next person is standing when it matters.
This file holds the ones with no such code, and indexes the rest.

The ids (`C7`, `C23`, …) are the ones in TEMPLATE-NOTES, the list the first
project built on this template kept of everything it learned; comments in this
repo cite them by that name. This file is how a citation resolves here.

---

## Traps with no code to sit beside

### C7. `1fr` is `minmax(auto, 1fr)`

A grid track will not shrink below its content. A card whose media was inset by
−6px put its arrow 6px past the card edge, because the implicit column was
sized to the media's aspect-ratio-derived width. Use `minmax(0, 1fr)` for
columns. Do not apply it to rows by reflex: doing that collapsed a picture to
57px.

### C8. Scroll-snap eats the gutter unless you inset the snapport

`scroll-snap-align: start` snaps to the start of the snapport, which defaults
to the scrollport, the padding box. A full-bleed rail that cancels the gutter
with a negative margin therefore snaps to the bled-out edge, and mandatory
snapping scrolls the rail by one gutter **on load, before any gesture**
(measured: `scrollLeft` 16 at 320, 27 at 768, exactly one `--site-margin` each
time). `scroll-padding-inline: var(--site-margin)` on the rail fixes it.

### C11. Astro does not allow JSX comments among attributes

`{/* … */}` between an element's attributes is a parse error that surfaces as a
cascade of unrelated TypeScript errors (`Cannot find name …`, `No value exists
in scope for the shorthand property …`). Put the comment above the element.

### C14. Two small operational ones

- `npx astro dev stop` can leave the worker holding the port. The verify
  harness's referent guard then fires on the stale server, which is the guard
  working: free the port.
- Lazy images never load under `captureBeyondViewport`. A full-page screenshot
  script must walk the page first and flip `loading` to `eager` before it
  shoots.

### C19. An `as const` array plus `.filter()` will not take a `number`

```ts
const WIDTHS = [440, 780, 900] as const;
const candidates = WIDTHS.filter((w) => w < max); // (440 | 780 | 900)[]
candidates.push(intrinsic);                        // ts(2345)
```

Annotate `const candidates: number[]` (as `src/lib/items.ts` does). A
`readonly number[]` parameter does not hit this, which is why the same code
works in one function and not the next.

### C23. Figma's `get_screenshot` blends in the canvas by default

`contentsOnly` defaults to false, so a render includes the canvas behind the
frame. When the canvas colour is also a real section ground, unfilled sections
read as filled: section grounds were misread three times in two days that way.
Always pass `contentsOnly: true`, and render a section alone when a colour
matters.

### C24. Astro hoists `export` in frontmatter

`export const NAMES = Object.keys(MAP)` written below `const MAP = {…}` ran
first, and the build died with "MAP is not defined" while `astro check` reported
0 errors. Frontmatter is not a module scope. Shared data goes in a `.ts` file.

### C26. An image inside a draggable or whole-card link starts the browser's image drag

Native image drag begins on `pointerdown`; `preventDefault()` on `pointermove`
and `setPointerCapture` are both too late. A carousel moved 0px when grabbed on
a picture and 824px with `pointer-events: none` on the media. Any drag track or
stretched link puts `pointer-events: none` on its media.

### C27. Splitting text into lines: per character, after fonts, and a WebKit quirk

If a project ever splits a heading into lines for motion:

- A Range over a word wrapped across two lines (after a hyphen) returns one
  rectangle spanning both, so grouping words by top edge misplaces them. Measure
  per character.
- Measure after `document.fonts.ready`. Measuring before freezes the fallback
  font's line breaks (a 64px heading growth, reported as three separate bugs).
- WebKit reports the character after a hyphen on the previous line, so Safari
  split "high-v / olume". Snap breaks back to the last space or hyphen.

The template splits nothing; reveals move whole children (§12.2).

### C29. Lenis, if a client insists on smooth scrolling

Not a template default (§12.4). If a client asks for it:

- `duration` turns wheel-following into a fixed animation per tick: it feels
  slow and heavy.
- `data-lenis-prevent` plus `overscroll-behavior: contain` stopped the page
  scrolling at all (997px vs 400px over ten ticks).
- Lenis listens on `window` in the capture phase, so `stopPropagation` does
  nothing.
- CSS smooth scrolling must be off under `html.lenis`.
- Never start it under reduced motion.

---

## Traps whose code is not in the template yet

Each moves beside its code when that code exists.

### C33. Astro's `file()` loader fails silently, and serves stale data locally

A YAML error (duplicate key, bad indent) in a `file()` collection is logged and
the build carries on with no entries: exit 0. Locally it is worse: the content
cache keeps the last good load, so a broken file can come back as old data. Any
`file()` collection that matters needs its own guard comparing what is written
with what loaded.

### C36. Querying an empty content collection warns on every build

`The collection "x" does not exist or is empty`. A warning on every build
teaches everyone to ignore warnings. Give "empty" an explicit spelling (`{}`)
and skip the query.

### C37. A GitHub PR opened before its label exists runs the unlabelled path

A workflow job that branches on a PR label (a "developer change" label, say)
runs its unlabelled path, and fails correctly, when the PR is opened before
the label exists in the repo. The `labeled` trigger re-runs it once the label
is added. The label goes on the setup checklist, created before the first PR.

---

## Where every other trap lives

| id | trap | home |
| --- | --- | --- |
| C1 | a `var()` in a custom property resolves where it is declared | `global.css` §9 (scroller), `scripts/verify/lib/contrast.mjs` (the declaration-site check) |
| C2 | utilities beat `@layer components` | `global.css` header |
| C3 | `slot` is reserved by Astro | `scripts/verify/contracts.mjs`, the `slot` contract |
| C4 | the type scale has no variants | `global.css` §1b and §5 |
| C5 | the Tailwind scanner reads source as text | `global.css` header; `Section.astro`, `Button.astro` |
| C6 | headless hover probing is unreliable | `scripts/verify/keyboard.mjs` header |
| C9 | hyphenation limits make things worse | `global.css` §4 |
| C10 | a table that scrolls must say so | `global.css` §9, horizontal scroller |
| C10a | the grid-row trick does not animate `<details>` | `global.css` §9, FAQ disclosure |
| C12 | three ways to break a CDP probe string | `scripts/verify/lib/cdp.mjs`, `eval()` |
| C13 | a design export can bake a placeholder frame into an image | README, checklist step 10 |
| C15 | `getImage()` reports the width you asked for | `src/lib/items.ts` |
| C16 | Chrome divides `naturalWidth` by the device pixel ratio | `scripts/verify/sweep.mjs` |
| C17 | a leftover `astro preview` serves nothing | `scripts/verify/lib/preview.mjs`, `lib/served.mjs` |
| C18 | Astro strips some HTML comments and not others | `scripts/verify/contracts.mjs`, no-comments contract |
| C20 | Turnstile's frame has a 300px floor | `global.css` §9, Turnstile fit; `src/pages/contact.astro` |
| C21 | the tail of `astro check` hides errors | `scripts/verify/run.mjs` |
| C22 | a nav column renders in two places | `src/data/navigation.ts`, `NavColumn` |
| C25 | a probe that scrolls must be instant | `scripts/verify/lib/cdp.mjs`, `eval()`; `scripts/verify/reveal.mjs` |
| C28 | reveals: watch the content, catch what scrolled past | `src/scripts/reveal.ts` |
| C30 | a sizing utility inside a shared component beats the caller's | `src/components/blocks/ItemCard.astro` |
| C31 | the canonical origin is the host that answers 200 | `src/consts.ts`, `SITE.origin`; README step 1 |
| C32 | generated collection types are `any` | `src/content.config.ts`, `src/lib/items.ts`; README step 6 |
| C34 | a `_` file is never routed | `scripts/verify/contracts.mjs`, swept-pages contract |
| C35 | `build.format: 'file'` is a host decision | `astro.config.mjs` |
