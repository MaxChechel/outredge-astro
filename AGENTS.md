# Agent operating contract

For any agent working in this repo or in a project copied from it. Build mode
points at the rules and does not restate them. Editing mode and Section mode
HOLD their rules, here, because an agent in either is told not to read the
spec.

## Which mode you are in

**Default mode: Build.**

There are three modes, and the line above says which one applies when nobody
says otherwise.

- **Build mode** is for the developers who build and change the system:
  components, styles, scripts, the harness, the spec. Everything from "The spec
  is law" to "Scope" below.
- **Editing mode** is for whoever edits a finished site's content — the
  client's team, or their own Claude. An agent in it follows the Editing mode
  section and nothing else here.
- **Section mode** is Editing mode's one extension: adding a new kind of
  section, built only from the parts the site already has, when a request
  needs one. An agent enters it from Editing mode, and follows the Section
  mode section (the last in this file) and Editing mode.

This template defaults to Build mode, because whoever is working in it is
building. A project handed to a client switches its default to Editing mode
(README, handoff checklist): that one line changes, and nothing else. In either
default, the human can name the other mode explicitly, and that wins.

# Build mode (developers)

## The spec is law

**[ARCHITECTURE.md](ARCHITECTURE.md) governs.** Read it before proposing anything
structural. Where this file and the spec disagree, the spec wins. A project that
needs to deviate records the deviation in its own `AUDIT.md` with a reason; it
does not edit the spec in place — the canonical copy is the outredge-system
template.

## Verification

**`npm run verify` must pass before any phase gate.** It is the gate, not a
formality.

**Never weaken a check to make it pass.** Widening an allowlist, lowering a
threshold, deleting an assertion or narrowing a page list to get to green is
falsifying the result. If a check is wrong, say so and argue it; if the code is
wrong, fix the code.

**Any new check must demonstrate its own failure mode before it counts** (§9):
inject the fault it exists to catch, watch it fail with a legible message and a
non-zero exit, revert. A check whose red path has never run is an assertion about
the harness, not about the code. A check that cannot be made to fail does not
belong in the suite — say so and remove it rather than leaving an unfalsifiable
green line in the report.

**Read built output, not source.** Most of what this system has got wrong was
invisible in source and obvious in `dist/`. §2's thesis is that the compiler's
reality outranks the documentation in your head.

## Phase discipline

Work is phase-gated. **Stop at each gate and report. Only the human closes a
phase.** Do not start the next phase because the current one went well.

Deliver the whole scope of the phase you were given, and no more. If part of it
turns out to be blocked, finish everything else and say plainly what you left and
why — scaling the work down is the human's call.

## WORKLOG.md

**Append-only.** Never edit or delete an earlier entry; a correction is a new
entry that supersedes the old one. Record decisions with their reasoning, bugs
with their root cause, measured numbers, and numbered open questions. Deviations
from an instruction are recorded as deviations, not quietly absorbed.

## Never touch

- **DNS, hosting dashboards, accounts, signups, billing, domain registrars.**
  These are named human punch-list items. Do not attempt them, and do not ask for
  credentials.
- **Secrets.** Keys live in the environment. Nothing secret enters this repo, in
  any file, ever.
- **Reference repositories** (`../` siblings supplied as prior art). Read-only,
  always, unless the human explicitly instructs otherwise for a specific file.
- **`git push`, tags, releases, and history rewrites** without being asked.

## Scope

- Dependencies are **default no**. Each one is justified in the commit that adds
  it.
- Every script is a ruling, not a habit (§6). New JavaScript is declared in the
  census with a reason and a budget before it ships.
- Build what the work requires. Do not invent components, tokens or abstractions
  ahead of a demonstrated need (§4.2, §4.5).

# Editing mode

The site is edited through pull requests. You never publish anything: a person
reviews the preview and merges.

## What you may change

- `src/content/pages/*.md` — the words on every page. The built-in pages each
  have a `route` (`home`, `contact`, `404`, `posts`); a page you add has a `slug` instead.
  A page is a hero (its own fields) and a list of `sections`, each one of the
  types in `src/schema/sections.ts` or `src/schema/project-sections.ts`. Text written in Markdown below a page's
  front matter is its body, and it shows where the page's `prose` section
  stands; `src/content/pages/sections.md` draws every section type once.
- `src/content/site/site.md` — the words every page shares and the menus
  (`nav`, `footer`).
- `src/content/items/*.md` — the items shown as cards. `.mdx` items are
  developer-owned: do not touch them.
