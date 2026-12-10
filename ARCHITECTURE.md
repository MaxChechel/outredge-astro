# Outredge Dev System — Astro · v3

The house framework for marketing sites, and the spec this starter repo is the
reference implementation of. Every rule was proven on a shipped build
(100/100/100/100 mobile, 543 B JS, axe-clean) or ruled explicitly since. Lumos
equivalents noted — that's the lineage. Component tiers mirror Edge Builder's
taxonomy (primitives → blocks → sections) so both systems share one mental model.

**This document is law here and in every project copied from here.** A project
that needs to deviate records the deviation in its own `AUDIT.md` with a reason;
it does not edit this file.

> **On section numbers.** Numbers here are identifiers, not an ordering claim.
> "The §9 pass" is a name used across every downstream repo, worklog and script
> comment in this system, so §1–§11 keep the numbers they have always had. v3's
> new section, **Motion**, is therefore §12 rather than being inserted mid-document
> and pushing verification off §9.

---

## 1. Stack

- **Astro**, latest stable, static output. No SSR/adapters unless a feature forces it.
- **Tailwind CSS v4, CSS-first** — `@theme` in CSS, no config file. Tailwind is the
  *delivery mechanism for our tokens*, not a design system: industry-readable
  syntax, but stock scales are dead (see 2.2), so nobody can freelance outside
  the tokens.
- **TypeScript strict.**
- **Content collections + MDX** for repeating content. Zod `.strict()`.
- **Zero client JS by default.** Every script is a ruling, not a habit.
- Dependencies: default no. Each one justified in the commit message.

## 2. CSS architecture

`src/styles/global.css` is the single source of truth. In the starter it is also
documentation: every layer opens with its rule and the trap that rule avoids.

> **The rule that governs every layer: the Tailwind scanner reads source as
> text.** It never executes it. A class name assembled at runtime —
> `` class={`text-${size}`} `` — is invisible to the scanner, the utility is
> never generated, and the element is silently unstyled. **Props must always map
> to complete, literal class strings.**
>
> ```js
> const SIZE = { sm: 'text-sm', md: 'text-md' };   // scanner sees both
> const SIZE = (s) => `text-${s}`;                 // scanner sees neither
> ```

> **These two rules, 2.1.1, and the `as`-prop finding in 4.2 are one family, and
> the family is this spec's actual thesis: THE COMPILER'S REALITY OUTRANKS THE
> DOCUMENTATION IN YOUR HEAD.** Each member is a place where correct-looking
> source produces nothing, silently, because a tool's behaviour differs from the
> mental model of it. None of them can be caught by review. All of them are
> caught by reading built output. That is why 9 is not a formality.

> **The corollary rule: a token namespace is a fact about Tailwind, not a naming
> preference.** Three namespaces in this system exist under names nobody would
> choose, because they are the only names that generate the utility:
> `--spacing-*` (not `--space-*`) generates `p-*`/`m-*`/`gap-*`;
> `--transition-duration-*` (not `--duration-*`, not `--dur-*`) generates
> `duration-*`; `--ease-*` generates `ease-*`. Get one wrong and the variable
> still emits, the utility never generates, the class in markup styles nothing,
> and no error appears anywhere. **Namespaces are verified against built output,
> never assumed.**

### 2.1 Primitive tokens (`@theme static`)
Raw values, no usage meaning. *(Lumos: the variables panel.)* No component ever
references a primitive.

- **Colour ramp**, tuned so the semantic layer below can clear AA — see 2.3. The
  ramp does **not** live in the `--color-*` namespace, so `bg-gray-500` does not
  compile. Primitives are not a vocabulary.
- **Fluid type scale, named for ROLE**: `--text-h1 … --text-h6`, plus
  `--text-large`, `--text-body`, `--text-sm`, `--text-caption`,
  `--text-eyebrow`. Every step a `clamp()` mobile→desktop. **Breakpointless —
  type never jumps at a media query.**
  - **The scale is not in `@theme`** (see 2.1.1). `--text-*` is reset to
    `initial`, so no bare `text-<size>` utility exists at all: the type-style
    classes in 2.5 are the only way to apply type, and each is the whole
    treatment rather than a font-size.
  - **Visual size stays decoupled from heading level.** The decoupling lives in
    the CLASS, which any element may wear — `<h2 class="text-h4">` is correct and
    ordinary — not in the token name. A component takes the level as a prop, the
    sweep enforces one `h1` and zero skips, and neither cares what size anything
    is.
  - Known cost, stated so nobody rediscovers it: something large that is not a
    heading — a stat, a pull quote, a figure number — references `--text-h2` and
    reads as though it were claiming to be one. Enough of those in one project is
    the moment to add a role for them, not to rename the ramp.
- **Fluid spacing scale**: `--spacing-3xs / 2xs / xs / sm / md / lg / xl / 2xl /
  3xl / 4xl`, `clamp()` throughout, from a ~2px hairline gap to ~12rem. Plus the
  section-rhythm trio `--spacing-section-none/sm/md/lg` and the page-top step
  `--spacing-section-nav` (4.4).
  - The namespace is `--spacing-*`, **not `--space-*`** — see the corollary rule
    above.
  - **Naming stays t-shirt permanently. Numeric spacing names are prohibited.**
    They would collide with stock Tailwind's meanings in every developer's and
    every model's memory — `p-4` means 1rem to the entire industry — and the
    failure is silent in both directions.
- **Layout tokens** — `--site-margin`, `--container-main / narrow / measure` —
  are **plain custom properties, deliberately outside `@theme`**. See 3.1.
- **Motion tokens** — durations and easings, including the generated spring
  `linear()` curves. See 12.
- Radii, borders, focus. Fonts: only weights applied.

### 2.1.1 What belongs in `@theme`, and what does not

> **Put a token in `@theme` when every utility Tailwind would generate from it is
> a utility you want someone to be able to type. Otherwise keep it out, and
> expose exactly the roles that are legal.**

`@theme` is generous: it generates every utility in a namespace for every token
in it. That is right for spacing — `p-md`, `mt-lg`, `gap-sm` are all legal — and
wrong wherever a token has one legal role. Three groups therefore sit outside it,
and the consequences are the point of the exercise:

| group | what does not exist as a result |
| --- | --- |
| semantic colours (2.3) | `bg-primary`, `text-surface`, `border-accent-contrast`, `fill-line`, `ring-subtle` … |
| the type scale (2.1) | `text-xs`, `text-2xl`, and a `text-h1` font-size utility shadowing the `.text-h1` type style |
| layout tokens (3.1) | `max-w-main`, `max-w-narrow`, `p-site-margin` |

Each token is exposed by one explicit `@utility` or one type-style class, in its
legal role only. Adding a token means adding its exposure, deliberately. **That
deliberation is the feature**, and it is what makes the system's rules
compile-time facts rather than review comments.

### 2.2 Kill the stock scales
`--color-*: initial; --spacing-*: initial; --text-*: initial;` etc. Tokens are
the entire vocabulary — `p-4`, `text-slate-500`, `rounded-xl` must not compile.
Re-declare `--spacing-0`.

**Exception: the numeric grid scale lives** — `grid-cols-*`, `col-span-*`,
`row-*` are structural, not spacing, and carry the house grid. They are generated
from bare numbers rather than a theme namespace, so the resets do not touch them.

**Second exception: three keywords, not colours** — `--color-transparent`,
`--color-current`, `--color-inherit`. A button variant with no fill still needs a
border box; an inline SVG still needs `fill-current`.

**Known cost:** typo'd utilities compile to nothing (silent). The verification
pass is the net.

**Ordering trap.** The resets live in `global.css`'s own `@theme` block. `@import`
must precede it, so **anything a namespaced token an imported file declares is
wiped by the reset**. Imported files carry data (plain custom properties); the
tokens that point at that data are declared in `global.css`, after the reset.

