# WORKLOG

Append-only. Newest entries at the bottom.

This file is the project's memory: why something is the way it is, what broke and
why, and what is still undecided. It is not a changelog — `git log` already does
that. It exists because the reasoning behind a decision outlives the person who
made it, and because a bug fixed without its root cause recorded is a bug that
comes back wearing a different hat.

## Rules

- **Append-only.** Never edit or delete an earlier entry. A correction is a NEW
  entry that supersedes the old one, and says so. The record of having been wrong
  is part of the record.
- **Decisions carry their reasoning**, not just their outcome. "Chose X" is
  useless in six months; "chose X because Y, having measured Z" is not.
- **Bugs carry their root cause**, and the symptom that led to it.
- **Measurements are numbers**, with the conditions they were measured under.
- **Open questions are numbered** and stay numbered, so a later entry can close
  one by name.
- **Deviations from an instruction are recorded as deviations**, not quietly
  absorbed.

`AUDIT.md` is the companion file for findings and sanctioned deviations from
`ARCHITECTURE.md`. Create it when there is a first one.

---

## Template provenance

This project was created from the **outredge-system** template. The build record
for the system itself — every decision, every bug with its root cause, and the
eleven defects the harness caught before any client project existed — lives in
that repository's own WORKLOG at tag `v1.1.0`. It is worth reading once before
deviating from `ARCHITECTURE.md`.

Entries below are about **this project**.

---

## YYYY-MM-DD — Entry 0. Project start

*(Replace this. First entry records: the client, the scope, the inputs received —
brand primitives, fonts, logo, content model, domain — and anything agreed that
is not in a brief.)*

---

## 2026-10-01 — Template: TEMPLATE-NOTES section A (field report from CentiPack)

*Template work, logged here per the 2c19062 precedent: the template's tip carries
a client stub, so this entry moves to history when the template surface is next
prepared for release.*

Input: `TEMPLATE-NOTES.md`, CentiPack's field report. Treated as evidence. Every
entry was re-checked against this repo, in source AND in a fresh build, before
any change. Baseline `npm run verify`: green, 8 checks, 308 assertions — while
A1 below measured 1:1. That green is the finding section B exists to close.

**Reproduced and fixed**

- **A1 — focus ring invisible in every dark region.** Root cause: `--focus-ring`,
  `--selection-bg`, `--selection-text` are declared at `:root` as `var()` of
  tokens the theme blocks remap; a `var()` in a custom property resolves where it
  is DECLARED, so all three kept the light values. Measured before: ring
  `#1c2024` on ground `#1c2024`, 1:1, in all 6 dark regions (`/`, `/styleguide`).
  A scan of every `:root` declaration found exactly these three. Fix: restated
  in both theme blocks. After: 15.24:1 in every dark region.
- **A2 — `SectionHeader` dropped children silently.** Fix: throws at build when
  given default-slot children (not a new default slot: §4.2 defines the block as
  eyebrow + heading + lede, and a slot would grow its API). Fault-injected: a
  child passed on `/` → build exits 1 naming the header. The styleguide's
  `slot="lede"` use still builds.
- **A3 — nothing stopped an unbreakable word leaving its box.** Fix:
  `overflow-wrap: break-word` on body, `anywhere` on `code, kbd, samp`.
  Measured at 320 with a 55-char token injected: card title 277px in a 246px box
  before; 246 in 246 after, grid unchanged at 1440. A long `<code>` env var
  breaks inside its paragraph (0px spill). `hyphenate-limit-chars` deliberately
  not added (TEMPLATE-NOTES C9).
- **A4 — rotated carets overflow their box.** Wider than reported: `.faq-chevron`
  (+1–2px at all 7 widths) AND `.nav-caret` (+1–2px at 1024/1440). Fix: the
  corner moves to `::before` inside a box sized to the rotated footprint
  (s·√2 wide, s·(√2 + 0.5) tall to cover the ±25% nudge); the open/close
  transform moves with it. After: neither reports.