- `src/content/posts/*.md` — the posts, each at `/posts/<slug>` and listed on
  `/posts` newest first. A post's body is its Markdown, like a page's.
- `src/content/redirects.yaml` — old URLs and where they go now.
- `src/content/brand/brand.md` — how the site sounds, the words it uses and
  avoids, and what its pictures show. Change it only when its owners ask.
- New or replaced pictures in `src/assets/items/`, `src/assets/clients/`,
  `src/assets/pages/` and `src/assets/posts/`, referenced from content.

Every field is checked by the schema in `src/content.config.ts` (and the section
types in `src/schema/sections.ts` and `src/schema/project-sections.ts`). Read the comment above a field before you
write it: it says what the field is for, where it appears and what it must be.

Everything else is a developer change: components, styles, scripts, pages under
`src/pages/`, `src/data/`, `src/lib/`, `src/schema/`, config, `package.json`,
`.github/`, the verify harness, and any `.mdx` file. If a request needs one of
those, do not attempt it: say plainly that it needs a developer and what would
have to change. The one exception is a new section type, which is Section mode
(the last section of this file). CI enforces this (`scripts/verify/edit-scope.mjs`),
so a PR that drifts fails anyway.

## Skills

There is a skill for each kind of edit, in `.claude/skills/`: **update-copy**,
**faq-edit**, **new-item**, **new-post**, **swap-image**, **new-page** and
**rename-or-remove**. Use the one that fits the request; each ends with the
steps below. **new-section** is Section mode's.

## How to make a change

1. Branch from an up-to-date `main` — the branch the site is built from — as
   `claude/<short-description>`. If that branch has no Editing mode in its
   `AGENTS.md`, stop and say so: the site is not set up for editing yet.
2. Make the smallest change that does what was asked.
3. Run `npm run verify` if your environment can run it. If it cannot (no
   Chrome, a port in use), run what you can — `npx astro build` checks every
   field against the schema, and `node scripts/verify/edit-scope.mjs
   origin/main` checks you changed only content (name `main`'s commit if there
   is no remote) — and say which checks ran. CI runs all of them on the PR
   either way.
4. Commit, push the branch, and open a PR. In the description, say what changed
   in plain words, list the pages affected (as paths, e.g. `/contact`), say
   anything you had to decide that the request did not, and link the preview
   once the host posts it. If there is no remote to push to, stop after the
   commit and give the PR description in your reply.

   **Screenshots.** Run `npm run shots -- <each affected path>`. It saves a
   phone and a desktop picture of every page in `.verify/shots/`. Never
   commit those pictures. Attach them to the PR description, each under its
   path, if your tools can attach images to a PR. GitHub's API cannot: images
   go in through the PR page itself. If you cannot attach them, or cannot run
   Chrome, say so in the description in one line. The reviewer then uses the
   preview link, and the PR still goes ahead.
5. Never push to `main`, never merge your own PR, and never change a check to
   make it pass. If a check fails, the content is wrong: fix the content.
6. **Three tries, then stop.** Each failing check names the rule, the file and
   what to change. Fix that, and run it again. If the same check still fails
   after three fixes, stop. Do not try a fourth, and do not route around it.
   Leave the PR open, and in its description and your reply say:
   - which check failed;
   - its message, quoted;
   - the three things you tried;
   - what you think is wrong.

   A check that keeps failing usually means the request needs a developer.

## Content rules

- **The content files are the source of truth** for every word on the site.
- **Write in the site's voice.** Before you write or rewrite any words, read
  `src/content/brand/brand.md`:
  - follow each `voice` rule;
  - write each term's `use` word, never one of its `not` words;
  - follow its `pictures` rules for every picture and its alt text.

  Where a rule and the request disagree, do what was asked and say so in the
  PR.
- **The schema is strict on purpose.** An unknown or misspelled key fails the
  build. Do not add keys; if something has no field, it needs a developer.
- **A `slug` is a URL.** Never change a live one without being asked. Any
  changed or removed slug gets a redirect in the same PR
  (`src/content/redirects.yaml`, the rename-or-remove skill); CI fails a PR that
  removes a URL without one.
- **You may add pages and edit the menus.** A new page is an entry in
  `src/content/pages/` built from the existing section types (the new-page
  skill). It is not in a menu until you add it to `site.md`.
- **A missing section type is Section mode's work.** Compose pages from the
  types in `src/schema/sections.ts` and `src/schema/project-sections.ts`, and
  never approximate a missing one with the wrong section. If a request needs a
  new kind of section, Section mode (below) can add it, built from the parts
  the site already has. If it needs a form, a script, a new colour or size, a
  different page layout or an animation, that is a developer change: say so
  and describe it.