### 2.3 Semantic tokens — plain custom properties, outside `@theme`
The only layer components touch. Never a primitive, never a literal.

**No semantic colour enters the `--color-*` namespace.** That is enforcement, not
taste: in `--color-*`, Tailwind generates every utility for every token, so
`--color-surface` yields the legal `bg-surface` *and* the illegal `text-surface`,
`border-surface`, `fill-surface`, `divide-surface`, `ring-surface`,
`from-surface` — all compiling silently into a page that looks almost right.

> **Measured, not argued.** The Outredge site predates this rule and keeps its
> semantic tokens inside `--color-*`. Typing the illegal forms there and reading
> the built CSS: `bg-text`, `text-bg`, `border-text`, `fill-text`, `ring-border`,
> `from-accent` and `caret-text` **all compile**. Seven ways to paint text onto a
> background and a background onto text, none of which any review would catch,
> all of which stop existing the moment the tokens leave the namespace.

The tokens are therefore plain custom properties, each exposed by **one explicit
`@utility`, in its legal role only**:

| token | legal role | utility |
| --- | --- | --- |
| `--bg-base` | the page ground | `bg-base` |
| `--bg-subtle` | a secondary ground — bands, wells | `bg-subtle` |
| `--bg-surface` | cards and anything raised | `bg-surface` |
| `--text-primary` | headings and body | `text-primary` |
| `--text-secondary` | supporting copy, ledes | `text-secondary` |
| `--text-tertiary` | captions, metadata, labels | `text-tertiary` |
| `--line` | dividers and card edges | `border-line`, `divide-line` |
| `--line-strong` | the boundary of an interactive control | `border-line-strong` |
| `--accent` | accent text, fill, border | `text-accent`, `bg-accent`, `border-accent` |
| `--accent-contrast` | the only legal text on an `--accent` fill | `text-on-accent` |

`bg-primary` and `text-surface` **do not compile**. Adding a token means adding
its utility, deliberately, in the role it is allowed to play.

- `--line` and `--line-strong` are two jobs, not two shades. A divider is
  decorative and only has to be seen; a control boundary carries WCAG 1.4.11's
  3:1 when the border is the only thing saying "this is a control".
- **`--accent` exists from day one** even in a monochrome design, so the day an
  accent is introduced it is introduced here and every consumer follows.
- **Opacity variants are new tokens via `color-mix()`, never ad-hoc alpha in
  markup.** `bg-surface/50` does not compile, and that is the point: a
  translucent surface is a design decision with a contrast consequence, so it
  gets a name and goes through the matrix like everything else.

**The contrast rule.** Every text token clears WCAG AA (4.5:1) on every
background token in every theme — **3 × 3 × 2 = 18 pairs, computed, not
eyeballed** (see 9). The tuning goes one way only: if a text token cannot clear
AA, **the primitive ramp moves until it can**. A decorative-but-failing step never
ships. This system once deleted a "faint" text token for exactly this reason;
`--text-tertiary` is that slot done properly, and it must not be reintroduced as
a token that fails.

### 2.4 Themes (`[data-theme]`)
*(Lumos: `u-theme-*`.)* A theme block remaps the semantic tokens; every consumer
recolours. Applied per **section** via the Section component's `theme` prop. No
`dark:` variants in markup, and no `prefers-color-scheme` media query — a theme
here is a design decision about a region of a page, not a user preference about
the whole site. (A project that wants the OS preference honoured sets
`data-theme` on `<html>` from it: one line, and every rule already works.)

**Both themes ship in the starter, designed.** The rule that only *designed*
themes are populated still stands — never duplicate-as-placeholder. This repo
populates two because both were derived and verified.

**Dark derivation rules.** A client project re-derives both themes from its brand
primitives using these; it does not copy the starter's values.

1. **Dark is not inversion.** Not one token is the light value mirrored across
   the ramp, and every text/background pair is verified on its own. Mirroring
   produces text that technically passes and reads as glare.
2. **Elevation is lightness.** On a dark ground there is no perceptual room
   *below* the page ground, so the background set is an **ascending ladder**
   rather than light's descending one: base → subtle → surface. **`--bg-surface`
   sits lighter than `--bg-base`.**
3. **`--line` lightens** relative to the grounds, for the same reason.
4. **Shadows are replaced or reinforced by borders.** This system ships no shadow
   tokens at all, which is what makes rule 3 sufficient. A system built on
   shadows has to invent a second, unrelated mechanism for dark.
5. **The accent is re-picked, not re-used.** An accent that clears 4.5:1 as text
   on white is far too dark to clear it on near-black. Each theme names its own
   step from the accent primitives.
6. **Verify, then ship.** All 18 pairs, from the built CSS, on every run.

### 2.5 Base, type styles, prose
Semantic HTML defaults, `:focus-visible` states, `prefers-reduced-motion`
handling. Type styles (`.text-h1`…`.text-h6`, `.text-large`, `.text-body`,
`.text-sm`, `.text-caption`, `.text-eyebrow`) defined **once**, and they are
the only way to apply type — there is no bare `text-<size>` to fall back to.

**Prose is one scoped `.prose` style of our own — NOT the Tailwind typography
plugin.** The plugin ships its own type scale, spacing scale and colour opinions,
all of which would have to be overridden token by token, at which point it costs
more than it saves and quietly reintroduces the stock scales 2.2 spent a whole
block killing. Ours covers: paragraph spacing from the spacing scale, list and
blockquote treatment, TextLink styling inside prose, heading margins, and a
`--container-measure` cap. MDX bodies render inside it.

## 3. Layout conventions

- **Grid is a convention, not a component.** (The Lumos Grid component exists for
  Webflow's visual editor; in code it's indirection.) Utilities directly in
  markup: `grid grid-cols-12` at desktop, collapsing via breakpoint variants
  (`max-lg:grid-cols-6`, `max-md:grid-cols-1` as the design dictates).
- **12-column house grid** at desktop. Column placement via `col-span-*` /
  `col-start-*`.
- **Gaps only from spacing tokens** — `gap-sm`, `gap-md`. Gap is spacing.
- Flexbox freely for one-dimensional layout; grid for two-dimensional.

### 3.1 The site margin and the container primitive

- **`--site-margin`** is the global horizontal gutter, fluid `clamp()`
  (reference: ~1.25rem mobile → ~2.5rem desktop). It is **the only source of
  page-edge inline padding in the system.**
- **The container primitive** = `max-width` (from `--container-main|narrow`) +
  `margin-inline: auto` + `padding-inline: var(--site-margin)`. **Implemented
  once** as the `@utility container-main` / `container-narrow` pair, and consumed
  by Section, Nav and Footer alike — which is what makes a nav logo, a section
  heading and a footer link land on the same vertical line down the page edge, in
  every theme, at every width.
  - A `@utility` pair rather than a `Container.astro`: Section already renders the
    inner element the container belongs on, so a component would add a DOM node
    per section for nothing, and Nav and Footer need the same behaviour on
    elements they already own.
  - The padding sits *inside* the container so a full-bleed section can opt out of
    it without opting out of the wrapper.
- **`--container-measure`** is a text-measure cap applied *inside* content (the
  `measure` utility), never a page container.
- **The layout tokens are outside `@theme` on purpose.** If `--container-main`
  lived in `@theme`, Tailwind would generate `max-w-main`, and any child anywhere
  could re-apply the page container — the single thing 4.4 exists to prevent.
  Outside `@theme` there is no `max-w-main` to type. (This also retires an older
  trap: `max-w-*` resolves `--spacing-*` before `--container-*`, so a
  `--container-sm` beside a `--spacing-sm` silently made `max-w-sm` mean 1.25rem.
  Hence main/narrow/measure and never sm/md/lg — and now, no `max-w-*` at all.)

## 4. Component system

Four tiers. Pages are written in tier-4 grammar only.