- **A7 — cards shipped one 800px file.** Drawn 278–393px. Fix: the adapter
  emits `srcset` (400/800/1200, clamped to the source's real width — C15) and
  `ItemCard` takes a REQUIRED `sizes` from the parent that lays it out. Every
  descriptor checked against the file with `sips`. Chosen by the browser
  (read from `currentSrc`, not `naturalWidth` — C16): 320@1x → 400w,
  320@3x → 1200w, 390@2x → 800w, 1024@1x → 400w, 1440@2x → 1200w.
  `Figure` already emitted a correct srcset and was not touched.
- **A8 — comments shipped to visitors.** 27 `<!-- -->` in source, 18 reached
  dist (C18: Astro strips some), including the paragraph explaining the contact
  form's honeypot. Fix: all 27 → `{/* */}`.

**Standing rule, from the human (2026-10-01): no comments in anything published.**
Source is commented freely; the built site carries none. Beyond A8 this meant
Tailwind's `/*! tailwindcss vX | MIT License */` banner, which its compiler
prepends unconditionally and lightningcss (Vite 8's CSS minifier) always keeps
as a legal comment, with no option. Fix: a build-only Vite hook in
`astro.config.mjs` strips `/*! */` from emitted CSS assets. Measured after, both
the styleguide build and a production build: 0 comments in HTML, SVG, XML, CSS,
JS and inline `<script>`/`<style>`. `_headers`/`_redirects` keep `#` comments —
consumed by the host, never served. Not yet enforced by a check: that is B8.

**Spec amended (§5):** the adapter's image shape is now
`{ src, srcset, width, height, alt }`, with `sizes` passed by the laying-out
parent. Taken on the human's instruction to proceed after the conflict was
raised.

**Not reproduced — no change**

- **A5 — logo shrinks in the flex row.** 112px (= `--spacing-nav-logo`) at all 7
  widths on all 3 pages. This nav has room; the flex-shrink default remains,
  latent.
- **A6 — blur scale killed by the reset.** Nothing here uses blur, and the reset
  states the trade (a utility with no token compiles to nothing; the dead-class
  check is the net). That check caught it on CentiPack: working as designed.

**Measurement traps hit while doing this — inputs for section B**

1. A ring-vs-ground reading taken against the focused element's own fill read
   7.12:1 for a ring drawn over a 1:1 band. B2 must compare against the ground
   BEHIND the outline.
2. After the fix, a real Tab onto the dark band's CTA still read 1:1. Cause:
   the button's `transition-colors` animates `outline-color` from `currentcolor`
   (its dark text), and headless reads a transition's start value (C6). Settled
   value 15.24:1, both after 1.5s and with transitions off. B2 must neutralise
   transitions before reading.
3. A spill sweep without `checkVisibility()` reported a dozen phantom offenders
   in the closed mobile menu — exactly what §9 already warns about.
4. One real spill remains, styleguide only: a `whitespace-nowrap` button row,
   +20px at 320. `overflow-wrap` cannot fix a nowrap; B3 will turn red on it.

**Environment:** `dist/` contained ten `* 2.*` files (`robots 2.txt`, eight
images, …) dated 2026-09-12 — macOS/iCloud duplicates of build output (the repo
is under `~/Documents`), which `astro build` did not clean and which would have
deployed. `dist/` deleted and rebuilt. Nothing similar in source.

`npm run verify`: PASS, 8 checks, 308 assertions.

**Open questions**

1. Stripping Tailwind's MIT banner from shipped CSS: done per the no-comments
   rule. If attribution in the served stylesheet is wanted, revert the one hook.
2. `TEMPLATE-NOTES.md` is untracked at the repo root. Committed there, it would
   land in every client project (cf. 2c19062).

---

## 2026-10-01 — Template: TEMPLATE-NOTES section B (harness holes)

*Template work; same placement note as the section A entry.*

Each new check was fault-injected before it counted: inject, watch it fail with
a legible message and exit 1, restore (diffed after every restore). Where the
injection is the section A bug the check exists for, that is said.
`npm run verify`: **PASS, 8 checks, 579 assertions** (308 before), 38s on a
clean `dist/` and `.verify/`.

**B1 — declaration sites** (`lib/contrast.mjs` `declarationSites()`, a group in
the contrast check). Root cause of the hole: `resolveColor()` resolves a var()
chain inside the theme it is asked about; the browser substitutes where the
property is declared, so the matrix modelled A1 as correct. Two assertions from
the built CSS: a `:root` token referencing a themed token is restated in every
theme; every themed token exists at `:root`. 36 assertions, 3 derived tokens.
A guard fails the group if it finds zero derived tokens (parser blind to
`:root`). Faults: A1 reverted → 3 failures naming each token; `--bg-scrim`
deleted from `:root` → "declared in dark, not at :root". Its first summary line
said "each restated" under its own failures — fixed to describe what was found.

**B2 — the ring must be VISIBLE** (keyboard check). Was: outline exists, form
controls only, pages with no enabled control skipped — so `/`, whose dark CTA
is the one place A1 showed on a real page, was never walked. Now every focus
stop on every page: `:focus-visible`, an outline, and ≥3:1 against the ground
BEHIND the outline (composited up the ancestors; colours read through a canvas
so color-mix tokens resolve to pixels). Transitions are switched off for the
walk (C6: headless reads the start value; measured 1:1 → 15.24:1 settled).
Plus: at least one ring measured inside a dark region across the run.
81 rings, 12 dark. Faults: A1 reverted → `/` CTA and 10 styleguide stops at
`#1c2024 on #1c2024 = 1:1`; PAGES cut to `/contact` → "no ring measured on a
dark ground".

**B3 — content fits its own box** (sweep). `scrollWidth > clientWidth` on
visible, non-clipping elements, deepest offender only, `checkVisibility()` with
visibility counted. First real run: one spill, the styleguide's `nowrap` button
row (+20px @320) — fixed by shortening two demo labels; buttons stay nowrap by
design. Faults: A4 reverted → chevron +2px at all 7 widths; A3 reverted with a
long title → card h3 +31px @320 / +37px @1024; control (long title, A3 fix in)
→ green. **The escape hatch failed its own test**: marking the chevron
`data-bleed` moved the report up to its `<summary>`, because the exemption only
looked at the marked element's box, not its own overflow. Fixed; re-tested both
ways (marked → green, unmarked → red).

**B4 — `slot` reserved** (contracts). Fault: `slot?: string` in Figure → red.

**B6 — internal links resolve, fragments included** (contracts), against dist/
and two production-shaped builds (`lib/builds.mjs`: `production`, and
`configured` with Cloudflare's public Turnstile TEST key). **First run found a
template bug:** the nav, footer and index page linked `/styleguide` from every
page of a production build that does not emit it (10 nav/footer links + 2 on
`/`). TEMPLATE-NOTES said those links "all exist" — true only in the styleguide
build. Fix: the route gate exposes `import.meta.env.STYLEGUIDE`;
`navigation.ts` drops unrouted links (and empty columns/groups); the index page
shows its styleguide button only when routed and points the dark CTA at Contact
otherwise; the desktop `<ul>` self-skips when empty. Faults: `/terms` in the
footer and `#moton` in the nav → red per build, per page.

**B7 — CSP matches the site, per directive, both ways** (contracts), from each
production build's `_headers`. `THIRD_PARTY` declares Turnstile and the
directives it needs. **First run: two permissions nothing used** — `img-src
data:` and `media-src https:`. Removed. Turnstile stays admitted ahead of its
env var (so the deploy that sets the key needs no `_headers` edit); a VIDEO_BASE
CDN will be demanded by direction 1 because `Clip` writes its URL into
`data-src`. Faults: Turnstile out of `frame-src` only → red, caught ONLY via the
configured build (the per-directive trap CentiPack's first version passed); out
of `script-src` → red; stale `https://api.old-crm.example` in `connect-src` → red.

**B8 — no comments in anything served** (contracts; the human's standing rule
from 2026-10-01). html/svg/xml `<!--`, inline script/style, css (legal comments
included), js, robots.txt `#`; host files skipped. Faults: `<!-- -->` inside a
plain `<div>` on `/` (C18's shipping position) plus the CSS banner hook removed
→ both reported in all three builds; a comment in an `is:inline` script → red.

**B9 — external scripts declared** (JS census `EXTERNAL`, exact URL, reason
required, no budget), looked for in all three builds. Faults: list emptied →
Turnstile UNDECLARED (in `configured` only — dist never contained it, so the old
hard-fail could not have fired either); reason blanked → red; URL changed to
`/v1/` → undeclared. **Hole found and closed on the way:** the census read inline
scripts only in dist/, so a script shipped only when configured escaped it.
Now censused across builds, deduplicated against dist/ only — dist's per-page
total is unchanged (1,714 B across 6), deliberately. Fault: an unnamed inline
script in the configured build only → UNNAMED.

**B11 — every navigation surface leads somewhere** (sweep, from the DOM, once
per page): mobile menu, each desktop panel, footer nav each contain a link;
mobile and desktop offer the same destinations (logo excluded). Faults (C22's
two shapes): mobile column links lose `href` → "reachable on desktop, missing
from the mobile menu: …" (9 hrefs); plus Contact → "mobile menu contains no
links".

**Not built, with reasons**
- **B5** (inverse and fade matrices). The template has no inverse fill beyond
  accent/accent-contrast, already in the accent group, and no fade group (that
  arrives with D3). Nothing for either matrix to compute.
- **B10** (text over a photograph). Nothing in the template sets type on an
  image, so the check would have no subject and no reachable red path on real
  content. Also: TEMPLATE-NOTES section E says the template "ships
  `--scrim-strength` and uses it" — not this repo. It has `--bg-scrim` (and a
  `bg-scrim` utility), used by nothing.

**Spec (§9)** now states: content fits its own box and `data-bleed`; navigation
surfaces; token declaration sites; the shipped-build contracts (links, CSP both
ways per directive, no comments, external scripts); keyboard rings measured at
3:1 on their ground with a dark region exercised.

**Lighthouse gate** (`npm run lighthouse`, wrangler@4, mobile, pre-CDN):
`/` 100/100/100/100; `/styleguide` 100/100/**96**/— (seo not audited, noindex).
The 96 is `font-size` (41% of styleguide text under 12px: `.sg-meta`, code).
**Not caused by this work:** the same 96 on an untouched worktree at 2c19062.
The last recorded gate (v1.1.0 era) was 100.

**Open questions**

3. `/styleguide` best-practices 96 (`font-size`). Either a commit after the last
   recorded gate made styleguide text smaller, or Lighthouse 12's floating minor
   moved/changed the audit. Fixing it means changing styleguide type sizes —
   not done without a ruling.
4. Turnstile's `connect-src` entry is the template's existing declaration,
   carried into `THIRD_PARTY`; not re-verified against Cloudflare's current CSP
   documentation in this pass.

---

## 2026-10-01 — Template: TEMPLATE-NOTES section D (promotions from CentiPack)

*Template work; same placement note as the section A entry.*

Every entry was read against §4.2/§4.5/§11 before anything was built. §11:
"Not a generic component library. The base kit ships in the starter;
everything else is built when a project's content demands it." That rules out
promoting CentiPack's components as such; those are questions, below.
CentiPack (`../centipack`) read only, never written.

`npm run verify`: **PASS, 8 checks, 609 assertions.** Lighthouse: `/`
100/100/100/100; `/styleguide` 100/100/96/— (the pre-existing `font-size`
finding, open question 3, unchanged).

**Done**

- **D1 — `slug` is a schema field.** The template had `slug: entry.id`, and
  `getItemBody()` looked entries up by id. Now `slug` is required in the schema
  (kebab-case), the adapter reads `entry.data.slug`, and `getItemBody()` finds
  by the field. Shown: with `item-one.mdx` renamed so its id is no longer its
  slug, the build passes and the styleguide still renders that item's body
  (`getEntry` by id would have thrown). `.strict()` was already in place; the
  `render()` helper is not dead here (the styleguide renders a body); the
  remote-image branch is the CMS swap's own work, not built ahead of it.
  **Trap found:** Astro's `glob()` loader reads a frontmatter `slug` AS the entry
  id, and on a duplicate it keeps one entry and DROPS the other with only a
  `[WARN]` — exit 0, one item gone. The adapter's own duplicate guard (kept, for
  CMS loaders, which pass duplicates through) never sees it. Recorded in
  README; see open question 6. The styleguide's printed copy of the adapter
  still showed `Number(image.attributes.width)` — the C15 pattern A7 removed —
  updated to match the code.
  Content-layer cache: a renamed content file failed the build until `.astro/`
  was cleared — environmental, not the change.
- **D4 — a sideways scroller says so.** `.scroll-x` in global.css: the
  four-layer scroll shadow, CSS only (taken from CentiPack's history — their tip
  replaced it with a gutter bleed, a design call of theirs). The cover ground is
  `var(--scroll-ground, var(--bg-base))` used directly in the rule, so it
  resolves per theme (C1). Enforced in the sweep: an element that actually
  scrolls horizontally must carry `background-attachment: local` or sit in
  `data-bleed`. Fault: `scroll-x` removed → the styleguide's four code samples
  fail at 320–430 (up to 637px of content in 244px). The contrast matrix also
  carries it, but measured: it fits at every width, so there it is prevention,
  not a fix.
- **D10 — icons.** The template shipped no favicon at all. `scripts/build-icons.mjs`
  (run by hand, output committed; `sharp` is Astro's own dependency) builds
  `favicon.svg` (prefers-color-scheme inside the file), `favicon.ico` (32×32,
  ICO container written by hand) and `apple-touch-icon.png` (180, inset) from
  `src/assets/brand/icon.svg` — the template's existing "O" mark, extracted from
  the Logo's last path, not a new asset — in the ink of `--gray-950`/`--gray-50`
  on `--gray-0`, read from global.css. **Bug caught in my own script:** sharp
  runs `composite` after `flatten` whatever the call order, so the first version
  shipped an alpha channel while claiming to flatten; now two passes, verified
  `hasAlpha: no`. No share image: the template has none, and `ogImage` stays a
  per-page prop. Guarded without new code: B6 checks `<link>` hrefs — fault,
  `favicon.ico` deleted → dead in all three builds.
- **D11 — one `@graph`** in BaseLayout: Organization (name, url, description,
  logo = the touch icon), WebSite (publisher, inLanguage), the page (`pageType`:
  `'WebPage' | 'ContactPage'`, isPartOf). Every value is one the site already
  states; no SearchAction. Contact passes `ContactPage`. Read in the built HTML.
- **D9** was section B.

Spec: §4.3 (structured data), §5 (slug), §7 (icons), §9 (sideways scrollers).
README: icons step, slug rule and the glob trap.

**Not done — the spec rules them out as template work** (questions, below)
- **D2 `Media`, D3 `.fade-group`, D6 `Breadcrumb`, D7 rail** — components with no
  consumer in the template. §11 says they are built when a project's content
  demands it.
- **D5 two lockups from one asset** — specific to a badge+wordmark logo; this
  template's mark has no badge, and A5 did not reproduce.
- **D8 launch gate** — no route family here to gate. The principle (a link to a
  route the build does not emit is a 404 nothing catches) is now applied to the
  styleguide route and enforced by B6.

**Found outside section D — NOT fixed, awaiting a ruling**

The custom select's popup is INVISIBLE in current Chrome. `global.css` styles
`select::picker(select)` with `opacity: 0` and reveals it in
`select::picker(select):popover-open`. Lightning CSS rejects that selector
("Invalid pseudo class after pseudo element") and drops the rule: the build
warns on every run, and `popover-open` appears 0 times in the built CSS.
Measured in Chrome 154 on `/styleguide`: Space opens the select (`:open` true),
and 1.2s later the picker's computed opacity is `0`; screenshot shows no list.
Every native select on every site built from the template. The likely fix is
`select:open::picker(select)` — not applied, because it is outside this phase.
No check caught it because nothing opens a select, and the build's CSS warnings
are printed and never read.

**Open questions**

5. Fix the invisible select popup now (above)? And make the harness fail on
   build warnings — the CSS minifier dropping a rule and the glob loader dropping
   a duplicate entry both arrive only as `[WARN]` lines on a green build.
6. The glob duplicate-slug drop, specifically — covered by question 5's check
   if taken; otherwise it stays a documented trap.
7. D2/D3/D6/D7: leave them in CentiPack (my reading of §11), or keep them
   somewhere as reference recipes outside the shipped kit?

---

## 2026-10-01 — Template: open questions 1, 3, 4, 5, 6, 7 closed

*Template work; same placement note as the section A entry.* The human approved
the recommendations at the section D gate ("all good, continue").

**Q5 — the invisible select popup: fixed.** `.select-wrap select::picker(select):popover-open`
→ `.select-wrap select:open::picker(select)`. Root cause: only user-action
pseudo-classes may follow a pseudo-element, so Lightning CSS dropped the rule,
leaving the popup at its base `opacity: 0`. Measured in Chrome 154 after: Space
opens the select, picker opacity `1`, and the list is drawn (screenshot). The
`@starting-style` entry state ships with it.

**Q5/Q6 — new check, `build warnings`** (run.mjs, `lib/builds.mjs`): the
styleguide, production and configured builds must print no warnings. Excluded:
Node 24's type-stripping ExperimentalWarning and its hint line — the runtime
announcing a Node feature because astro.config.mjs imports a .ts file, not the
build. Fault (both at once): old picker selector + a duplicate slug → 9
failures across the three builds, exit 1. The first report printed the CSS
code frame's context lines rather than the offending selector, and its
look-ahead attached the CSS caret message to the glob warning; both fixed, so
it now reads `… select::picker(select):popover-open { — Invalid pseudo class
after pseudo element …` and names the two files sharing a slug. Note: Astro keeps
a content store in `node_modules/.astro` as well as `.astro/`; a stale one
replayed the duplicate-slug warning after the fault was reverted. Clearing both
cleared it.

**Q3 — `/styleguide` best-practices 96: a regression, fixed.** Not Lighthouse
drift: bisected with today's Lighthouse — 714e0da (where 100 was recorded) 100,
12f3a2a 100, **aa79517 "Form atoms" 96**. That commit shrank nothing; it added
enough 0.72rem (11.52px) annotation that more than 40% of the page's text fell
under 12px, Lighthouse's legibility line. The styleguide's own chrome used nine
hardcoded sizes from 0.6rem to 0.72rem, all below the system's smallest type
token (`--text-eyebrow`, 12px minimum). All nine now use `--sg-small: 0.75rem`
— the floor, not the least change that clears 40%. Sweep: no spills at the new
size. **Lighthouse now: `/` 100/100/100/100, `/styleguide` 100/100/100/—.**

**Q4 — Turnstile's CSP: corrected.** Cloudflare's Turnstile CSP reference:
`script-src` and `frame-src` on challenges.cloudflare.com; `connect-src` only
`'self'`, and only for pre-clearance. The template admitted `connect-src
https://challenges.cloudflare.com`, and `THIRD_PARTY` (section B) had copied
that assumption, which is why B7 passed it. Correcting the declaration alone
turned B7 red on the shipped header ("connect-src admits … no build loads
anything there"); removing it from `_headers` turned it green.

**Q1 — Tailwind's licence banner** stays stripped. **Q7 — D2/D3/D6/D7** stay in
CentiPack (§11). **Q2 — `TEMPLATE-NOTES.md`** is still untracked at the root,
which is the human's to place.

`npm run verify`: **PASS, 9 checks, 610 assertions.** Spec §9: build warnings.

---

## 2026-12-09 — Template: CentiPack backport, Phase 0 (triage)

*Template work; same placement note as the 2026-10-01 entries.* Brief:
`../centipack/BACKPORT-BRIEF.md`; list: `../centipack/TEMPLATE-NOTES.md`
(sections A–F, ids cited below). `../centipack` read only — files and git, no
npm scripts. Nothing in this repo changed during Phase 0; this entry was written
at the start of Phase 1, on the human's ruling (Q16 below).

**Baseline** `npm run verify`: **PASS, 9 checks, 610 assertions** — the count
the last entry recorded. Node v24.0.2, macOS.

**The finding.** This template absorbed the notes' first two rounds on
2026-10-01 (`0f8325c`): A1–A8, B1–B11, D1–D11. The work left is the third round
(A9–A12, B12–B16, C23–C37, D12–D17) and section F.

**Triage**

- *Already done (0f8325c):* A1, A2, A3, A4, A7, A8; B1, B2, B3, B4, B6, B7, B8,
  B9, B11; D1, D4, D9, D10, D11.
- *Apply:* A9 (`--spacing-section-nav` still adds the nav height to a sticky
  nav), A10 (no 404 page), A11 (reveal contract: one delay per element, nothing
  targets `data-reveal-group`, nothing sets `.js`), A12 (no `@types/node`, no
  `.nvmrc`); B12, B13, B14, B15, B16; D17; F3, F5–F9, F11.
- *Partly done:* F10 — Nav and FormField import their own scripts; `Clip`
  imports nothing, so `clips.ts` ships on no page and a `<Clip>` renders without
  its behaviour.
- *Not applicable:* A5 (did not reproduce, 2026-10-01; one-line insurance ruled
  in anyway, Q15), A6 (ruled 2026-10-01), B5 (no inverse fill or fade group),
  B10 (no type over an image), D2/D3/D5/D6/D7/D8 (ruled 2026-10-01, §11), D12
  (no whole-card link in the template: no subject, no reachable red path), D16
  (no content-facing icon list).
- *Ruled at Gate 0:* D13 + A11, D14, D15/F4, F1, F2 — see rulings.

**Environment trap, recorded because it hides A12:** this machine has
`~/node_modules/@types/node`. TypeScript loads `@types` from every ancestor
directory, so `astro check` passes here without the dependency. A12's red path
must run from a clone outside the home folder.

**Correction to TEMPLATE-NOTES section E** (ruled to be recorded, Q16): its
claim that the template "ships `--scrim-strength` and uses it" is wrong for this
template. It has `--bg-scrim` (and a `bg-scrim` utility), used by nothing — as
the 2026-10-01 section B entry also found.

**Spec conflicts found:** §4.4 "fixed nav" (A9); §12.2/§6 describe a reveal
system that does not exist (A11); §11 "not a visual-editing platform" and "not a
generic component library" vs the F layer; §4.5 MDX vs F2; open ruling 1
(slider) vs D14; `AGENTS.md` "points at the rules" vs F1.

**Open questions 8–18 and the human's rulings (Gate 0 closed, 2026-12-09)**

8. `@types/node` — ruled in.
9. Node version — 24 (current LTS): `.nvmrc` = 24, `@types/node@24`.
10. Reveals — promote the group reveal: the group triggers, its children
    animate, the hidden state under `html.js`, the failsafe in the inline head
    script, not the module. With the reveal check. No per-line splitting, no
    Lenis. A11 and D13 land together in Phase 1; §12.2/§6 diff at Gate 1.
11. Carousel — not in the template. Open ruling 1 stays open; D14 is "build on
    demand".
12. Default mode — Build mode. `AGENTS.md` carries both, Build first; README's
    handoff checklist switches a client project to Editing mode; the "points at
    the rules" line is amended so holding Editing mode's rules is explicit.
13. Base sections — the minimal set from blocks the template already has. F12's
    fuller set stays a proposal.
14. MDX — client-editable collections are `.md` only; MDX stays for
    developer-owned collections; `edit-scope.mjs` fails an `.mdx` under an
    editable path, red path shown.
15. A5 — `flex: none` on the logo link, with a one-line comment.
16. This entry, first thing in Phase 1, with the section E correction.
17. Redirect examples move into the redirects content file as comments.
18. Spec diffs at the gate whose work they describe: §4.4 and §12.2/§6 at
    Gate 1; §11 and the new "Agent editing" section at Gate 3.

Spec conflict 3 (§11): amend, don't avoid — the agent-editing layer is a
deliberate new tier (content edited through PRs by the client's own Claude,
which composes from the system and never extends it); F4's base set is
justified by that tier. Conflict 4 resolved by 14; conflict 6 by 12. Trap homes
and phase order approved as proposed.

**Phase 1 order:** A12 → B16 → A10 → A9 → A11+D13 → A5 → B15 → B13 → B12 → B14.

---

## 2026-12-09 — Template: CentiPack backport, Phase 1 (bugs and harness)

*Template work; same placement note as the 2026-10-01 entries.* Order as ruled
at Gate 0. Every new check fault-injected red before it counted; each fault
reverted and the file compared byte-for-byte with its saved copy.

**A12 — `@types/node`; Node pinned.** `.nvmrc` = `24`; `@types/node@^24.19.4`
as a devDependency (ruled in, Q8/Q9). Reproduced from a copy of the repo
outside the home folder (this machine's `~/node_modules/@types/node` hides it
everywhere under `~`): `astro.config.mjs:23:19 — error ts(2591): Cannot find
name 'process'`, 1 error, exit 1. Same copy after the fix: 0 errors, exit 0.
`npm audit` reports 9 vulnerabilities (3 moderate, 6 high) in the existing tree;
not introduced by a types-only package, not investigated here.

**B16 — CI.** `.github/workflows/verify.yml`: one job, `verify`, ubuntu-24.04,
checkout/setup-node v5, Node from `.nvmrc`, `npm ci`, the AppArmor sysctl for
Chrome's sandbox, `npm run verify`. The `scope` and `urls` jobs arrive with F2/F8
in Phase 3. **Not run:** nothing here can trigger GitHub Actions; its first run
is the first push, which is the human's. Human setup: Actions on, branch
protection requiring `verify` (README §9).

**A10 — 404.** `src/pages/404.astro`, noindexed. Contract `404 page ships`:
every shipped build has `404.html`, it says noindex, the sitemap omits it.
Faults: page removed → 3 failures ("no 404.html — Cloudflare Pages will answer
every unknown URL with the home page and a 200"); `noindex` dropped → 3; the
sitemap's `404` filter removed → 3. The status itself is post-deploy: README §9
now says `curl -sI <origin>/no-such-page` must answer 404.

**A9 — page-top step.** **Not latent here, contrary to the notes:** `/` and
`/contact` both use `spaceTop="nav"`. Measured padding-top of the first
section, before → after: 128 → 64px at 320, 144 → 80px at 1440; every first
heading 64px higher. Token is now `var(--spacing-section-md)`; the styleguide's
description and the anchor-offset comment no longer say "fixed nav". Spec §4.4
diff at Gate 1, not applied.

**A11 + D13 — scroll reveal, wired.** Shape as ruled (Q10): the group triggers,
its direct children move, the hidden state is under `html.js`, and the failsafe
is in the inline head script. Pieces: `src/scripts/reveal.ts` (292 B gzipped),
the head script in BaseLayout (217 B gzipped, every page), the CSS in global.css
§8, `RevealScript.astro`, the `reveal contract` check, a settle step in axe and
the keyboard walk. Opted in: `/`'s card section and CTA band, the styleguide's
motion section. Hero sections excluded.

Decisions, with reasons:
1. **Failsafe at DOMContentLoaded, keyed on a readiness attribute**, not a
   timer. A deferred module always runs before DOMContentLoaded; its last line
   sets `data-reveal-ready`. Missing then means it failed or threw, so the head
   script reveals every group. No timer, so it cannot fire on a working page
   (C28's "reveal everything after 3s" disabled the feature below the fold).
   CentiPack's commit message for this ("there is no path where failing to
   load loses a word") was wrong; D13's caveat is right, and the check's
   state 3 is the proof.
2. **A keyframe animation, not a transition.** A transition is a shorthand: on
   a child it replaces the child's own transition list (CentiPack lost button
   hover easing that way). And in `@layer components` it loses to any Tailwind
   `transition-*` utility on the child, which would then pop in. An animation
   collides with neither. Animated: opacity and `translate`, which composes
   with a child's own `transform`.
3. **Reduced motion never hides**: the hidden rule is declared only inside
   `prefers-reduced-motion: no-preference`, replacing the old `!important`
   override.
4. **Loaded only where used** (§6): Section renders `<RevealScript />` behind
   its `reveal` prop. An Astro `<script>` directly in Section would ship on
   every page. Verified in the build: the module is on `/` and `/styleguide`
   only, the head script on all four.
5. **C28's margin**: `rootMargin: '9999px 0px -12% 0px'`, so a group the page
   jumped past is revealed.
6. **axe and keyboard drop `html.js`** before measuring, so they read the
   settled page, not a mid-fade one. This is not a weakening: the hidden states
   are the reveal check's job, and it presses them all.

The check, at 390×640 so later groups start below the fold. It presses four
states: scripting off, reduced motion, module failing (IntersectionObserver
stubbed out, so the module throws), and a top-to-bottom read. It also asserts at
least one group was hidden before it was reached. Faults, each exit 1 with its
own message:
- `html.js` guard removed → "CONTENT HIDDEN WITHOUT JAVASCRIPT" (`/`,
  `/styleguide`);
- head failsafe disabled → "CONTENT LOST WHEN THE REVEAL MODULE FAILS";
- reduced-motion gate removed → "CONTENT HIDDEN UNDER REDUCED MOTION";
- module never marks `in` → "REVEAL NEVER ARRIVED", 0 of 2 / 0 of 1;
- hidden rule deleted (feature gone) → "NOTHING WAS EVER HIDDEN". Without
  this assertion the first three states would pass with the feature deleted.

**A5 — logo.** `flex-none` on the logo link, comment beside it (Q15).

**B15 — Chrome ports and profiles.** `connect(name)` launches Chrome on
`--remote-debugging-port=0` and reads the port it took from `DevToolsActivePort`
in its profile. The profile is `.verify/chrome/<name>` inside this repo, wiped
first. No fixed port (was 9400/9401/9402) and no `/tmp/<name>` shared across
checkouts. `eval()` now fails naming the check, the page and the cause.
Demonstrated: a probe that throws → `verify(evalguard-demo) on
http://localhost:4321/contact: page threw — TypeError: …`; a call CDP rejects →
`… CDP refused Runtime.evaluate — Invalid parameters`. Was `Cannot read
properties of undefined`. Concurrency: two full `npm run verify` runs at once,
this repo on 4321 and a copy on `PORT=4331`: both PASS, 10 checks, 720
assertions each.

**B13 — one PORT.** `PORT` and `BASE` are both in `lib/cdp.mjs`; run.mjs
imports PORT. The `BASE` env override is gone: two settings for one fact is the
bug. Red path, with builds made to differ (the copy's `/` title changed) and
this repo's build held on 4321: copy with the fix, `PORT=4331` → measures 4331,
sweep PASS. Copy with the old BASE line → measures 4321, and the referent guard
stops the run ("IS NOT SERVING dist/ … actually served: outredge-system — the
Astro starter").

**B12 — the first heading is the h1** (sweep). Fault: an `sr-only` h2 in the
nav → 28 failures, "first heading is not the h1: h2 "Site menu" comes before
it", every page × width.

**B14 — page coverage** (contract `swept pages cover the build`): every static
page in dist/ is in PAGES, every dynamic route family has a member there, and
every PAGES entry is built. `/404` added to PAGES. Faults: `/404` dropped →
"/404 is built (src/pages/404.astro) and nothing sweeps it"; a two-page
`demo/[name].astro` → "builds 2 page(s) (/demo/one, /demo/two) and PAGES names
none"; `/gone` in PAGES → "which dist/ does not emit". Section-type coverage
waits for F4 (Phase 3), when section types exist.

**README:** verify table, Node/CI/PORT notes, step 7 (coverage, reveal), step 9
(post-deploy 404 check, GitHub setup), repo map.

**Spec:** §2.1, §4.4, §6, §9, §12.2, §12.3 diff prepared for Gate 1, NOT
applied (brief: apply only on a ruling).

**Measured:** `npm run verify` **PASS, 10 checks, 720 assertions** (was 9/610).
Census: 3,513 B gzipped across all pages' scripts; no page carries more than the
head script (217 B) + reveal (292 B) above its old load. Lighthouse (wrangler@4,
mobile, pre-CDN): `/` 100/100/100/100, `/styleguide` 100/100/100/—.

**Open questions**

19. Apply the Gate 1 spec diff as drafted?
20. CI's first run happens on the first push. Nothing here can show the workflow
    green; until it has run once, B16 is written, not verified.
21. `npm audit`: 9 existing vulnerabilities (3 moderate, 6 high). Look at them
    now, or leave them as a separate task?

---

## 2026-12-09 — Template: CentiPack backport, Gate 1 review

*Template work; same placement note as the 2026-10-01 entries.* The human
approved Gate 1 with two changes and three rulings.

**1. The head failsafe's loading assumption, stated and asserted.** The
failsafe is correct only while `reveal.ts` is a deferred script (`type="module"`
or `defer`, no `async`), which the browser runs before DOMContentLoaded. Loaded
`async`, imported dynamically or lazy-loaded, the module would run after the
failsafe, and every reveal would be switched off with nothing looking broken.
Now written in §12.2, and beside the head script, `RevealScript.astro` and the
module. New contract `reveal runs before DOMContentLoaded`: every built page
with a `data-reveal-group` element must load the module (found by
`--reveal-index`) in a deferred script, inline or by src, across all three
builds.

- **First run failed on its own probe:** 6 false failures. The head
  failsafe's selector string contains `data-reveal-group`, so every page looked
  like it had a group. It now matches the attribute on an element. Green: 4
  pages (`/` and `/styleguide` in dist, `/` in production and configured).
- Faults, each exit 1:
  - `import('../scripts/reveal')` → "looks dynamically imported";
  - an inline `type="module" async` stand-in → "loaded `async`";
  - Section not rendering `<RevealScript />` → "has a data-reveal-group and no
    reveal module".

**2. B14: the contract already matched the spec.** My Gate 1 report described
it loosely. As written it requires every static route in `PAGES`, and one member
of each dynamic family, not all of them. Shown: a two-page `demo/[name].astro`
with only `/demo/one` in PAGES → green ("6 page(s) emitted, 5 swept; 1 dynamic
route family"). The "one per distinct shape" half is the list's judgment,
recorded in the PAGES comment; no build can tell shapes apart.

**19 — spec diff applied** as drafted, plus the loading-assumption text in §12.2
and its assertion in §9.

**20 — commits** on `phase-1-bugs-harness`, not pushed. The human pushes and
opens the PR, which is CI's first run. Human setup, in README §9: Actions
enabled; branch protection on `main` requiring `verify`.

**21 — `npm audit`, recorded and left alone** (separate dependency task, no
upgrades in this phase). 9 findings: 3 moderate, 6 high.

| package | severity | how it arrives | ships to visitors? |
| --- | --- | --- | --- |
| astro ≤7.4.6 | moderate | direct | no |
| zod <4.6.6 | high | direct (content schemas) | no |
| devalue ≤5.9.2 | high | astro | no |
| sharp <0.35.5 (librsvg) | high | astro (image pipeline, `build-icons.mjs`) | no |
| smol-toml ≤1.8.0 | moderate | astro, @astrojs/mdx | no |
| undici 8.0.0–8.12.1 | high | astro → unifont | no |
| vite 8.3.0–8.3.2 (launch-editor) | high | astro, @tailwindcss/vite | no; dev server only |
| source-map-js 1.0.0–1.2.1 | high | @tailwindcss/vite, vite | no |
| fast-uri 3.0.0–3.1.8 | moderate | @astrojs/check → yaml-language-server | no; type-check only |

"Ships to visitors" means code that runs on the site. No browser script in
`src/scripts/` and nothing in `functions/api/contact.ts` imports an npm package,
so all nine run at build or dev time only. Two still matter there. The astro
advisories concern rendered output (attribute injection through dynamic tag
names; CSS injection in View Transitions). The only dynamic tag here is
Section's, from a closed union, and View Transitions are not used. sharp
processes images at build, so a hostile image in content is the exposure.

22. **Open: dependency task.** Upgrade astro (and its transitive set), zod and
    the Tailwind/Vite pair; re-run verify and Lighthouse; record before/after.

## 2026-12-09 — Template: CentiPack backport, PR and branch protection

**Pushed and PR opened, at the human's instruction.** `phase-1-bugs-harness`
pushed; PR #1 opened against `main` in the human's browser (no `gh` CLI on this
machine).

**CI's first run: green.** Run 48356083770 on PR #1: job 1m36s, of which
`npm run verify` 73s. This is the first time the workflow ran on GitHub's runner
(ubuntu-24.04, Chrome at `/usr/bin/google-chrome`, AppArmor sysctl).

**Deviation: GitHub settings changed by the agent.** The brief puts GitHub
settings out of scope as a human setup step (README §9). The human told the
agent to do it ("do it"), and the agent did, in the human's signed-in browser.
GitHub asked for a two-factor confirmation before saving; the human entered it.
The rule, exactly:

- Branch name pattern `main`.
- Require status checks to pass before merging: on, with `verify` (GitHub
  Actions) required.
- Require branches to be up to date: off. Everything else off. Force pushes and
  deletions not allowed (GitHub's defaults).

Consequence: this entry, and anything else that lands on `main` from now on,
needs a PR with a green `verify`. README §9 still lists the step for projects
copied from the template, where a human does it.

---

## 2026-12-09 — Template: CentiPack backport, Phase 2 (promote D, record C)

*Template work; same placement note as the 2026-10-01 entries.* Started on the
human's go ("we need to accomplish entire thing"), read as Phase 1 closed and
Phase 2 begun; stopping at Gate 2 as the brief and AGENTS.md require. Scope as
ruled at Gate 0: D17 (D13 landed with A11 in Phase 1; D14 is build-on-demand;
D15 goes with F4 in Phase 3), and every C trap in the home Gate 0 approved.
Baseline: the Gate 1 tree, last verified PASS, 10 checks, 724 assertions, and
green on CI (run 48356083770); not re-run before starting.

**D17 — `llms.txt`, generated.** `src/pages/llms.txt.ts`: `# SITE.name`,
`> SITE.description`, then `## Pages`. Rebased on this template's content model,
which has no page metadata yet (titles live in each page; F5 makes pages content
in Phase 3, and llms.txt moves onto it then):
- The page list is the sitemap's, moved into `src/lib/routes.ts`
  (`indexedPaths`) so the two cannot disagree. The sitemap now imports it;
  `sitemap.xml` byte-identical before and after.
- A page's name and note come from the site's link lists (nav, then footer), the
  label a visitor clicks; a page in neither is named by its path.
- Items have no URLs, so they are left out (the notes' rule); the PROJECT note
  shows how a routed collection adds its own section.
- Stripped from CentiPack's: the catalogue sections, `SITE.email`, the
  hand-typed "Company" lines of its first version.

Contract `llms.txt resolves`, per shipped build: the file exists; one H1 on line
1; a `> ` summary before the first section; every line after it a `## ` heading
or a `- [name](url): note` entry; at least one link; every link absolute on the
canonical origin, emitted by the build, and not noindexed. Red paths, each
injected in source, built, run, reverted and compared byte-for-byte, each exit 1:
- route removed → "no llms.txt — restore src/pages/llms.txt.ts" (3 builds);
- link to `/gone` → "links https://example.com/gone, which this build does not
  emit";
- relative links → "every link is absolute on the canonical origin";
- link to `/404` → "which is noindexed — the index contradicts the page";
- blockquote dropped → "no "> summary" blockquote before its first section";
- `* [` entries → "line 7 is not "## Section" or "- [name](url): note"" plus
  "links nothing";
- H1 dropped → "must open with its one H1";
- `<!-- … -->` added → caught by the comment contract (below).

One fault did NOT go red, and the reason is a finding: dropping the noindex
filter from `routes.ts` stays green, because the template's only noindexed route
is the styleguide, which is injected by the integration and never in the page
glob. The filter has nothing to remove in the template; the contract's noindex
branch is proven by the `/404` link instead.

**The comment contract: `llms.txt` read as Markdown.** The rule flagged every
`#` line in a `.txt` as a comment, so it failed the new file's headings in all
three builds ("llms.txt ships 2 comment(s) — "# outredge-system…", "## Pages…"").
The rule was wrong for this file, not the file: llms.txt is Markdown served as
`.txt`, where `#` is a heading and a comment is `<!-- -->`. Changed for
`llms.txt` and `llms-full.txt` only, to the markup rule. Not a weakening: it now
checks the comment syntax the format has. Red both ways: `<!-- … -->` in
llms.txt → "llms.txt ships 1 comment(s)" (3 builds, exit 1); `# crawl policy`
in robots.txt → "robots.txt ships 1 comment(s)" (3 builds, exit 1).

**C — the traps.** Homes as approved at Gate 0, with these findings:
- *New comments beside code:* C2 (global.css header), C4 (§5: no variants),
  C6 (keyboard.mjs), C12 and C25 (cdp.mjs `eval()`), C16 (sweep.mjs), C17
  (served.mjs), C20 (global.css §9 and contact.astro, with the fix below), C21
  (run.mjs), C22 (navigation.ts), C28 (reveal.ts: watch the content; no timer),
  C30 (ItemCard), C31 (consts.ts, README step 1), C32 (content.config.ts,
  items.ts, README step 6, with the fix below), C35 (astro.config.mjs).
- *README:* C13 in step 10 (a person looks at every image).
- *`TRAPS.md`:* C7, C8, C11, C14, C19, C23, C24, C26, C27, C29 in full; C33,
  C36, C37 there until their code exists (F8, F5, F3 in Phase 3), then beside
  it; and an index of where every other trap lives, so the code's "TEMPLATE-NOTES
  Cn" citations resolve inside this repo.
- *Already homed, confirmed:* C1, C3, C5, C9, C10, C10a, C15, C17 (preview.mjs),
  C18, C34 (contracts.mjs).
- *Correction to my Gate 0 report:* it listed C16 as already in a sweep.mjs
  comment. It was not; it is now.
- *Checked before writing, not copied:* C4 — a probe page with `md:text-h5` and
  a control `md:text-primary`: 0 rules vs 1. C32 — see below. C6's "every hover
  rule has a focus-visible twin" is not true here (cards and the logo strip hover
  unfocusably), so the comment says what to do, not that it is done. C30 is
  reworded for this template, where `class` goes to the article and nothing can
  reach the img.

**Deviation: C32 fixed, not only recorded.** Gate 0 gave C32 a comment. Probed
first: a file assigning `getCollection('items')[0].data`, `.data.title` and a
`CollectionEntry<'items'>`'s `data.title` to `number` type-checks clean; a
control error beside them fails. So the adapter's annotations checked nothing.
Cause, as far as it goes: Astro infers through `astro/zod`, the schema is built
with `zod`. Applied the notes' own fix: `itemSchema` is a named factory,
`ItemData = z.infer<…>` is exported beside it, and `items.ts` reads entries as
`ItemEntry` (`CollectionEntry` with `data: ItemData`). Red path: the same two
wrong reads inside `toView` → 2 errors, exit 1 (`title` as number, `cover.width`
as string). Reverted.

**Deviation: a template bug found while homing C20, fixed.** The contact column
is 280px on a 320px phone; Turnstile's frame has a 300px floor. Measured on the
configured build with Cloudflare's public test key: the frame overran the column
by 20px, through the site margin, flush with the screen edge (screenshot). The
page did not scroll only because the margin absorbed it exactly. The frame sits
in a CLOSED SHADOW ROOT: the DOM reports its host at 280px, so no DOM-based check
— the sweep's overflow assertions included — can see this; only pixels did.
Fix as CentiPack's (`.turnstile-fit`: container query, `zoom: 0.75` under 300px,
reasons in the comment). After: zoom 0.75 at 320 only, frame inside the column,
widget 72 → 54px tall; 360–1440 unchanged (zoom 1). Built CSS +53 B gzipped
(8,626 → 8,679), all of it this rule.

**Caught in dist, not by any check:** the C22 comment first named the two
classes the nav fix used, and the Tailwind scanner — which reads comments as
source (C5) — generated a `.-my-xs` rule nothing used. Found by diffing the
built CSS against the Gate 1 build; reworded to describe, not name. The
dead-class check asks whether every class in the HTML has a rule, not whether
every rule has a class, so it cannot see this.

**Built output read** (styleguide build, production, configured): the file list
gains `llms.txt` and nothing else; the HTML of `/`, `/contact`, `/404` and
`/styleguide` is identical to the Gate 1 build apart from the CSS hash, so no
comment added in this phase shipped; `sitemap.xml` identical; production's
`llms.txt` lists Home and Contact on `https://example.com`; the configured
contact page has the `.turnstile-fit` wrapper; the built CSS has the container
rule (Lightning CSS writes it `@container not (width>=300px)`).

**Spec:** §5 (adapter typed through the schema; one route list), §8 (`file`
format is a host fact; crawler files generated), §9 (llms.txt contract; the
comment rule per format). Diff at Gate 2, NOT applied.

**Measured:** `npm run verify` **PASS, 10 checks, 751 assertions**
(was 724).

**Open questions**

23. Apply the Gate 2 spec diff?
24. Turnstile's overrun is invisible to every DOM check (closed shadow root),
    and the sweep does not walk the configured build at all. A pixel check on
    the configured `/contact` at 320 would need the live widget (network in CI)
    and a screenshot comparison. Worth it, or does the CSS rule plus its comment
    stand alone?
25. Nothing checks for CSS rules no shipped class uses (the reverse of the
    dead-class check); a comment naming a class is enough to ship one. A
    reverse check would have to allow the styleguide-only and env-gated classes.
    Add it, or leave dist diffs to catch it?
26. `startPreview({ dist })` uses `dist` only for the referent comparison;
    `astro preview` always serves `dist/`. Harmless today (every caller passes
    `dist`), and the guard stops a mismatched run, as it did on this phase's
    first probe. Drop the parameter, or make it serve what it names?

---

## 2026-12-09 — Template: CentiPack backport, Gate 2 review

Human's ruling: "yes to all, continue". Read as: 23 apply the spec diff; 24 add
the Turnstile pixel check; 25 add the reverse dead-class check; 26 make
`startPreview` serve what it names (the option that 24 also needs); Phase 2
committed on its own branch off `phase-1-bugs-harness`, in logical commits; then
Phase 3.

**23 — spec diff applied** as drafted (§5, §8, §9). The two checks below are
not in it; their spec text is drafted for Gate 3.

**26 — `startPreview({ port, dist })` serves `dist`.** It now passes
`--outDir dist` to `astro preview` (probed first: served the configured build,
20,125 B on `/`, equal to its file). Before, the parameter steered only the
referent comparison, which then stopped the run — the guard working, the helper
lying.

**24 — check `Turnstile fit`.** After the dist/ checks, verify stops that
preview and serves the configured build on the same port (one preview at a
time: C17). Per §9 width: load `/contact`, wait for the widget's token (20s),
scroll the widget into view instantly, screenshot the gutters left and right
of its column across its band, and require every pixel to be the ground's
colour (±8 per channel). Needs the network; a widget that never renders FAILS.
Red paths, each exit 1:
- zoom rule disabled → "TURNSTILE OVERRUNS ITS COLUMN — /contact at 320: 512
  pixel(s) in the right gutter are not the ground" (320 only: the one width
  where the column is under 300px);
- script URL broken → "Turnstile never rendered in 20s" at every width;
- wrapper removed → "no .turnstile-fit in the configured build".

**The first draft of this check was blind, and its red path is how that was
found.** With the zoom fault in place it went green: the widget sits below the
fold, and a screenshot clip below the fold comes back without the cross-origin
frame painted, so both gutters were blank. Fixed with the instant scroll and a
CONTROL: the column's own band must have ≥5% of its pixels off the ground, or
the run fails "the widget is not in the screenshot … a gutter measured beside
nothing passes for nothing". Red: scroll removed → that message at every width.
Without the control, the gutter assertion is unfalsifiable by construction.

**25 — check `unused rules`.** Every class the built CSS targets must be used:
in a class attribute in any shipped build, or set by a shipped script's
`classList` call with a literal. Prototyped first: 44 classes targeted and
unused. Traced each to its source:
- **13 came from the repo's documentation and harness**, which Tailwind's
  scanner reads as text (`p-[13px]`, `max-lg:grid-cols-6`, `fill-current`,
  `bg-scrim`, `@container`, …). Fixed at the cause: `@source not` for the root
  `*.md` files and `scripts/`. Built CSS 8,679 → 8,328 B gzipped, the same in
  production (the scanner also reads the styleguide, so production carries its
  classes — unchanged here, noted).
- **30 are declared by exact name, in four groups with reasons**: Clip's classes
  (on no page; F10 in Phase 3), Section's unused spacing values, class names the
  styleguide and component comments must quote, and plain English words in
  prose that are utility names (`filter`, `inline`, `fixed`, …). No patterns, so
  anything new fails, and a declaration that becomes used or untargeted fails as
  STALE: the list can only shrink.
- `js` is found as a runtime class (the head script's `classList.add`).

Red paths, each exit 1: the C22 comment naming its classes in backticks →
"UNUSED RULE ".-my-xs"" (the incident itself); `flex` added to a declaration →
"STALE DECLARATION ".flex" — now used"; the docs exclusion removed → 15 unused
rules. Noted: the same comment with the names in parentheses generates nothing
— the scanner's extraction stops at `)` — so the incident needed the backtick
form to reproduce.

**Measured:** `npm run verify` **PASS, 12 checks, 1,032 assertions** (was 10 /
751). `Turnstile fit` adds about a minute and needs the network.

## 2026-12-09 — Template: CentiPack backport, Phase 3 (the agent-editing layer, F)

Branch `phase-3-agent-editing`, off `phase-2-promote-traps` (neither pushed).
Commits fb223b8, 4e15d67, cdfd99e, 447c76b, 5de018d, 63d06dd. Built against
the template's own content; nothing CentiPack-specific came across. Stopped at
Gate 3.

### What was built, item by item

- **F4 — sections, base + project.** `src/schema/sections.ts`: `items`, `faq`,
  `cta`, `logos` — each a block the template already had (Q13) — and an empty
  `projectSections`. `SectionStack.astro` is the one renderer, `PageHero.astro`
  the shared hero. Red path: a project type with no adapter view fails
  `astro check` at site.ts's `never`; with a view and no renderer branch, at
  SectionStack's.
- **F5 — pages and site as content.** `src/content/pages/` (home, contact,
  404 by `route`), `site/site.md` (labels, nav, footer), adapter
  `src/lib/site.ts`. Per-route section allowlist; descriptions 50–160; length
  caps on the home H1 and lede (31 → 40, 211 → 240). Red paths, each a failed
  build naming the field: wrong section for a route, description too short,
  route and slug both, heading over cap, built-in page missing.
  Not carried over, with reasons: the description carry-over allowlist (the
  template's descriptions were rewritten instead — a deliberate meta change);
  the `{email}` token (the template states no address); contact messages as
  `data-` attributes (contact.ts has no message literals). The form's fields
  stay in the page: they are the endpoint's contract. SITE.name/description
  stay in consts.
- **F6 — new pages.** `src/pages/[slug].astro`; example page
  `src/content/pages/faq.md` (logos, faq, light cta — the three types home does
  not draw, so every base type renders in some build), linked from the footer.
  `contentPages()` in cdp.mjs reads every `slug:` into PAGES, and the
  swept-pages contract now requires EVERY content page, not one per family
  (each is its own shape). Red paths: reserved slug; duplicate slug; the read
  missing the page; the read missing one of two pages (green under the old
  family rule, red now).
- **F7 — menus as content.** Deviation: no `menusLinkToBuiltPages` contract.
  `internal links resolve` already reads every link in every shipped build;
  red path shown with a footer link to `/faqs` ("DEAD LINK /faqs — on 5
  page(s)"). A second contract would assert the same thing.
- **F8 — redirects as content.** `src/content/redirects.yaml` →
  `src/pages/[redirects].ts` → `dist/_redirects`; public/_redirects retired,
  its guidance moved into the YAML's comments (Q17). C33 and C36 guards ported.
  Contract `redirects are sound`. `scripts/verify/urls.mjs` ported. Red paths:
  target not built; chain; live page shadowed; generator writing a rule twice;
  no generator; YAML duplicate key; a sound rule (control, green); urls — a
  renamed page without a redirect (exit 1), with one (exit 0), noindexed but
  still answering (exit 0).
- **F9 — SEO fields, one noindex rule.** `isNoindexedPath` (SITE.noindex OR
  the entry's `noindex`) is asked by the robots tag, the sitemap and llms.txt.
  Added beyond the notes: contract `sitemap matches the pages` (both
  directions). Red paths: routes forgetting content pages; the sitemap
  ignoring the rule; the robots tag ignoring it. ogImage: cropped 1200×630
  JPEG; a smaller source fails the build with its size (red path with a
  600×400 picture, control at 1200×800).
- **F10 — blocks own their scripts.** Clip imports its module; contract
  `blocks own their scripts` (Phase 3 start; red paths recorded there).
- **F2 — edit-scope.mjs.** Allowlist: `.md`/`.yaml` under `src/content/`,
  pictures by extension in `src/assets/{items,clients,pages}/`. `.mdx` fails
  by name with its reason (Q14). Red paths in a scratch worktree, exit codes
  captured: content edit 0; component edit 1; component moved into content 1
  (0 without `--no-renames`); non-ASCII picture 0 (1 without `-z`); MDX edit 1;
  a `.ts` in a picture folder 1; empty diff 2; no base 2; bad base 2.
- **F3 — workflow.** Jobs `scope`, `urls`, `verify`; `labeled`/`unlabeled`
  triggers; C37 beside the label check and in README step 9.
- **F1 — AGENTS.md.** One line states the default — `**Default mode:
  Build.**` (Q12) — then Build mode, then Editing mode, which holds its own
  rules; the opening line now says so. README step 10 switches a client
  project to Editing.
- **F11 — skills.** update-copy, faq-edit, new-item, swap-image, new-page,
  rename-or-remove. Deviation: each ends by pointing at AGENTS.md's "How to make
  a change" instead of carrying its own copy of the Finish block — six copies
  are six places to drift.

### Bugs, with root cause

1. **Duplicate slugs collapse silently — pre-existing, items included.**
   `glob()` uses a frontmatter `slug` as the entry id, and a duplicate id
   replaces the other entry. Measured: a differing duplicate logs `[WARN]`; an
   exact copy logs nothing (the loader's digest check returns before the
   warning). So items.ts's duplicate check could never fire, and the pages one
   would not have either. Fix: `generateId` from the file path on both
   collections; both duplicates now fail the build naming both files.
2. **A schema refine cannot see a picture's size.** At validation, `image()`
   is the string `__ASTRO_IMAGE_…`; my first ogImage refine failed EVERY
   picture, and its "red path" was red for the wrong reason. Found by logging
   what the refine received. The check moved to the adapter.
3. **A broken YAML file built green on stale data.** Bad indent in
   redirects.yaml: the file loader logged `[ERROR]`, the content cache served
   the last good load, the written-vs-loaded guard matched, exit 0. Build
   warnings now fail on a logged `[ERROR]`; red path shown (exit-0 build,
   reported).
4. **YAML flow maps split unquoted values at commas** (`{ description: a, b }`).
   The strict schema caught it as unknown keys; site.md is block style now.
5. **Concurrent builds over linked node_modules share Astro's content cache**
   (`node_modules/.astro`): one skill run's build failed on a picture only
   another worktree had. urls.mjs linked node_modules the same way for its
   base build; it now links each package and keeps `.astro` separate. All six
   runs were re-gated sequentially from a cleared cache.

### Mistakes of mine, recorded as deviations

- **Wrong author on five commits.** `git config` inside a scratch worktree
  writes the SHARED repo config; fb223b8, 4e15d67, cdfd99e, 447c76b and
  5de018d are authored `t <t@t>`. The local identity is removed (63d06dd
  onwards is correct). Correcting the five is a history rewrite: question 27.
- **public/_redirects deleted one commit early.** Its deletion was already
  staged, so fb223b8 took it and the generator landed in 5de018d; fb223b8 to
  447c76b build with no `_redirects`, and cdfd99e/447c76b would fail
  `redirects are sound` checked out alone. The retired file held only
  comments. Also question 27.
- A fault in my edit-scope harness reported exit 0 for every case (`$?` read
  after a command substitution); rerun with the code captured.

### Deliberate output changes (build diff against the pre-Phase-3 builds)

Per page, every difference: new meta/og descriptions (content-written); the
two unlinked section ids `pattern` and `contact` gone; 404's primary button
gains the arrow every primary button has; footer gains Questions; styleguide
build: nav id `nav-system` → `nav-the-system` (derived from the label), the
home CTA is Contact rather than the styleguide; `/faq` in sitemap and llms.txt.
CSS byte-identical (8,328 B gzipped; only its chunk name changed); JS census
unchanged; one new asset, the example page's share JPEG.

### The six skill runs

One fresh agent per skill, each in its own worktree at 5de018d with only
AGENTS.md, the skill and a request. Every result gated by me afterwards,
sequentially from a cleared cache: edit-scope 0, contracts PASS, urls 0.

| skill | request | result |
| --- | --- | --- |
| update-copy | reword home's closing line | home.md, one line |
| faq-edit | add a second question, answer given | faq.md |
| new-item | "Item four" with a picture | item-four.md + picture, alt written from the picture |
| swap-image | new cover for item two | picture + item-two.md; kept the old file, still the FAQ page's ogImage, and said so |
| new-page | /about with marks and a contact button, in the footer | about.md + footer; flagged the cta heading and logos label it had to write; full verify PASS, `/about` swept at 7 widths unlisted (1,271 assertions) |
| rename-or-remove | /faq → /questions | slug, file, footer, redirect `/faq → /questions 301` |

None went outside content; all branched from HEAD instead of `main` (main
predates the layer — a test-setup fact, but the step now says what to do).
Their notes, acted on in 63d06dd: fallback checks when verify cannot run and
when there is no remote; match requests by label, not file; a required field
nobody gave is a question; skills no longer name a file a rename can move;
where a page's buttons go; covers 3:2, up to 1200; cta and logos field
comments (the logos `label` is a visible caption, not screen-reader text).
Patches: the scratchpad's `skill-runs/`; worktrees and branches removed.

### Measured

`npm run verify` **PASS, 12 checks, 1,160 assertions** (Phase 2: 1,032);
contracts 496 (481 before this phase's new contracts). Pages swept: 5.

### Spec

Drafted, not applied: §5 (ids from paths; every editorial string is content;
one noindex rule), §6 (the block owns its script), §8 (redirects as content),
§9 (content pages swept; classes and rules both ways; logged errors; sitemap,
redirect and script contracts; third-party fit; the PR-only checks), §11 (two
client tiers, agent editing the default) and a new §13 Agent editing.

### Proposals (F12, F13), estimates

- F12a base section set (hero, prose, split, features, cards, stats, quote): 1–1.5 days
- F12b layout enums per section (`theme`, maybe `space`): 0.5 day
- F12c posts collection with pages: 0.5–1 day
- F12d optional Keystatic over the same files, validated end to end: 1–2 days
- F12e `UPGRADING.md` (pulling template changes into a live project): 0.5 day
- F12f `EDITING.md` for clients, in their words: 0.5 day
- F12g `style: button | link` on section actions: 0.25 day
- F12h the arbitrary-value check (§4 leaks through `max-w-(--x)`): 0.5 day
- F13 `scripts/distdiff.mjs` (two builds, every non-asset file byte for byte,
  `_astro` name sets, tag-per-line HTML diff); the method ran this phase as a
  shell probe: 0.5 day

### Open questions

27. May I rewrite `phase-3-agent-editing` (unpushed) to correct the five
    commits' author and move public/_redirects' deletion into the F8 commit?
    One `git rebase`, no content change.
28. Apply the spec diff as drafted?
29. Which of F12a–h and F13 to build?
30. Human setup: require `scope` and `urls` on `main` beside `verify`, and
    create the `dev-change` label before the next PR (C37).
31. Push `phase-2-promote-traps` and `phase-3-agent-editing` and open PRs?
32. Keep the example page `faq.md` in the template (a client project replaces
    it), and its footer link?

## 2026-12-09 — Template: CentiPack backport, Gate 3 rulings

The human answered the Gate 3 questions with "do it". Read as yes to 27, 28,
31 and 32; 29 (which proposals) is a choice and stays open; 30 is deferred,
for the reason below.

**27 — branch rewritten.** `phase-3-agent-editing` was rebuilt on faffa9d
(unpushed until now): every commit authored by the human's identity, and
public/_redirects' deletion moved into the F8 commit, which now follows the
content commit. The final tree equals the old tip (`git diff d71e07b a522b50`
is empty). Old → new:

| old | new | subject |
| --- | --- | --- |
| fb223b8 | ff49bed | Pages, menus and sections as content |
| 5de018d | 29c5351 | Redirects as content (F8), now second |
| 4e15d67 | e3a376f | Clip owns its script |
| cdfd99e | 4c013e8 | Harness: content pages swept; scope and urls jobs |
| 447c76b | 1abed45 | Editing mode and its six skills |
| 63d06dd | afd1d77 | What the six skill runs found |
| d71e07b | a522b50 | WORKLOG: Phase 3 |

The Phase 3 entry above cites the old hashes, and its two deviations (wrong
author, deletion one commit early) no longer hold for the branch as pushed.
It stands as written; this entry supersedes it on those points.

**28 — spec diff applied** as drafted (80c96b9).

**31 — both branches pushed; PRs stacked**: phase-2 against
phase-1-bugs-harness (PR #1 is still open), phase-3 against phase-2. Opened in
the human's browser (no `gh` here).

**32 — the example page stays**, with its footer link. A client project
replaces it.

**30 deferred, not done: `scope` and `urls` are not required on `main` yet.**
PR #1 and the phase-2 PR run the old workflow, which has neither job; a
required check that never reports leaves a PR waiting for ever. Require them
once phase-3 is on `main`. The `dev-change` label is still needed before that
(C37): phase-3's own PR is a code change, so its `scope` job fails until the
label exists and is applied.

### Open questions

29. Which of F12a–h and F13 to build? (unchanged)
33. After phase-3 merges: require `scope` and `urls` on `main`, and create the
    `dev-change` label — by the human, or by the agent in the browser as for
    `verify`?

## 2026-12-09 — Template: CentiPack backport, F12/F13 picks built (F13, F12a)

### Rulings received

- **29 — build F13 (dist-diff) and F12a (the base section set).** F12b–h
  not picked.
- **33 — the agent** requires `scope` and `urls` on `main`, in the human's
  browser, once #3 has merged. Not done yet: #3 is open.

### GitHub, in the human's browser

- PRs opened: **#2** (phase-2 onto `phase-1-bugs-harness`) and **#3**
  (phase-3 onto `phase-2-promote-traps`). CI on both: `verify` PASS. On #3,
  `urls` PASS (2 base URLs, 3 head, new `/faq`) and `scope` FAILED on 36
  developer files, the C37 path, exactly as the PR said it would.
- **Deviation: the `dev-change` label was created and applied to #3 by the
  agent** on the human's "continue", which I read as going ahead with the
  next step of the report, not as an explicit instruction for this one. The
  re-run: `scope` passes (skipped by the label), `urls` and `verify` pass.
  The label's description: "Developer change: skips the content-only scope
  check (developers only)".

Branch `phase-3-proposals`, off `phase-3-agent-editing` (a095405). Not
pushed.

### F13 — `npm run distdiff -- <ref>` (18b1a12, a871a16)

Builds `<ref>` in a worktree and the working tree, both with the
styleguide. Compares:
- `_astro/` by bytes first, then the rest paired by name without the hash,
  then a lone leftover of one kind on each side paired as renamed;
- everything else byte for byte, with `_astro/` references reduced to the
  asset they were paired with.
Each differing text file is shown as a diff, one tag (or one CSS
declaration) per line. Exit 0 identical, 1 different, 2 could not run.

The worktree build moved from `urls.mjs` into `lib/base-build.mjs`.
`urls.mjs` re-proved after the move: green against HEAD; red (exit 1,
names `/faq`) with the page and its footer link removed; exit 2 when the
head build fails. (My first try at that red path removed only the `href`
line, which made the YAML invalid. That exercised the exit-2 path, and I
redid it properly.)

Red paths:
- a 1 ms change to one duration token → `_astro/LogoStrip.css` with its
  one-line diff, exit 1;
- a heading's copy → `faq.html` with its one-line diff, exit 1;
- no args, `--help`, a missing dir and an unknown ref → exit 2.

Two bugs found by running it for real, both fixed:
1. **A same-bytes rename was reported as a difference.** Across Phase 3,
   Vite renamed the shared stylesheet `SectionHeader.css` → `LogoStrip.css`
   without changing a byte. Assets are now matched by content first.
2. **A rename with changed bytes hid the change.** F12a renamed the
   stylesheet *and* changed it (`LogoStrip.css` → `TextLink.css`). It came
   back as two "only in" lines, and every page reported the new name. Fixed
   by the lone-leftover pairing and by comparing assets before pages.
   Re-proved with `--dirs` on copies of one build: identical 0, rename only
   0, changed rule 1, renamed and changed 1.

Against `phase-2-promote-traps`, it reproduces item for item the hand-run
build diff recorded in the Phase 3 entry.

### F12a — the base section set (6074d65)

New types: `prose`, `split`, `features`, `cards`, `stats`, `quote`, beside
`items`, `faq`, `cta` and `logos`. New blocks: `Split`, `FeatureGrid`,
`CardGrid`, `Stats`, `Quote`. All drawn on a new example page,
**`/sections`**, linked from the footer.

Decisions:
- **No `hero` type. Deviation from the F12 list**, which names one. A
  page's hero is already its entry's own fields (PageHero), and a second
  way to write it would be two places to look.
- **`prose` is the entry's Markdown body**, not a list of paragraphs. It
  needs no new dependency and gives editors ordinary Markdown with links,
  lists and subheadings. It is not the MDX vocabulary: `.md` cannot import
  components, and MDX stays developer-owned (§13).
  - Markdown passes HTML through, so the rendered body is checked against
    `PROSE_TAGS` (`p`, `h2`–`h4`, lists, `a`, `strong`, `em`, `code`,
    `blockquote`, `hr`, `br`; attributes only `id` on headings, `href`,
    `start`).
  - Fenced code blocks are excluded: Shiki writes inline styles.
  - Body-without-prose and prose-without-body fail in the adapter; two
    `prose` sections fail in the schema.
- **No icons in `features`.** The template has no icon set, and building one
  would be ahead of need (§4.5).
- **Section pictures use `image()`**, so the union is now
  `section(image)`, as in CentiPack. Candidates are clamped to the source
  width, as for items.
- **New length caps:** `statValue` 7 ("50–160" is 6), `quote` 100 (the
  example is 91).
- **The example copy makes no claims.**
  - The stats (7 widths, 4.5:1, 1 h1, 50–160) are the template's own rules.
  - The quote is `AGENTS.md`'s own sentence, attributed to it.
  - The pictures are the existing placeholders, and their alt text says so.

Red paths, each a build exit 1 naming the problem:
- body without prose;
- prose without body;
- two prose sections;
- `<iframe>`, `<p style>`, a Markdown picture and `# heading` in a body;
- a 9-character figure;
- a 118-character quote;
- empty alt.

Control: exit 0.

Two message fixes found by those runs:
- my messages repeated Astro's field prefix ("value: value: …");
- empty alt gave zod's generic "Too small".

dist-diff against 18b1a12:
- every existing page differs by exactly one line, the footer's Sections
  link;
- `/sections` is new in the sitemap and in `llms.txt`;
- `sections.html` is new, with two new picture variants;
- the CSS adds nine utilities and removes or changes nothing: 8,383 →
  8,443 B gzipped (styleguide build).
No JS change.

`npm run verify`: PASS, 12 checks, **1,312 assertions** (was 1,160). Six
pages × seven widths, axe at two widths each.

**Not seen: the page at phone width.** The browser window would not
resize. The sweep checks 320–1440 for overflow, headings and images, but
nobody has looked at the stacked layouts. Desktop was reviewed by eye.

### Spec

Proposed, not applied: §4.2 lists the five new blocks; §13 names the base
set, the absent hero type and the prose vocabulary; §10 says a change meant
to alter nothing is proven with `distdiff`. The diff is held for the gate
(question 34).

### Open questions

33. (Unchanged.) Require `scope` and `urls` on `main` after #3 merges. The
    agent does it, per the ruling above.
34. Apply the spec diff (§4.2, §10, §13) as drafted?
35. Push `phase-3-proposals` and open a fourth PR stacked on #3?

## 2026-12-10 — Template: CentiPack backport, rulings on the F12/F13 build

- **34 — spec diff applied** as drafted: §4.2 lists Split, FeatureGrid,
  CardGrid, Stats and Quote; §10 says a change meant to alter nothing is
  proven with `npm run distdiff`; §13 names the base section set, the absent
  hero type and the closed prose vocabulary.
- **35 — `phase-3-proposals` pushed, and a fourth PR opened** onto
  `phase-3-agent-editing` (#3), in the human's browser. It changes developer
  files, so it carries the `dev-change` label.
- **33 — still waiting:** #1, #2 and #3 are open, and `scope`/`urls` become
  required on `main` only once #3 has merged.

## 2026-12-10 — Template: CentiPack backport, merges and required checks

- **The four PRs are on `main`.** #4 was merged first, so it landed in its
  base, `phase-3-agent-editing`, not in `main`. Then, in the human's browser,
  the agent merged #1 into `main`, retargeted #2 and #3 to `main`, and merged
  each in turn. `main` is now `f394615` and contains every commit from
  `phase-1`, `phase-2`, `phase-3` and `phase-3-proposals`.
  Lesson for stacked PRs: retarget each PR to `main` before merging the one
  below it, or merge from the bottom of the stack up.
- **33 — done.** `main`'s protection rule now requires `verify`, `scope`
  and `urls`, all from GitHub Actions. The agent set this in the human's
  browser; the human entered the 2FA code GitHub asks for before saving. A
  reload after the save showed all three. A `dev-change` PR skips `scope`,
  and a skipped job counts as passed, so developer PRs are not blocked.
- Phase 3 stays open until the human closes it.

## 2026-12-10 — Template: dependency task (questions 21, 22)

Phase 3 closed by the human. The backport brief is complete. The human
picked the dependency task next.

### What changed

Every fix fits inside the existing ranges, so the minimums were raised and
nothing went up a major version. Direct dependencies:
astro 7.3.2 → 7.4.14, @astrojs/mdx 8.0.1 → 8.1.6, zod 4.6.2 → 4.6.7,
tailwindcss and @tailwindcss/vite 4.3.3 → 4.3.5, @astrojs/check
0.9.10 → 0.9.12, axe-core 4.13.0 → 4.14.1. Then `npm update` for the
transitive set: vite 8.3.0 → 8.4.2, undici 8.10.2 → 8.14.1,
sharp 0.35.4 → 0.35.6, devalue 5.9.2 → 6.0.4, source-map-js → 1.3.0,
smol-toml → 1.9.1, fast-uri → 3.1.9.

**Not changed:** TypeScript 6 → 7 and @types/node 24 → 26 are majors.
@types/node follows the Node line we run (24), so it stays.
TypeScript 7 is a separate decision (question 37).

The lockfile gains 87 entries and loses 9. Most are platform binaries that
npm records but installs only for the matching OS: Vite 8.4 nests its own
rolldown with one binding per platform, plus wasm fallbacks. The truly new
packages come from Astro 7.4 splitting into `@astrojs/runtime`,
`@astrojs/vite-plugin-astro` and `@astrojs/astro2tsx`, plus small helpers
(std-env, mri, tinyps, verkit, fnv1a-64). None is ours to justify, and
none ships to the browser.

### Audit

Before: 12 vulnerabilities (6 high, 6 moderate). After: **5 moderate,
0 high.**

The 5 that remain are one chain: css-what 7.0.0 ← css-select ← svgo 4.1.0
← astro. css-what 8.1.0 fixes it (2026-12-02), but svgo 4.1.0, its latest
release, still requires `^7`. npm's only offered fix downgrades astro to
5.15.9. **Accepted, not overridden.** The advisories are about parsing
hostile CSS selectors. Here svgo runs at build time only, through
`experimental.svgOptimizer`, on SVGs committed through a reviewed PR. The
worst case is a CI build that fails. Forcing css-what 8 under svgo is a
major version no one upstream has tested. Recheck when svgo moves
(question 36).

### Measured

| | before (main f394615… + #5) | after |
|---|---|---|
| `npm run verify` | PASS, 12 checks, 1,312 assertions | PASS, 12 checks, 1,312 assertions |
| Lighthouse `/` (mobile) | 100/100/100/100 | 100/100/100/100 |
| Lighthouse `/styleguide` | 100/100/100 (SEO not audited, noindex) | same |

`npm run distdiff origin/main`: five differences, each explained.

1. **Three files gone:** `_astro/item-{one,two,three}.<hash>.webp`, the
   full-size originals. No page, sitemap or feed referenced any of them in
   the base build (grepped). Astro 7.4 stops writing originals nothing
   uses, so 10–11 KB each of dead weight is gone. Every resized variant a
   page uses is byte-identical.
2. **`TextLink.css`, Tailwind 4.3.5's output:**
   - the `@layer properties` fallback's browser test now reads
     `margin-trim:block` instead of `inline`;
   - `var(--x,)` is now printed `var(--x, )`, which means the same thing.

   Both are upstream changes; none of our CSS changed. The first changes
   which old Safari builds get the property fallbacks. The sweep runs in
   Chrome, so it does not exercise that branch.
3. **`styleguide.html`:** one paragraph keeps its source line breaks, where
   7.3 collapsed them. HTML collapses that whitespace, so it renders
   identically. It is the styleguide only, which is not shipped.

### Open questions

36. Recheck css-what when svgo ships a release on css-what 8. Until then
    the five moderate advisories stand, as recorded above.
37. TypeScript 7 (and @astrojs/check against it): a separate task, or
    leave it?
38. Push `deps-upgrade` and open a PR with `dev-change`?

## 2026-12-10 — Template: rulings on the dependency task; TypeScript 7 (question 37)

### Rulings

- **36 — accepted.** The five moderate advisories on svgo's css-what stand.
  Recheck when svgo ships a release on css-what 8.
- **37 — a separate task.** Done below, same day.
- **38 — pushed, PR #6 opened with `dev-change`, merged by the agent in the
  human's browser once all checks were green** (`5ddd09c`).

### TypeScript 7: blocked upstream, not upgraded

- **What TypeScript 7.0.2 ships:** no programmatic compiler API. The
  package's main entry is a version file plus `unstable/*` exports.
- **What `astro check` needs:** `@astrojs/check` (latest 0.9.12, and no
  prerelease does better) declares `typescript: ^5 || ^6`, and its
  language server is built on the TypeScript JS API.
- **Tried on a throwaway branch:** installed typescript@7.0.2.
  - npm accepted the peer mismatch, flagging it "invalid", and kept 6.0.3
    nested for the language server.
  - `astro check` refused, exit 1: "astro check does not currently support
    TypeScript 7.0. To continue using astro check, install TypeScript 6
    instead."
  - Astro's message names the way forward: `astro check` will be
    deprecated, and checking `.astro` files on TypeScript 7.1+ is
    experimental through `@astrojs/ts-content-mapper`. TypeScript 7.1 is
    not released.
- **Ruling: stay on TypeScript 6.** Revisit when TypeScript 7.1 ships and
  `@astrojs/ts-content-mapper` is no longer experimental.

### The harness caught it (an incidental red path)

`npm run verify` with TypeScript 7 installed:

- **EMPTY astro check**: "could not parse astro check output — treating as
  unverified", with the refusal quoted;
- "1 check(s) reported ZERO executed assertions: astro check";
- **§9 FAIL, exit 1.**

The other 11 checks passed (1,311 assertions). So a checker that refuses to
run cannot pass verify, even though its counts are parsed from the output
and its exit code is not read. That rule (§9: a check that reports zero
fails) is now shown against a real upstream failure, not only an injected
one. Reverted to TypeScript 6.0.3 afterwards; nothing about TypeScript is
committed.

### Open questions

39. Push this WORKLOG-only branch (`worklog-ts7`) and merge it when green?

## 2026-12-10 — Template: F12b–h built (Phase 4 gate)

The human picked all of F12b–h as one gated phase, and ruled that the
`main` bypass setting stays as it is. Branch `phase-4-backlog`, five
commits on `main` (8dac77a). Not pushed.

### Built

- **F12h, the arbitrary-value check** (d2d1b1e). Verify's 13th check.
  It reads the built CSS, and every arbitrary value, property or
  breakpoint must follow four rules:
  - LEAK: it reads a token kept out of `@theme`, and it can never be
    declared;
  - UNDECLARED: it is not in `ARBITRARY_BY_DESIGN`;
  - TWICE: it is used twice in `src/`;
  - STALE: it is declared but no longer compiled.

  Three values are declared, each with a reason.
- **F12g, `style: button | link` on actions** (d96cdc5). One `Actions`
  block now draws every action row: hero, Split and CtaBanner.
  - The primary is the first button in the row, so a link written
    first does not leave the row without one.
  - Card links reject `style`, because it would be accepted and then
    ignored.
- **F12b, `theme: light | dark` per section** (5160462). It is passed
  to `Section`.
  - The CTA keeps its own panel `theme`. A second field there would be
    two answers to one question.
  - `/sections` sets a dark band, so every verify sweeps one.
- **F12c, posts** (379f78b).
  - Each post is at `/posts/<slug>`. `/posts` lists them newest first,
    and its words come from its own page entry (`route: posts`).
  - A post has a description (50–160 characters), a date, an optional
    `updated` (never before `date`) and an optional cover, and its body
    uses the page prose vocabulary.
  - Each post page carries a BlogPosting structured-data node.
  - The sitemap and `llms.txt` list the posts.
  - Verify sweeps every post, and B14 requires that.
  - Editing mode now covers posts: AGENTS.md, edit-scope, a new-post
    skill, and changes to rename-or-remove and swap-image.
- **F12e and F12f, `UPGRADING.md` and `EDITING.md`** (c9ee7bc).
  - Template upgrades fetch the template as a remote and apply
    `git diff <base> template/main -- <area> | git apply -3`. Tested
    on a copy with unrelated history: it applies cleanly where the two
    changed different lines, and leaves ordinary conflict markers where
    both changed the same one.
  - README step 1 now records the template base before `rm -rf .git`
    deletes it.
  - `EDITING.md` is for the client's team, in plain words. Its project
    names are marked `PROJECT: replace`, and the handover step says to
    fill them in.
  - README's verify table gains the arbitrary check's row, which F12h
    left out.

Each red path is in its commit message. Every injected fault failed
with exit 1 and named itself, and each was reverted:
- arbitrary values: LEAK ×2, UNDECLARED value, property and breakpoint,
  TWICE, STALE;
- enum violations: `style: banner`, style on a card link, `theme: purple`;
- posts: a description that is too short, `updated` before `date`, the
  reserved slug `posts`, a duplicate post slug, `<img>` in a body, and
  posts left out of the sweep (B14).

### Decided, not built: `space` per section

The notes said "maybe". §4.4 keeps spacing decisions out of pages: the
rhythm per section type is the design, and no content has asked for
more. An editor control for it would invite drift that no check can
call wrong. Held for the gate (question 42).

### F12d Keystatic: tested, not committed

The setup tested was `@keystatic/core` 0.6.10, `@keystatic/astro`
6.0.0 and `@astrojs/react` 7.1.9 on Astro 7.4, as an opt-in
integration: `KEYSTATIC=1`, dev only, packages not in `package.json`.
It ran in a throwaway worktree, driven through its UI over CDP.

- **Works:** creating a post writes a file that our schema reads, except
  that an empty object writes `cover: {}`, which the schema rejects.
  Keystatic reads every `.md` entry and ignores `.mdx`.
- **Cannot do pages or menus:** its `blocks` and `conditional` fields
  store `{discriminant, value}`. Our section union and the nav's
  link-or-group are plain discriminated objects.
- **Refuses any undeclared key:** "Key on object value "cover" is not
  allowed". So a field cannot be left out of Keystatic to keep it safe.
  An entry carrying that key will not open.
- **Its image fields own the file layout:**
  - It looks only for `<directory>/<slug>/<field>.<ext>`.
  - Our flat `src/assets/posts/arcs-dark.webp` read as empty. Saving
    only a post's title **deleted `cover.src` from the file**, which
    is silent data loss.
  - With the picture moved to `<slug>/cover.webp`, a save copied it to
    `<slug>/cover/src.webp`, rewrote the reference and deleted the
    original.
  - On an item, whose cover is required, an untouched save was silently
    blocked: it wrote nothing and showed no message.
- **Formatting noise:**
  - Every save renumbers ordered lists `1. 1. 1.`; the page renders
    the same.
  - It folds long descriptions with `>-`.
  - Every save is a diff beyond the edit.

A Keystatic that is safe for us would mean moving every picture into its
layout, widening edit-scope's single-level picture rule, and rewriting
swap-image, new-item and new-post. That is structural, so it is the
human's decision, not this phase's (question 41). Nothing is committed.
The worktree is removed. The drafts are in the session scratchpad:
`keystatic.config.draft.ts` and `keystatic-astro-config.draft.diff`.

### Measured

| | main (8dac77a) | phase-4-backlog (c9ee7bc) |
|---|---|---|
| `npm run verify` | PASS, 12 checks, 1,312 assertions | PASS, **13 checks, 1,630 assertions** |
| pages swept | 6 | 9 (`/posts` and both posts added) |
| Lighthouse `/` (mobile) | 100/100/100/100 | 100/100/100/100 |
| Lighthouse `/styleguide` | 100/100/100 (SEO not audited) | same |

The post pages were measured once, by temporarily adding them to
`lighthouse.mjs`'s list and then reverting: `/posts` and
`/posts/how-an-edit-reaches-the-site` (which has a cover) both scored
100/100/100/100.

`npm run distdiff -- main` found 14 differences, each meant:
- **New pages:** `posts.html` and the two posts, plus the cover's three
  variants.
- **Footer:** every page gains its Posts link.
- **Action rows:** every one gains `items-center` from Actions. The
  buttons are equal height, so nothing moves visually.
- **`/sections`:** gains the "Or write to us" link and the dark
  features band, plus a lede line saying so.
- **The styleguide's CtaBanner:** its second button is now a text link,
  to show the style.
- **Sitemap and `llms.txt`:** both list the posts; `llms.txt` has its
  own `## Posts` list, newest first.

The CSS and JS bytes are unchanged.

### Spec

Proposed, not applied. The diff is held for the gate (question 40).

- §4.2 lists Actions and PostList.
- §4.2's arbitrary-value rule becomes the declaration the harness reads,
  and states the leak.
- §9 gains the arbitrary-value check.
- §13 adds posts to the editing surface, and adds a bullet on posts and
  one on layout enums. That bullet says `space` was not built.
- §11 and Open ruling 2 record Keystatic as tested and not adopted,
  with the reasons above.

### Open questions

40. Apply the spec diff as drafted?
41. Keystatic:
    (a) leave it out, with the spec recording why (recommended);
    (b) adopt its picture layout in the template: every picture moves
        to `src/assets/<kind>/<slug>/<field>.<ext>`, edit-scope and
        three skills change, and then the opt-in integration is
        committed;
    (c) offer it for posts without covers only. This does not work:
        a post with a cover will not open.
42. `space` per section: confirm it stays unbuilt.
43. Push `phase-4-backlog`, open a PR with `dev-change`, and merge when
    green?

## 2026-12-10 — Template: Phase 4 gate rulings

The human answered "yes to all, push and merge when green".

- **40 — spec diff applied** as drafted: §4.2, §9, §11, §13 and Open
  ruling 2.
- **41 — (a), Keystatic stays out.** That was the recommended option.
  The spec records why (Open ruling 2), and nothing about it is
  committed.
- **42 — `space` per section stays unbuilt.**
- **43 — push `phase-4-backlog`, open a PR with `dev-change`, and
  merge it when green.**

## 2026-12-10 — Template: PR #8 merged; rulings on agent editing; the four small items (Phase 5)

PR #8 (`phase-4-backlog`) was merged into `main` with every check green
(`2a7c5a2`).

### Rulings received

The human reviewed a brief for "no developer" agent editing (written
outside this repo) against what exists, then ruled:

1. **Section mode: yes, as a spec change to §13, drafted and shown
   before anything is built.** The ruling covers:
   - new section types composed only from the base kit and tokens;
   - Section-mode PRs held as drafts until a named design owner
     approves the preview, enforced through CODEOWNERS;
   - a third mode in `AGENTS.md` and a new-section skill;
   - three missing checks: an import allowlist, a ban on inline
     `style`, and length caps on every section type;
   - a proposed ruling for the two inline `aspect-ratio` uses;
   - a section lane in `scope`;
   - keeping `SectionStack`'s explicit branch per type.
2. **Build four small items first:**
   - every section type on `/sections`;
   - a retry cap;
   - a brand and voice file;
   - screenshots in the PR description.
3. **Branch-protection bypass stays on in the template.** The README
   tells client repos to turn it off once they have a second approver.
4. **Preview deploys and deploy-from-`main` stay human hosting steps**
   in the README. No repo change.

The order is: the four items, then the §13 draft for review, then
Section mode.

### Built (branch `phase-5-editing`, four commits, not pushed)

- **Every section type is drawn on `/sections`** (32f070d), as a build
  contract.
  - **It failed on its first run, on the template itself:** `items`,
    `faq`, `cta` and `logos` were only on the home and FAQ pages, so
    §13's "each drawn on /sections" had never been true. One band of
    each was added.
  - Red path: those four types named, exit 1. With the gallery page
    removed it fails on "no page … has `slug: sections`", exit 1.
- **A brand and voice file** (df48413): `src/content/brand/brand.md`.
  - It is a collection of one, with `voice`, `terms` (use / not /
    why) and `pictures`. It is a collection because edit-scope admits
    any `.md` under `src/content/` on the grounds that a schema checks
    it.
  - The template's copy is marked `PROJECT: replace`.
  - Its terms were checked against the existing content. "Component"
    came off the section term's avoid list because four content lines
    use it, correctly, for code.
  - Red path: an unknown key fails the build by name.
- **`npm run shots`** (e786afe) saves full-page PNGs at 390 and 1280
  into `.verify/shots/`. It is a tool, not a check.
  - It caught its own bug on the first run: lazy images below the fold
    came out as empty frames. Every image is now loaded and decoded
    before capture.
  - A path the build lacks exits 1, and no paths exits 2.
- **Docs** (5f3f3c5):
  - Editing mode step 6, **three tries then stop**: report the check,
    its message, the three fixes tried, and a diagnosis.
  - The brand file is read before writing any words.
  - Step 4 now asks for screenshots. GitHub's API cannot attach
    images, so an agent whose tools cannot attach them says so in one
    line, and the preview link stands in.
  - README:
    - hosting setup: connect Pages to GitHub, production branch
      `main`, PR previews on;
    - the bypass note;
    - the brand file in the handover;
    - shots in the commands and tools.

### Measured

`npm run verify`: **PASS, 13 checks, 1,645 assertions** (1,630
before: the new contract and the four new bands). The new bands were
looked at in `npm run shots` output at 390 and 1280.

### The §13 draft (held for review, not applied)

- **Three modes.** Section mode may add one section type and nothing
  else. Its paths:
  - `src/components/sections/<Name>.astro`;
  - `src/schema/project-sections.ts`. Project types move out of
    `sections.ts`, so a path alone tells project from base;
  - `src/components/sections/ProjectSection.astro`, an exhaustive
    switch for project types. `SectionStack` hands every project type
    to it and stays base;
  - the type's band on `/sections`;
  - content.
- **New build contracts, so the count stays at 13:**
  - the import allowlist (atoms, blocks, `astro:assets`, types);
  - no `style`, `<style>` or `<script>` in a section component;
  - inline `style` elsewhere only when declared;
  - every free-text field on every section type capped.
- **The aspect-ratio ruling:**
  - `Clip`'s `aspect` is a closed enum, so it maps to literal
    `aspect-16/9`, `aspect-3/2` and `aspect-1/1` classes.
    (`aspect-3/2` already compiles here.)
  - `ClientLogo`'s ratio comes from each SVG's `viewBox`, which no
    class can know. It is the one declared exception: "a value read
    from an asset's own geometry".
- **Review:** a Section-mode PR opens as a draft. CODEOWNERS names the
  design owner for the section paths, and branch protection requires a
  code-owner review.
- **`scope` lanes, read from the diff with no new label:** content;
  content plus section paths; anything else needs `dev-change`.

### Open questions

44. Apply the §13 draft as written?
45. Caps on **every** free-text field of **every** section type,
    base included. About 18 base fields have none today. Each cap is
    set from its layout (copy plus about 10%), not guessed. Estimate:
    0.5–1 day. Yes, or project types only?
46. GitHub does not let a PR's author approve it. If the design owner
    is the person whose account the agent pushes with, their own
    approval cannot satisfy CODEOWNERS. Options: (a) the agent pushes
    with a separate bot account, so a person can approve; (b) a second
    person is the design owner; (c) the design owner is a team, so
    someone other than the author can approve.
47. `/sections` in a client project: the brief wants the gallery
    non-indexed. Set `noindex: true` and keep it out of the menus at
    handover (README), and keep it public in the template as its demo?
48. Push `phase-5-editing`, open a PR with `dev-change`, and merge when
    green?

## 2026-12-10 — Template: Phase 5 rulings (questions 44–48)

- **44 — apply §13, with two conditions.**
  - Each rule folded into an existing check (the import limit, no
    inline `style`, length caps) still demonstrates its own red path.
    "The count stays at 13" must not mean rules nobody has seen fail.
  - The import limit is an explicit **allowlist** (base components,
    tokens, schema helpers), never a denylist, which leaks the first
    time a folder is added.

  `ClientLogo` is listed as the **only** exception to the inline-style
  ban, so the next one has to argue its case.
- **45 — caps on short fields in fixed layouts, not on every field.**
  - Capped: headings, card titles, button and nav labels, quote
    attributions.
  - Uncapped, or under a generous ceiling: long text (bodies, FAQ
    answers, prose).
  - Editing mode's "everything else has no limit" line changes in the
    same PR.
- **46 — (a), a bot identity.** A GitHub App is preferred to a second
  user. In client repos the client's Claude pushes as the client, so a
  code owner on our side can approve. **Branch protection and required
  code-owner reviews on a private repo need a paid plan.** On GitHub Free
  they exist on paper and enforce nothing. The handover now records the
  repo's owner, plan, code owner, and whether the rules are enforced.
  Setting up the App is a human step.
- **47 — hide `/sections` in client projects:** `noindex: true`, out of
  the sitemap and the menus, still reachable, and **not** blocked in
  `robots.txt`. A blocked page's noindex is never read. The template
  keeps it public as its demo. Both are now in the README handover.
- **48 — push `phase-5-editing` and merge it as its own PR when green,**
  after the human has looked at one `npm run shots` output. §13 goes in a
  separate spec PR, and Section mode is built on top of it.

Noted for later, outside this repo: outredge.com's `brand.md` should be
generated from the `outredge-brand` repo rather than kept by hand, or
there will be two sources.

## 2026-12-10 — Template: Section mode built (Phase 6 gate)

PR #9 (Phase 5) and PR #10 (spec §13) merged. Section mode is built on
`phase-6-section-mode`, uncommitted at the time of writing. Gate is held
for the human.

### What was built

- **Field kit**, `src/schema/fields.ts`: `CAPS` (19 roles), `short(cap)`,
  `long()` (ceiling `LONG` = 1500), `ALT` = 300, and `link`, `action`,
  `band`, `header`, `picture`. Every base section type and every
  free-text field in `content.config.ts` (pages, items, posts, menus,
  labels) now has a maximum.
- **Project types**, moved out of `sections.ts` into
  `src/schema/project-sections.ts`. `SectionStack` hands them to
  `src/components/sections/ProjectSection.astro`, an exhaustive switch.
  The adapter (`toProjectView` in `src/lib/site.ts`) maps them by shape:
  picture, actions, link, record.
- **`steps`**, the worked example. It was built by following the
  new-section skill literally. It has a band on `/sections` at its
  limits: six steps, short fields within a few characters of their caps.
- **New pages may use every type.** `NEW_PAGE_SECTIONS` spreads
  `PROJECT_SECTION_TYPES`, so Section mode never has to touch
  `content.config.ts`. Built-in pages keep their designed lists.
- **Four §13 contracts, folded into `build contracts` (still 13 checks):**
  - the section import allowlist;
  - section markup is classes only;
  - section fields are capped. It walks the zod schemas in a child process
    (`lib/section-fields.mjs`) and also fails `any`, `unknown` and custom
    types other than the image;
  - no inline `style` in components except `ClientLogo`, declared, and
    the declaration fails if it goes stale.

  `every section type drawn` now reads its types from the same schema walk
  rather than a regex over `sections.ts`, which had silently missed
  project types (10 counted, 11 exist).
- **`scope`**, three lanes: content; content plus section paths, which
  passes with a "needs the design owner" note and a CI annotation;
  anything else fails.
- **Also:**
  - `.github/CODEOWNERS`, with an `@PROJECT_design_owner` placeholder
    that can never be a real login;
  - `AGENTS.md`, with three modes and a Section mode section. The
    Editing-mode limits line and the missing-section rule are rewritten;
  - the new-section skill. The new-page and update-copy skills,
    `EDITING.md` and the README are updated.
- **`Clip`** maps its `aspect` prop to literal classes. Its two unused
  aspect classes are declared beside Clip's existing entry in
  `UNUSED_BY_DESIGN`.

### Bugs found by measuring the caps, with root causes

- **The desktop nav wrapped instead of overflowing.**
  - Every type style set `text-wrap: pretty` or `balance`. That is a
    **shorthand** for `text-wrap-mode` and `text-wrap-style`, so it reset
    the mode to `wrap` on every `.text-sm` link. A `whitespace-nowrap` row
    was overridden by its own children.
  - A menu too long for the bar grew a second and third line: 51.7 and
    77.5 px tall items, with zero overflow. No check could see it.
  - Fix: `text-wrap-style` in all four type rules, and `nowrap` on the
    bar.
  - New contract `no text-wrap shorthand`, read from the built CSS,
    because Tailwind's `text-balance` emits the shorthand too. `Quote`'s
    redundant `text-balance` was removed. TRAPS C38.
- **The sweep never visited the width where the bar appears.** Desktop
  nav starts at lg = 992 px, and the sweep's nearest width was 1024.
  `WIDTHS` now adds the first pixel of every declared breakpoint, read
  from the `--breakpoint-*` tokens: 480, 768, 992 and 1312. The sweep
  goes from 7 to 10 widths. Spec §9 is updated (see question 49).
- **The Tailwind scanner read `.claude/skills/`.** The new-section skill's
  example class `text-[13px]` shipped a rule. `@source not
  "../../.claude"` was added beside the existing exclusions.
- **A one-type project union broke exhaustiveness.** With one member,
  TypeScript narrows `section.type` to `never` in `default` but not
  `section`. `unhandled()` now takes the type.

### Measured

- **At-cap fixture:** every capped field of every type filled to its cap.
  The full verify passed on it after the nowrap fix, all 10 widths,
  except `unused rules` (Clip's classes, since declared). Fixture
  reverted.
- **Desktop bar**, with the 16-character contact button:

  | entries × chars | doc overflow at 992 | doc overflow at 1024 | note |
  |---|---|---|---|
  | 4 × 14 | 0 | 0 | fits |
  | 4 × 15 | 0 | 0 | the nav spills its box by 13 px at 992 only |
  | 4 × 16 | 12 | 0 | the nav also spills by 18 at 1024 |
  | 5 × 14 | 121 | 94 | |
  | 6 × 14 | 277 | 250 | |

  The bar's budget is about four short entries, and Editing mode now
  says so. A per-label cap cannot express a row budget; the sweep is the
  guard, on the real menu.
- **Verify:** 13 checks and 1,795 assertions, against 1,645 on main. The
  run took 2:46.
- **Lighthouse** (mobile, pre-CDN): `/` scored 100/100/100/100;
  `/styleguide` scored 100/100/100, with SEO not audited because the
  page is noindexed.
- **distdiff against main:** every difference is intended:
  - the four type rules use `text-wrap-style`;
  - `.aspect-1/1` and `.aspect-16/9` are added, and `.text-balance` is
    removed;
  - `whitespace-nowrap` is on the bar;
  - `/sections` has the `steps` band, the corrected width claim ("Seven
    widths" was no longer true) and the new CTA body.

  There is no JavaScript change.

### Red paths run (each injected, failed with a legible message and exit 1, reverted)

- **Imports** (7 faults): imports `Section`; imports a package; a
  side-effect import; a dynamic `import()`; a value import from
  `src/lib/`; a sibling import outside the switch; a folder inside
  `sections/`.
- **Markup** (3 faults): a `style` attribute (also caught by the
  inline-style contract); a `<script>`; `set:html`.
- **Inline style** (2 faults): a `style` attribute in a block; a stale
  `ClientLogo` declaration.
- **Caps** (2 faults): an uncapped string, including one inside an
  array of objects; a `z.any()` field.
- **Gallery:** the `steps` band removed. The contract named
  `project-sections.ts`.
- **Switch:** a second project type with no branch. `astro check` failed
  at the `never` line.
- **`text-wrap` shorthand:** `text-balance` restored on `Quote`. The
  contract failed on the built CSS.
- **Sweep at 992:** a 4×15 menu failed at 992 only, on 9 pages. The old
  seven widths pass it.
- **`scope`**, in a scratch clone: the content lane and the section
  lane pass. Four cases fail: section plus `global.css`, a nested folder,
  section plus `content.config.ts`, and a `.ts` file in `sections/`.

### Deviations

- **Spec edits in this phase's PR, not a separate spec PR:**
  - §9's widths;
  - the "labels in a row do not wrap" rule;
  - §13's caps line, which now names `CAPS`.
- **A fifth contract (`text-wrap` shorthand)** beyond the four §13
  named, and a foundation fix (`text-wrap-style`) that the cap
  measurement forced.
- **`content.config.ts`, `global.css` and `Quote.astro` changed.** These
  are foundation files, changed so that Section mode never needs them.

### Not done

- The README already said "noindex `/sections` at handover" (from #9).
- The bot identity (GitHub App) and branch protection's code-owner
  review are human steps.

### Open questions

49. Spec §9 now sweeps the first pixel of every breakpoint, and adds a
    "labels in a row do not wrap" rule. Both are stricter, and both are in
    this phase's PR. Accept them here, or split them into a spec PR
    first?
50. A built-in page (home, posts) cannot take a project type without a
    developer, because its section list is part of its design. Keep that,
    or let Section mode add a type to a built-in page's list?
51. Keep `steps` in the template as the worked example, drawn on
    `/sections`? Or ship the template with no project types, and keep
    `steps` only as text in the skill?
52. `text-wrap-style` is newer than the shorthand. Browsers that support
    only the shorthand (older Chromium, before 130) lose
    balance/pretty and wrap headings greedily. Accept, as progressive
    enhancement?
53. Commit, push `phase-6-section-mode`, and open a PR labelled
    `dev-change`, then merge when green?

## 2026-12-10 — Template: Phase 6 gate rulings (questions 49–53)

Yes to all:

- **49:** the §9 spec changes ship in this PR.
- **50:** built-in pages keep their designed section lists. Adding a
  project type to one is a developer change.
- **51:** `steps` stays in the template as the worked example.
- **52:** `text-wrap-style` is accepted as progressive enhancement.
- **53:** push, open the PR with `dev-change`, and merge when green.