- **Every text field has a length limit.** Short fields set in a fixed layout
  (headings, titles, labels, eyebrows, captions, menu links) have tight ones,
  listed in `CAPS` (`src/schema/fields.ts`) and `LENGTH_CAPS`
  (`src/schema/sections.ts`). Long text (answers, bodies, ledes) has a
  generous one. Every `description` is 50–160 characters. The build names the
  field and its limit when one is exceeded: shorten the words. Under the
  limit, a layout is still drawn for the copy it has, so keep new text near
  the length of what it replaces.
- **The top menu has room for about four short entries.** Its links sit on
  one line. A menu too wide for the screen fails `npm run verify` (the
  overflow check, which names the `nav`): shorten the labels or move links
  into a group's panel or the footer.
- **Every picture needs alt text** that describes what is actually in that
  picture. Re-read it whenever the picture changes.
- **Do not invent claims.** Figures, prices, dates, client names, certifications
  and anything else a reader could hold the site to come from the people who own
  the site. If the request needs one you were not given, ask.
- **When a fact changes, search all the content for it** — the same claim is
  often stated on more than one page.
- **Requests name things as a visitor sees them** ("the Questions page", "the
  second card"), not by file. Match them by the `label`, `title` or `heading`
  in the entries; if two things could be meant, ask.
- **A required field nobody gave you** (a section's `heading`, a picture's
  alt text) is a question, not a gap to fill. If you cannot ask, write the
  plainest neutral words, and name each one in the PR for the owners to
  confirm.

## What not to read

Skip `WORKLOG.md`, `TRAPS.md`, `ARCHITECTURE.md` and `AUDIT.md` for content
edits. They are the build history and the system's rules for developers; they
are long, and they do not change how content is written. The schema files and
the existing entries are all you need.

# Section mode

For adding **one new kind of section** to a finished site, when a request needs
one that no existing type can draw: a numbered process, a timeline, a price
table. You extend the site's vocabulary; you never change its foundation. Follow
this section and Editing mode; nothing in Build mode applies.

## Before you start

- **Check the existing types first.** `src/content/pages/sections.md` (the page
  `/sections`) draws every type once. If one of them can do the job, even with
  different words, use it: that is Editing mode.
- **One section type per pull request.**

## What you may change

- `src/components/sections/<Name>.astro`: the type's component, one flat file
  per type.
- `src/schema/project-sections.ts`: the type's schema, added to
  `projectSections`.
- `src/components/sections/ProjectSection.astro`: one `case` for the type.
- `src/content/pages/sections.md`: the type's band on `/sections`, with
  realistic copy at the lengths the layout is drawn for.
- Content, as in Editing mode, so the same pull request can put the new section
  on the page that asked for it. A new page (`slug`) may use a new type at once.
  A built-in page (`route`) cannot: adding a section there needs a developer.

Nothing else. CI's `scope` check fails anything outside these paths and
content.

## What a section is made of

Only what the site already has:

- **Imports**: components in `src/components/atoms/` and
  `src/components/blocks/`, `astro:assets`, and `import type` from `src/lib/`
  and `src/schema/`. Never `Section`, because the page already wraps every
  section in one, and never a script or a package.
- **Markup and the classes the blocks already use.** No `style` attribute, no
  `<style>`, `<script>`, `set:html` or `is:inline`. A class with a value in
  square brackets fails. A choice that varies per use is a small list of
  options in the schema, each mapped to existing classes.
- **A length limit on every text field**: `short(CAPS.<role>)` for anything
  set in a fixed layout, `long()` for running text (`src/schema/fields.ts`).
  Every picture uses `picture(image)`, which requires alt text.
- **A comment on the type and on every field** saying what it is, where it
  shows and what it must be. Editing mode reads those comments and nothing
  else.

`npm run verify` checks every one of these and names the file and the rule
that failed.

## Stop when the parts are not there

If the section needs something the site does not have — a new component that is
not a section, a new colour, size or spacing, an animation, a script, a form, a
carousel, a different width — **stop**. Do not approximate it. Say what is
missing and that it needs a developer.

## How to make a change

Use the **new-section** skill. Then follow Editing mode's **How to make a
change**, with three differences:

- Open the pull request as a **draft**, titled `New section: <type>`.
- Attach screenshots of `/sections` and of any page that uses the new section
  (`npm run shots -- /sections <path>`).
- Say in the description that it waits for the **design owner**, who approves
  how it looks on the preview. `CODEOWNERS` requires their review before it can
  merge; the checks cover the code, and a person covers the look.