### 4.1 Atoms
The indivisible primitives every project ships:

- **`Button`** — the canonical API:
  ```
  variant: "primary" | "secondary" | "ghost"
  size:    "sm" | "md"
  icon?:   "arrow" | "play" | "close"     // typed, extend per project
  iconPosition?: "start" | "end"
  href?:   string
  ```
  Renders `<a>` when `href` present, `<button>` otherwise, with correct
  semantics either way. Icons are inline SVG, `currentColor`.
- **`TextLink`** — prose links with the house underline treatment, drawn in the
  line colour.
- **`FormField`** — the whole form kit, in one component: `text`, `email`, `tel`,
  `url`, `textarea`, `select`, `checkbox`, `radio`. Correct `for`/`id` wiring,
  `aria-describedby` + `aria-invalid` on error, and one disabled state.
  - **One component, not five.** What is worth sharing is not the control — it is
    the label wiring, the error slot, the describedby/invalid pair and the
    disabled state. Five components re-implement that five times and drift four
    ways. The control is the easy half.
  - **Native elements only.** `<select>`, `<input type="checkbox">`,
    `<input type="radio">` — never a div with ARIA. Each is focusable, announced,
    form-associated, keyboard-operable and included in a `FormData` for free, and
    every one of those is something a re-implementation eventually gets wrong.
    `appearance: none` removes the platform box and nothing else.
  - **The tick, the dot and the arrow are drawn in CSS**, on an aria-hidden
    sibling span — `::before`/`::after` on an `<input>` are not reliably
    supported. Not an inline SVG or a data URI: a data URI cannot carry
    `currentColor`, so its colour would be hardcoded, and a hardcoded tick stays
    white on a light theme's white fill. They follow `--accent-contrast` like
    everything else on an accent fill, and the contrast matrix (§9) already
    covers that pair.
  - **The dropdown is the native control too.** `appearance: base-select` opts a
    `<select>` out of the platform widget and into one the page styles — the
    button, the popup, the options and the checkmark — without giving up the
    element. Progressive enhancement: a browser without it gets the styled native
    control. The alternative anyone reaches for first is a div with
    `role="combobox"`, which buys the same appearance and then owes focus
    management, type-ahead, announcement, form association and mobile behaviour
    forever.
  - **One script, and it is a ruling (§6):** Enter opens a select's menu. A
    focused `<select>` opens on Space and the arrows but NOT on Enter, on any
    platform — measured: Enter on a select inside a form does nothing at all.
    That is a dead key on the control people most expect it to work on. One
    delegated listener, ~217 B gzipped, declared in the census. Everything else
    about these controls is CSS.
  - **A form UI library is not the answer, and the measurement says so.** Every
    headless form library exists to rebuild native controls for teams that needed
    visual control the platform did not allow — and `base-select` is the platform
    allowing it. A library would add a framework runtime to a static site to
    re-implement accessibility that `<select>` already has. The bar to clear
    before adopting one is a control HTML genuinely does not ship: a combobox with
    autocomplete, a multi-select with tags, a date picker. Those are real, they
    are hard, and §4.5's rule applies — built when a project's content demands
    one, under §6 and the a11y rules, not before.
- **A radio group is a PATTERN, not a component.** It is a `<fieldset>` with a
  `<legend>`, and that is all it is:
  ```astro
  <fieldset class="field-group flex flex-col gap-sm">
    <legend class="text-sm text-secondary mb-xs">Engagement</legend>
    <FormField type="radio" name="engagement" value="project"  label="One-off project" />
    <FormField type="radio" name="engagement" value="retainer" label="Retainer" />
  </fieldset>
  ```
  The `<legend>` is what a screen reader announces before each option, and no
  component can supply it without also owning how the options are laid out — the
  first design that wants them in two columns forks it. `<fieldset disabled>`
  makes the whole group inert, and §9's ships-disabled contract honours that
  rather than demanding the attribute on every control: a contract people have to
  work around is a contract people delete.
- **File upload and switch are deliberately absent — build-on-demand.** Neither
  has a native control worth restyling (`<input type="file">` needs its own
  labelling, drag-drop and progress story; a switch is a checkbox with a different
  promise about when it takes effect). Both are real components with real a11y
  surface, and §4.2's rule applies: built when a project's content demands one,
  not invented ahead of need.
- **`Logo`** / **`ClientLogo`** — inline SVG, fills rewritten to `currentColor`
  (theme-proof), through `svgoOptimizer()`. Inconsistent viewBoxes normalized
  with height + `max-width`.
- **`VisuallyHidden`** — SR-only text utility.

Atoms may be non-visual. `JsonLd`, which emits an `application/ld+json` block
and renders nothing, is an atom: indivisible and context-free is the test, not
whether it paints.

### 4.2 Blocks
Composed pieces, still context-free:

`SectionHeader` (eyebrow + heading + lede — the editorial slot, rendered at
`--text-large`; heading level as prop), `Actions` (a section's actions in a
row, each a `Button` or a `TextLink` by its `style`; the first button written
is the primary, so a row of links has none),
`Faq`/accordion (native `<details>` first), `CtaBanner`, `LogoStrip` (label + row
of `ClientLogo` marks), `Split` (words beside a picture; the words first in the
document whichever side the picture is drawn), `FeatureGrid` (titled points
separated by a rule, not boxed), `CardGrid` (cards written on the page — an
instantiation of the card pattern below), `Stats` (a description list of
figures), `Quote` (`figure` + `blockquote` + `figcaption`) and `PostList`
(the posts, newest first: each title a link, its date and its description).

**Card is a pattern, not a component.** There is no generic `Card` shell and no
card *family* in the base kit. The recipe is:

> `bg-surface` + `border-line` + `--radius-md` + interior padding from the
> spacing scale (`sm` or `md`).

It is demonstrated in the styleguide with the rule stated. Project cards
(`ProductCard`, `WorkCard`, `PricingCard`, …) are **instantiations of this
recipe**; they never invent their own surface/border/radius treatment. They share
no structure — different elements, different internal grids, different
interaction — so a common parent would be a bordered `<div>`, which is a class,
not a component. They are siblings, not subclasses.

`Figure` and `Clip` are **not** blocks; they are content vocabulary and live in
4.5. They are only ever reachable from an MDX body.

Block rules:
- **A block that would render nothing renders NOTHING — no wrapper, no empty
  shell.** A block whose required content props are all absent or empty returns
  no markup at all.

  This follows directly from 5: the content layer is CMS-shaped, its schemas have
  optional fields, and an optional field that is not filled must not leave a
  bordered empty box, a heading with nothing under it, or a `<figure>` with a
  caption and no image on the page. The alternative is every page guarding every
  block with `{data.x && <Block …/>}`, which is the same condition written once
  per call site instead of once per component — and the call site is where it gets
  forgotten.

  The guard belongs in the block because the block is the only thing that knows
  what "empty" means for it: a `SectionHeader` with no heading, eyebrow or lede;
  a `CtaBanner` with no heading, body or action; a `LogoStrip` with no marks; a
  `Figure` with no source. **Absent and broken stay different**: a `Figure` with
  no `src` renders nothing, while a `Figure` whose `src` does not resolve is still
  a build error.

  *(Pattern adapted from lumos-for-astro.)*
- **Heading level is always a prop** (`headingLevel={2|3}`) — same block, correct
  outline anywhere. One `h1` per page, zero skips, verified.
- **Dynamic-tag caveat:** `const { as: Tag } = Astro.props` + `<Tag>` silently
  disables prop-type inference. **Leaf components branch on literal elements;
  `<Tag>` is reserved for Section, with typing re-verified.** That rule is
  unchanged and is the one to follow.

  **The mechanism, bisected against ground truth** (an earlier revision of this
  section stated it wrongly, and a rule that mis-states its own trigger is a rule
  people stop believing). A component's entire `Props` type is discarded when
  **both** of these hold:

  1. its `Props` declares a key named `as`, and
  2. the frontmatter's **last statement** is the `Astro.props as Props`
     destructure.

  Add any statement after that destructure and the type comes back. It bites
  whether or not `as` is destructured, and whether or not it is renamed on
  destructure (`as: level`). It does not bite when the key is called anything
  else.

  The consequence is that **every prop on that component stops being checked,
  silently** — `<VisuallyHidden as={42} nonsense="x">` raised no error at all
  until this was found. Because whether it bites depends on an unrelated detail
  of the file, the dependable rule is about the NAME: **`as` is reserved for
  Section.** Leaves take `headingLevel`, `element`, `variant` — anything else.
  `scripts/verify/contracts.mjs` enforces the name, because the failure is the
  ABSENCE of a type error and there is nothing for `astro check` to report.

  How to see it by hand: pass a bogus prop and read the message. `IntrinsicAttributes
  & Props` means the type is intact; a bare `IntrinsicAttributes`, or no error at
  all, means it is gone.
- Used 3+ times with identical meaning → becomes a block.
- **No inline `style`.** A value that varies per instance is a prop mapped to
  complete literal classes, as every other variant is. The one exception is a
  value read from an asset's own geometry, which no class can know.
  `ClientLogo`'s ratio, from each SVG's `viewBox`, is **the only one**. It is
  declared by name, with its reason, in the build contracts. The next one
  argues its case there. `Clip`'s
  `aspect` is a closed set, so it maps to `aspect-16/9`, `aspect-3/2` and
  `aspect-1/1`, not to a style.
- **No arbitrary value without a declaration; twice = new token.** Every
  arbitrary utility that compiles (`max-h-[80svh]`, `[mask-type:alpha]`,
  `max-[600px]:`) is listed in `ARBITRARY_BY_DESIGN`
  (`scripts/verify/arbitrary.mjs`) with a reason a reviewer can disagree with.
  The justifying comment is the declaration, and the harness reads it. One
  that reads a token kept out of `@theme` — `max-w-(--container-narrow)`,
  `text-[length:var(--text-h1)]` — is a **leak**, never declarable: it
  rebuilds the utility 2.1.1 removed on purpose, and with it what 4.4
  forbids. Token placement closes the generated utilities; this closes the
  ones written out in full.

### 4.3 Shells
`BaseLayout` (head, fonts, skip link → real `#main`, canonical/og normalized in
`src/lib/urls.ts`, icons, structured data), `Nav`, `Footer`.

- **Structured data is one `@graph`** in `BaseLayout` — Organization, WebSite and
  the page, linked by `@id` — with the page type a closed union, because a typo
  in structured data fails silently. **Every value is something the site already
  says**: no address, phone, `sameAs` or `SearchAction` the pages do not back.

- **One nav tree** — never parallel desktop/mobile markup. Mobile menu is native
  `<details>/<summary>`: keyboard + SR correct, zero JS; burger morph is CSS.
- Nav, like Section, gets its horizontal alignment from the container primitive
  (3.1). It never sets its own gutter.

**Dropdown / mega menu — a disclosure, never hover-only.**
- Trigger is a `<button aria-expanded>` toggling a panel. Hover *may* open it as
  an enhancement; hover is never the only way in, because that excludes touch and
  keyboard entirely.
- `Esc` closes and returns focus to the trigger. Outside click closes. Tab order
  is document order; arrow keys move within the open panel.
- `aria-current="page"` on the active page link.
- **One shared vanilla module per page owning all disclosures** via delegation —
  same pattern as `Clip`, not a script per instance. Gzipped size recorded
  (~1 KB class).
- The desktop panel is a grid aligned to the container gutters. **On mobile the
  panels fold into the `<details>` menu as grouped lists, with no extra JS.**

### 4.4 Section — the page grammar
*(Lumos: `u-section` + `u-container`.)* The **only** thing pages compose:

```astro
<Section
  as="section"        // section | div | header | footer   (default: section)
  space="md"          // none | sm | md | lg — symmetric vertical padding
  spaceTop="nav"      // optional override of the top only; adds "nav"
  spaceBottom="sm"    // optional asymmetric override of the bottom only
  width="main"        // main | narrow | full              (default: main)
  theme="dark"        // optional — sets data-theme, children adapt
  reveal              // optional — opts this section's children into scroll reveal
  id="pricing"        // anchor target
>
  <slot />            <!-- content lands inside the container -->
</Section>
```

**Section is the ONLY page-level parent.** It alone applies vertical section
padding, the container, and the theme.

- Section owns **all vertical rhythm**. Pages never make spacing decisions; no
  spacer divs, ever.
- Overrides compose: `space="md" spaceTop="lg"` → lg top, md bottom.
- **`space="none"`** is a real step, not an escape hatch. Sections that butt
  directly against the next — separated by a border or a background change
  rather than by space — need zero padding on an edge. A named step keeps that
  decision inside Section; the alternative is a bespoke class per site.
- **`spaceTop="nav"`** is the page-top step: the space between the nav and the
  first section's content. The nav is **`position: sticky`** — in flow, already
  occupying its own height — so the step is one `md` step and nothing more:
  ```css
  --spacing-section-nav: var(--spacing-section-md);
  ```
  Adding `--nav-height` to it counts the nav twice (64px of dead space above
  every first heading). Only a `position: fixed` nav, which is out of flow,
  adds `--nav-height` here.
- **`width="full"`** keeps the wrapper (theme + spacing behave identically) and
  skips the container's max-width and site margin — full bleed is a container
  variant, not a different component.
- A page is a stack of Sections with atoms/blocks inside. That's the grammar.

**Below Section, a hard boundary. On children there is:**

- **no `max-w-container-*`** — the page container is Section's job, and the token
  is outside `@theme` so the utility does not exist (3.1);
- **no `px-*` recreating gutters** — `--site-margin` is applied once, by the
  container;
- **no `py-*` recreating section rhythm** — that is `space`;
- **no `mx-auto` page centering.**

Children compose with grid/flex, `gap-*`, token `mt-*` for intra-component
spacing, and the type/colour tokens. **Any element that must exceed its container
is a Section-level decision** (`width="full"`, or a new ruling) — never a local
override.

> **Open ruling.** A "breakout" width — wider than `main`, narrower than `full` —
> is **not** in the system. The first project that designs one adds it as a
> Section `width` value, not as a child hack.

### 4.5 Content components (MDX vocabulary)
Derived by **counting what real content contains** — never invented ahead of
need. Baseline: `<Figure>`, `<Clip>`, `<Lede>`. The approved list is closed per
project; new component in a body requires a ruling. Frontmatter strict-Zod;
missing required slot **fails the build**.

## 5. Data conventions

- **The content layer is CMS-shaped from day one.** All repeating content lives
  in **content collections from the first commit** — not in a typed module that
  "will become a collection later", because that migration never happens for free.
  - **Zod schemas are written as the future CMS schemas**: same field names, same
    types, same optionality. Swapping the `glob()` loader for a CMS loader must
    change nothing downstream.
  - **Components consume view models through one thin adapter per collection**
    (entry → props). Images are normalized in the adapter to
    `{ src, srcset, width, height, alt }`; the `sizes` that goes with the
    srcset is passed by the component that lays the image out, because only
    it knows how wide the slot is. A `slug` is a schema field, never the entry
    id: the id is only the slug while the loader is `glob()` over files named
    for it. **Components never touch source-specific
    types** — no `CollectionEntry<'x'>` in a component's props, ever. The adapter
    is the only file that knows where the data came from, and it is therefore the
    only file a CMS swap touches. **The adapter reads `data` through the
    schema's own inferred type** (`z.infer` of a named schema, exported beside
    it): Astro's generated `CollectionEntry<'x'>['data']` is `any` here, so an
    adapter annotated with it is annotated with nothing.
  - **The entry id is the file path.** `glob()` takes a frontmatter `slug` as
    the id by default, and two entries on one id do not fail: one replaces the
    other, with a warning only if the files differ. Every `glob()` passes
    `generateId` from the path, so a duplicate reaches the adapter and fails
    the build by name.
- **Every editorial string is content** (13): a page's words, the order of its
  sections, the menus and the shared labels live in `src/content/`, read through
  `src/lib/site.ts`. A page file says how a page is put together, never what it
  says. Two things stay in code on purpose: a form's fields (the endpoint's
  contract) and the site's identity (`src/consts.ts`).
- **One source per list.** Work items, testimonials, nav links live in exactly
  one collection or typed module; derived views (a featured reel) filter/merge —
  never a second hardcoded list. (Second lists are how orphans happen.) Pages
  too: `sitemap.xml` and `llms.txt` read one route list, `src/lib/routes.ts`,
  derived from the routes that exist and the pages added as content. **One
  noindex rule** (`isNoindexedPath`): a path is noindexed when `SITE.noindex`
  or its page entry says so, and the robots tag, the sitemap and `llms.txt` all
  ask it.
- Assets named by content slug, kebab-case; rename mapping recorded on migration.

## 6. JavaScript rules

- Zero JS in `dist/` is the default state — **measured** (script-tag + `.js`
  census), not assumed.
- Real behavior → one shared vanilla module per behavior, loaded once per page,
  owning all instances (single observer / delegation). No per-instance scripts,
  no framework islands for DOM sprinkles. Gzipped size recorded.
- **The block owns its script.** A behaviour is imported by the component that
  needs it, never by the page that uses that component today: then it loads
  wherever the block renders and nowhere else, and a page added as content
  cannot get the markup without the behaviour. A page imports a module only
  for markup that is the page's own (the contact form), and says why.
- `const`/`let`, vanilla DOM. No jQuery, no GSAP by default, no smooth-scroll
  runtime. Reveals via the native scroll-reveal module, `src/scripts/reveal.ts`
  (see 12.2), loaded only on pages with a revealed Section.
- Reference budget: 543 B gzipped, loaded only on pages that need it.

## 7. Media rules

- **Fonts:** self-hosted, subset (fonttools), only applied weights, via Astro's
  `fonts` config (metric-matched fallbacks = CLS insurance). Reference: ~34 KB.
- **Images:** `astro:assets`, explicit `width`/`height`, non-null `alt`, always.
  Nothing loose in `public/` except favicons/OG. The icons are generated from
  the brand mark by `scripts/build-icons.mjs`, run by hand and committed (the
  `subset-fonts.py` precedent): one `favicon.svg` that answers the OS colour
  scheme from inside the file, plus a flattened `favicon.ico` and
  `apple-touch-icon.png`, because iOS renders alpha as black.
- **Video:** single MP4/H.264 (no WebM), poster required (grab ~1.5 s, human-
  reviewed), `preload="none"`, IntersectionObserver play, **never bare
  `autoplay`**. Looping clips get a visible pause control (WCAG 2.2.2);
  `prefers-reduced-motion` → poster + explicit play. Own CDN behind one
  `VIDEO_BASE` constant.

## 8. Delivery platform

- **Cloudflare Pages.** Extensionless URLs native with `build.format: 'file'`
  — a fact about Pages, which maps `/x` to `x.html`; another host needs its own
  setting for it (Vercel: `cleanUrls`). `_headers` (security + immutable
  `_astro`) in repo. Old URLs 301, never 404: **redirects are content**,
  `src/content/redirects.yaml`, written to `_redirects` at build, so the change
  that renames a page carries its own redirect. `{}` is the one spelling of
  none. A file that fails to parse must not build as an empty one: the rules
  written are matched against the rules loaded.
- **Crawler files are generated, never written out**: `robots.txt`,
  `sitemap.xml` and `llms.txt` (llmstxt.org — an H1, a summary, sections of
  links) are routes reading `src/consts.ts` and the one route list. Every link
  in them is a page the build emits, none noindexed. The canonical origin they
  are built from is the host that answers 200, not one that redirects.
- Forms: Pages Function + invisible Turnstile (contact page only) + honeypot +
  time floor. **The form ships visibly disabled until the endpoint is verified
  end to end**, and that is an assertion, not a convention: 9's contract check
  fails the build if a page with no configured endpoint renders an enabled submit
  control. An unconfigured endpoint silently swallowing an enquiry is the most
  expensive failure a marketing site has, and it is the default state of every
  form nobody has verified.
- **The delivery hop is swappable.** Everything after validation sits behind a
  single `sendLead()` function boundary inside the Pages Function — email today
  (Resend), a CRM tomorrow — **and swapping it touches neither the form nor the
  page.** Keys come from env, never from the repo. The commented CRM seam ships
  in the template so the boundary is visible rather than theoretical.

## 9. Verification standard (every phase, non-negotiable)

- DevTools-Protocol rendered checks at **320/360/390/430/1024/1440, plus the
  first pixel of every declared breakpoint** (today 480/768/992/1312), read from
  the `--breakpoint-*` tokens: `scrollWidth === clientWidth` everywhere. A
  min-width layout is tightest the moment it switches on; a sweep that skips
  that pixel hands it slack no real screen gives it.
- **Labels in a row do not wrap.** A type style sets `text-wrap-style`, never
  the `text-wrap` shorthand, which resets the wrap mode and silently re-enables
  wrapping inside a `nowrap` row. A bar too full to fit then overflows, which
  the sweep sees, instead of growing a second line, which nothing does.
- Exactly one `h1`, **and it is the first heading in document order**; zero
  heading skips — automated.
- **The swept page list covers the build.** Every static page the build emits is
  in the rendered checks' page list, and every dynamic route family has at least
  one member there — one per distinct shape it renders. Pages added as content
  are each their own shape: every one is swept, read into the list from the
  content itself. A page nothing sweeps is a page nothing verifies.
- Every image: dimensions + alt; zero broken refs.
- **Visibility-filtered overflow.** The offender list must skip elements that
  fail `checkVisibility()`. A closed `<details>` keeps its last laid-out
  geometry — `getBoundingClientRect()` on its hidden children returns stale,
  overflowing rects while the document itself does not scroll — so an unfiltered
  sweep reports phantom offenders for every mobile menu on the site, and a sweep
  nobody believes is a sweep nobody reads.
- **Content fits its own box.** A word wider than its card does not scroll the
  page; it overlaps or is clipped while the document stays exactly viewport-wide.
  So every visible element whose content is wider than its box fails, unless it
  scrolls or clips by design. The one escape hatch is `data-bleed`, written in
  the markup on the element that deliberately extends past its box (a rail that
  cancels the gutter), where a reviewer reads it — the checker does not guess
  intent from geometry.
- **A region that scrolls sideways says so.** At every width, an element that
  actually scrolls horizontally carries the scroll shadow (`.scroll-x`, CSS
  alone) or is marked `data-bleed`, where a cut-off edge is the affordance.
  Touch platforms fade their scrollbars to nothing.
- **Every navigation surface leads somewhere**: the mobile menu, each desktop
  panel and the footer nav contain a link, and the mobile menu and the desktop
  bar offer the same destinations. They render one data source through different
  markup, and nothing else pairs them.
- JS census of `dist/`, each byte justified.
- **Classes and rules match, both ways.** Every class in built markup resolves
  to a rule in built CSS; and every class the built CSS targets is used by some
  shipped build's markup or set by a shipped script. Tailwind's scanner reads
  source as text, so a utility named in a comment ships its rule; residue that
  cannot be avoided is declared by exact name, and a declaration that stops
  being needed fails as stale.
- **Section components are composed from the kit** (13): an import outside
  the atoms, blocks and `astro:assets`, a `style` attribute, a `<style>` or
  a `<script>` fails by file. Any inline `style` elsewhere fails unless
  declared (4.2). Every section type's free-text fields are capped and every
  type is drawn on `/sections`. These are build contracts, not new checks,
  and each one has demonstrated its own red path like any check. Folding a
  rule into an existing check does not excuse it from failing once on
  purpose.
- **Arbitrary values are declared, used once, and never leak** (4.2), read
  from the built CSS: what compiled, not what someone typed. Undeclared,
  used twice, reading a token outside `@theme`, or declared and no longer
  compiled — each fails by name.
- **Token contrast matrix** — the contrast ratio of every text token on every
  background token in every theme (currently 3 × 3 × 2 = 18 pairs), computed
  **from the built CSS custom property values**. Any pair below 4.5:1 fails the
  run. This is what validates a client rebrand: replace the primitive ramp, run
  it, and the matrix says whether the new brand is shippable.
- **Token declaration sites**, from the same built CSS. A `var()` inside a custom
  property resolves where it is DECLARED, so a `:root` token derived from a token
  a theme remaps must be restated in that theme, or it keeps the root's value in
  every themed region; and every token a theme declares must also exist at
  `:root`, or it is undefined wherever no theme is set. The matrix resolves per
  theme and cannot see either.
- **Every build finishes without a warning or a logged error** — the styleguide
  build and both production-shaped builds. A build that exits 0 can still have
  thrown work away: the CSS minifier drops a rule it cannot parse, the glob
  loader drops a duplicate entry, the file loader logs a YAML error and carries
  on (locally, on stale cached data), and each says so only in the log. (The one
  exclusion is Node's own type-stripping notice, which is about the runtime, not
  the build.)
- `astro check` clean; axe-core (wcag2a/aa/21aa/22aa + best-practice) 0
  violations.
- **Contract assertions** against the built HTML for rules the compiler cannot
  enforce (see below). Rules about what SHIPS are asserted against the builds a
  visitor can receive — production, and production with every env-gated feature
  configured, because a feature switched on by an env var is invisible to a build
  without it:
  - every internal link resolves, and every fragment names an element on its
    target page;
  - the CSP in `_headers` matches the site **per directive, in both directions**:
    everything the build loads is admitted, and everything admitted is loaded.
    A third party is declared with every directive it needs;
  - `llms.txt` is well-formed, and every link in it is absolute on the
    canonical origin, emitted by the build, and not noindexed;
  - the sitemap lists every built page that is not noindexed (404 aside) and
    nothing else;
  - every redirect's target is built, and no source is listed twice, redirected
    onward (a chain or a loop) or a live page;
  - every behaviour module is imported by a component, or by a page that
    declares why;
  - **no comments in anything served** — markup, CSS (legal comments included),
    JS, SVG, XML, robots.txt (`#` lines), and llms.txt, which is Markdown, so
    its `#` lines are headings and its comments are `<!-- -->`. Source is commented freely; `.astro` templates use
    `{/* */}`, never `<!-- -->`, which Astro ships from inside plain elements;
  - every external `<script src>` is declared, by exact URL and with a reason,
    in the JS census. No byte budget: someone else serves it.
- **Referent assertion** before any rendered check: the port under test is
  serving this build, proven by comparison, not assumed. The served port and the
  measured URL come from one setting; each check's browser takes a free
  debugging port and a profile inside this repo, so two projects verifying at
  once cannot drive one browser.
- **Scroll reveal, pressed in four states**: scripting off, reduced motion, the
  module failing — nothing hidden in any — and a top-to-bottom read where every
  group arrives and at least one was hidden before it was reached. And on the
  built HTML, every page with a reveal group loads the module in a script that
  runs before DOMContentLoaded.
- **Every shipped build has a `404.html`, noindexed and absent from the
  sitemap.** Without it the host answers every unknown URL with the home page
  and a 200. The status itself is checked after deploy.
- **Keyboard operability**, driven with real key events: every enabled control
  reachable by Tab, every element that takes focus painting a ring that clears
  **3:1 against the ground behind it** (2.4.7, measured as 1.4.11) — an outline
  that exists is not an outline anyone can see — with at least one ring measured
  inside a dark region, and no element wearing an interactive ARIA role a native
  element already provides. axe cannot press Tab; this is the half it does not
  cover.
- **Third-party widgets fit their column**, measured in pixels on the
  configured build at every width: a frame inside a closed shadow root is
  invisible to the DOM, and Turnstile's has a 300px floor. A painted-widget
  control fails a screenshot that captured nothing.
- Lighthouse mobile, homepage + heaviest page, behind real host config:
  **100/100/100/100 is the bar**, numbers recorded.

**Two commands, two contracts.** `npm run verify` runs on every commit: it is
fast, hermetic and deterministic, and nothing environmental goes in it — an
audit that flakes inside the one command that must never be doubted teaches
people to doubt it. `npm run lighthouse` runs at every phase gate, against
`wrangler pages dev` so `_headers`, `_redirects` and the Functions are real. It
is scripted rather than performed by hand, because a gate number nobody can
reproduce is a number nobody should record.

**The harness is part of the repo.** It lives in `scripts/verify/`, versioned
alongside the code it checks, and is never a scratch script in `/tmp`. **It runs
in CI on a clean checkout** (`.github/workflows/verify.yml`, Node from `.nvmrc`):
a developer machine is not a clean room. Two more checks run there on every pull
request, because they compare the change with its base rather than with itself:
**scope** (a content change touches only content, 13) and **urls** (no URL the
base published disappears without a redirect, 8). Branch protection requires
all three.

**Every check reports its own executed count, and a pass with zero reported
checks is a failure.** A verification that cannot say how much it verified has
not verified anything.

**THE HARNESS MUST PROVE ITSELF ON THREE AXES, AND ALL THREE HAVE FAILED HERE.**
A check can be wrong in three independent ways, each silent, each producing a
green result: it can fail to **execute** (the main-module guard compared a raw
path to a percent-encoded URL, so in any directory with a space every check ran,
printed nothing and exited 0); it can execute but **count nothing** (a sweep
deleted out of `/tmp` between runs, so `grep -c` read an empty stream and reported
a clean pass over zero files); or it can execute and count correctly while
**measuring the wrong artifact** (a leaked preview daemon from another repository
held the port, and 77 page/width checks and 22 axe runs passed against somebody
else's website). Three failure modes, three proofs — **it ran, it counted, it
measured the thing under test** — and none of the three substitutes for another.
Every rule below is one of those proofs, and each has been demonstrated by
fault injection rather than asserted.

**A harness that has never failed is a harness nobody has tested.** Every check
must demonstrate its own failure mode once — fault-inject the thing it exists to
catch, watch it fail with a legible message and a non-zero exit, restore — before
that check counts as part of the pass. A check whose red path has never run is an
assertion about the harness, not about the code.

**A check must verify its referent.** Failing legibly and reporting its own count
are not enough: a check also has to establish that it is measuring the artifact
under test. **A harness that has never been proven to be measuring the artifact
under test has proven nothing.**

> **The port-4321 incident, which is why this is a rule.** A preview server left
> running by a *different repository* held the port this harness uses. Every
> browser-driven check connected to it, requested eleven URLs that do not exist
> on that site, was served that site's fallback page — one `h1`, no overflow, no
> axe violations — and reported **"77 page/width checks, 0 failures"** and
> **"22 axe runs, 0 violations"**. Both numbers were real. Both were about
> somebody else's website, and a full phase pass was recorded from them.
>
> This is the "pass over nothing" failure arriving through a door the counting
> rule does not cover: the count was not zero, it was *pointed at the wrong
> thing*. Counting how much you verified is necessary and not sufficient — you
> also have to know **what** you verified.

In practice: `scripts/verify/lib/served.mjs` fetches a page over HTTP and compares
it byte-for-byte with the file the build just wrote, before any browser check
trusts the port; and `scripts/verify/lib/preview.mjs` owns the server's whole
lifecycle — stopping a daemon the project left behind, refusing to start against a
port something else already owns, and cleaning up on normal exit, on SIGINT/SIGTERM
and on an uncaught throw. `astro preview` daemonises, so killing the spawned child
leaks the server; that leak is what created the incident above.

**A check with manual setup is a check that dies.** Anything a check needs to
run — a browser, `axe-core`, a pinned CLI — is wired so that `npm run verify`
works on a fresh clone after `npm install`. Tooling that must be fetched and
unpacked by hand before the a11y pass runs is tooling that gets skipped exactly
when it matters. `axe-core` is therefore a devDependency; devDependencies do not
ship.

**A rule that only convention enforces is a rule that will be broken.** Where a
rule is stated in this document but produces no compile error — the form ships
disabled (8), production emits no styleguide route (2.4/10) — it is asserted
against the BUILT OUTPUT in `scripts/verify/contracts.mjs`. The system's recurring
move is convention → compile error where possible, convention → assertion where
not; "documented" is the weakest of the three and is never the resting place.

Both rules are paid for. In the Outredge build, (1) a sweep script was deleted
out of `/tmp` between runs, so `grep -c` counted an empty stream and reported a
clean pass over nothing; and (2) `tsconfig.json` set `exclude` without
TypeScript's defaults — `exclude` replaces rather than extends — so
`node_modules` was type-checked, `astro check` never finished, and it had been
"passing" on partial output read from a timeout. Two green results in one
project came from a broken harness rather than from correct code. Trusting a
check means being able to show what it ran.

## 10. Process

- **Phase-gated:** 0 audit → 1 tokens/shells → 2 components/pages → 3
  content/media → 4 SEO/redirects/deploy → 5 verification. AI stops at each
  gate; only the human closes phases.
- **WORKLOG.md** append-only (decisions + reasoning, bugs + root cause,
  numbered questions). **AUDIT.md** for findings and sanctioned deviations.
- Migrations: source export is **reference, not codebase** — content, values,
  assets lift; markup, classes, JS never do.
- Fidelity rule: render identical to source **except** documented a11y fixes.
  Redesign is a separate engagement.
- **A change meant to alter nothing proves it.** A refactor, a dependency bump
  or a template upgrade runs `npm run distdiff -- <ref>` (two builds, every
  file compared by content, each differing page as a diff) and comes back
  identical; every difference a change does make is fixed or recorded.
- AI never touches DNS, dashboards, accounts, signups — named human punch-list
  items.

## 11. What this system is not

- Not a visual-editing platform. A client edits a site built on this system in
  one of two tiers, and neither changes the code-owned core:
  - **Agent editing (13), the default handoff.** The client's own Claude edits
    the content files in Editing mode, through pull requests that the scope,
    urls and verify jobs gate and a person merges. No CMS, no second runtime:
    the content files and their schemas are the editing surface.
  - **Astro + Sanity via Content Layer loaders**, for a client who needs a
    visual editor — which is exactly why 5 requires CMS-shaped collections from
    the first commit: moving a project onto that tier is a loader swap, not a
    rewrite. *(Keystatic over the same files was tested and is not in the
    system — see Open rulings, 2.)*

  Edge Builder (Next.js + Sanity) remains the heavier tier. This system is the
  performance-first, code-owned one.
- Not a generic component library. The base kit (4.1–4.3) ships in the starter;
  everything else is built when a project's content demands it. Third-party
  dependency-free components (e.g. Lumos for Astro's slider / modal / tabs) may
  slot in per-project, adapted to our tokens, under 6 and the a11y rules.

## 12. Motion

Springs are the **default character of this system**, not a special occasion.

### 12.1 Tokens

- **Durations** `--transition-duration-fast / base / slow`. (The namespace is a
  fact about Tailwind, not a preference — see the corollary rule in 2.)
- **Easings**: a standard `--ease-out`, plus **pre-generated spring easings as
  CSS `linear()`**: `--ease-spring-soft` and `--ease-spring-snappy`.
- Springs are generated at build time by `scripts/springs/` from
  stiffness/damping/mass parameters, **recorded in the script**, and the output
  is committed so a build never depends on the generator.
- Each spring ships a `cubic-bezier` fallback for engines without `linear()`; all
  that degrades is the overshoot.
- **Springs are therefore free — zero JavaScript, compositor-driven — and are the
  default**: hovers, reveals, accordion and disclosure opens all use them.

> **Two traps, both paid for, both silent.** `linear()` cannot live in `@theme`:
> `@tailwindcss/vite` runs Lightning CSS with browser targets hardcoded at Safari
> 16.4, `linear()` easing shipped in Safari 17.2, and Lightning CSS therefore
> *deletes* the declaration — the token vanishes from `dist` and `ease-spring-*`
> resolves to nothing. And the usual two-declaration fallback pattern
> (`cubic-bezier` first, `linear()` second) does not survive either: Lightning CSS
> dedupes repeated custom properties and keeps the last.
> **So:** the curves are plain custom properties in the generated file, `@theme`
> holds only `var()` pointers (which Lightning CSS cannot evaluate and therefore
> cannot reject), and the fallbacks are an `@supports not (...)` override.

### 12.2 Scroll reveals

- **Reveals are opt-in per Section** (a `reveal` prop). **Default off** — a page
  where everything animates in has no emphasis left to spend — and never on a
  page's first section, which is above the fold and usually holds the LCP
  element.
- **The group is the trigger; its direct children are what move.** `reveal`
  sets `data-reveal-group` on Section's inner container. `src/scripts/reveal.ts`
  writes each child's stagger index and sets `data-reveal="in"` on the group
  when it reaches the viewport (a group the page jumped past counts as reached).
  The motion is CSS: a keyframe animation of opacity and `translate` on the
  spring tokens, 60ms per child — an animation, not a transition, so it
  replaces no component's own transition list.
- **Hidden only under `html.js`.** The class is set by an inline script in
  `<head>`, so a page without scripting never hides anything in the first place.
- **The failsafe lives in that head script, not in the module.** The module's
  last act is `data-reveal-ready` on `<html>`; if it is missing at
  DOMContentLoaded (the module failed to load, or threw), the head script
  reveals every group. A failsafe inside the module cannot fire when the module
  is what failed. **This rests on one assumption: the module is a deferred
  script** (`type="module"` or `defer`, never `async`), which the browser
  always runs before DOMContentLoaded. Made `async`, imported dynamically or
  lazy-loaded, it would run after the failsafe and the animation would be
  silently switched off. Asserted on the built HTML (9).
- A reveal system that hides content when its script does not run is a
  content-loss bug, not an animation. **Asserted:** the reveal check (9).

### 12.3 The reduced-motion contract

Stated once, honoured globally. Under `prefers-reduced-motion`:

- reveals render their content **visible, with no animation** — never hidden:
  the reveal's hidden state is declared only under
  `prefers-reduced-motion: no-preference`, not undone by a later override;
- transitions collapse to near-instant rather than being removed, so state
  changes still read as changes;
- nothing autoplays.

**Only `transform` and `opacity` are ever animated** (the individual `translate`,
`scale` and `rotate` properties are transforms), in either mode. They are
the only properties the compositor can animate without layout or paint;
animating anything else is a performance bug with a visual symptom.

### 12.4 Motion (motion.dev) — sanctioned as an island, not a runtime

- **`motion/mini` imports only**, loaded per-page, where a design genuinely needs
  gesture-driven, interruptible, or orchestrated animation that CSS cannot
  express.
- Its real gzipped contribution is **measured and recorded at build**.
- It is **never a sitewide default**, and its use **requires a WORKLOG entry
  naming what CSS could not do**.

## 13. Agent editing

The client edits the site by asking their own Claude. **The boundary: whoever
edits composes from the system, and may extend its vocabulary but never its
foundation.** Content, pages built from existing sections, menus, pictures and
redirects are editing. A new section type, built only from the base kit and
the tokens, is extending the vocabulary. Components, tokens, styles, scripts,
schemas and the harness are the foundation, and they stay a developer's.

- **Three modes, one default.** `AGENTS.md` carries Build mode (developers),
  Section mode (a new section type, nothing else) and Editing mode (content),
  and states on one line which applies when nobody says. The template defaults
  to Build; a project handed to a client switches that line to Editing
  (README, handoff), and an agent there enters Section mode only when a request
  needs a section the site does not have. Editing and Section mode each hold
  their own rules, because an agent in either is told not to read this
  document.
- **The editing surface is content files.** Pages (`src/content/pages/`: a
  built-in `route` or a new `slug`, a hero, an ordered list of typed sections),
  shared labels and menus (`site/site.md`), items, posts, redirects, and
  pictures in named folders. Everything else is a developer change.
- **MDX is code.** An MDX entry can import any component, so the collections
  an editor works in load `.md` only; MDX collections are developer-owned.
- **Sections are a vocabulary, base + project, closed to Editing mode.** `src/schema/sections.ts`
  holds the base types every project gets — items, faq, cta, logos, prose,
  split, features, cards, stats, quote, each drawn on the example page
  `/sections` so the harness sweeps it — and a project slot for a site's own.
  There is no hero type: a page's hero is its entry's own fields. One renderer (`SectionStack`)
  switches over the union, exhaustively: a type with no branch fails
  `astro check`. Each built-in page lists the types it may use. Editing mode
  never approximates a missing type with the wrong one; it says a new section
  is needed, which is Section mode's work.
- **Section mode adds one section type and touches nothing else.** Its paths:
  - `src/components/sections/<Name>.astro`, the type's component, one file
    per type;
  - `src/schema/project-sections.ts`, the type's schema. Project types move
    out of `src/schema/sections.ts`, so that a path alone tells a project
    type from a base one;
  - `src/components/sections/ProjectSection.astro`, the project types' own
    switch, one explicit branch per type, exhaustive like `SectionStack`.
    `SectionStack` hands every project type to it and stays base;
  - the type's band on `/sections`, its fixture: realistic copy at the
    lengths the layout is drawn for;
  - and content, so the same PR can put the new section on the page that
    asked for it.

  Its documentation is the schema's field comments, the same text Editing
  mode reads. Everything else is the foundation: `src/styles/`, the atoms,
  blocks and shells, `Section`, `SectionStack`, `src/lib/`,
  `src/content.config.ts`, the base section types, scripts, config, CI and
  `package.json`.
- **A section is composed from the kit, and verify proves it** (9). A
  section component:
  - imports only what an **explicit allowlist** names: `src/components/atoms/`,
    `src/components/blocks/`, `astro:assets`, and type-only imports from
    `src/lib/` and `src/schema/`. Anything not on the list fails, including
    a folder added after the list was written. That is why it is an
    allowlist and not a denylist. It never imports `Section`, because
    `SectionStack` wraps it, and it never imports a script or a package;
  - carries no `style` attribute, no `<style>` and no `<script>`. A value
    that varies per instance is a prop mapped to literal classes (4.2);
  - takes only what the token layer and the arbitrary-value check already
    allow, so a raw colour or a one-off value does not compile or does not
    pass.

  Every section type, base and project, caps every **short field that sits
  in a fixed layout** (`CAPS` in `src/schema/fields.ts`, and `LENGTH_CAPS`
  for the few fields one layout draws tighter): headings, card and feature titles,
  button and link labels, eyebrows, captions, quote attributions. A layout is
  never handed a heading it was not drawn for. **Long text is not capped
  tightly.** Answers, bodies, ledes and the Markdown body have no cap or a
  generous ceiling, because a tight cap cuts good content rather than
  protecting a layout.
  Every picture it takes has required alt text (`picture`). Every type is
  drawn on `/sections`. A section the kit cannot build, because it needs a
  new component, a new token or a script, is a foundation change: Section
  mode stops and says what is missing.
- **The checks cover the code; a person covers the look.** A Section-mode PR
  opens as a draft. `CODEOWNERS` names the project's design owner for
  `src/components/sections/` and `src/schema/project-sections.ts`, and
  branch protection requires a code owner's review, so it merges only after
  the design owner has approved the preview. The design owner is whoever owns
  how the site looks, not necessarily a developer.
- **Layout choices are small enums over existing tokens, never values.** A
  section's band takes `theme: light | dark` (Section's own `theme`); an
  action takes `style: button | link`. Each choice maps to classes the system
  already has, so an editor gets the flexibility clients ask for with nothing
  that can drift off the scale. `space` per section was considered and not
  built: Section's rhythm is the page grammar's (4.4), and no content has
  needed it.
- **Long-form text is the page's Markdown body**, drawn where its one `prose`
  section stands, and checked against a closed list of tags and attributes
  (`PROSE_TAGS`, src/lib/site.ts): Markdown passes HTML through, and the list is
  what keeps a body from carrying an `<iframe>`, an inline style or a second
  `h1`. A body with no `prose` section, or the reverse, fails the build rather
  than dropping text.
- **Posts are a collection with pages.** One Markdown file per post:
  `/posts/<slug>` for each, and `/posts` lists them newest first. A post is a
  title, a description (50–160), a date, an optional `updated` (never before
  `date`), an optional cover, and a body under the same prose vocabulary as a
  page's. The list page is a built-in page with its own entry (`route: posts`),
  so its words are content too. A post's slug is a URL like a page's: renamed
  or removed, it carries a redirect.
- **A page is a file.** A `slug` entry becomes `/<slug>` with no code change:
  built by `[slug].astro`, in the sitemap and `llms.txt`, swept by every
  rendered check. Reserved slugs (the system's routes and root files) and
  duplicates fail the build by name.
- **The schema is the guard, and it is strict.** Unknown keys fail. Every
  short field in a fixed layout carries a length cap, set from the copy its
  layout was drawn for plus about 10%, and long text does not. A description
  is 50–160 characters, and a share picture is at least the size it is
  cropped to. A rule the schema cannot see — a picture's pixels — is checked in
  the adapter, where it can.
- **Every change is a pull request, gated three ways** (9): **scope** (three
  lanes, read from the diff: only content paths is content; content plus
  Section mode's paths is a section change, which also needs the design
  owner; anything else fails unless a developer marks it with the
  `dev-change` label, which must exist before the first PR), **urls** (a renamed or removed
  page carries its redirect), and **verify**. Branch protection requires all
  three; an editing agent never merges its own PR and never changes a check to
  make it pass.
- **Skills point, they do not restate.** One skill per kind of edit
  (`.claude/skills/`), each pointing at the schema's comments and the existing
  entries, and all ending on `AGENTS.md`'s one procedure — so a rule changes in
  one place.

## Open rulings (decide on first real need)

1. Slider/carousel policy — hand-rolled scroll-snap vs Lumos for Astro's,
   adapted.
2. Keystatic tier — **tested, not adopted** (template WORKLOG, 2026-12-10).
   `@keystatic/astro` 6 runs on Astro 7 as a dev-only integration, and
   Keystatic writes posts and items that pass the schema. But it cannot
   write a page's sections or the nav (its `blocks` and `conditional` fields
   store `{discriminant, value}`). It refuses to open an entry with a key its
   config does not declare. And its image fields own the file layout: a
   picture outside `<directory>/<slug>/` reads as empty, so a save either
   drops it or is blocked, and a save moves it to `<slug>/<field>.<ext>`.
   Adopting it means that layout for every picture in the project, plus the
   scope check and skills to match. The first client who needs a visual
   editor decides between that and the Sanity path (11).
3. Modal/dialog — native `<dialog>` first when needed.
4. Breakout width — not in the system; first project that designs one adds it as
   a Section `width` value (4.4).
