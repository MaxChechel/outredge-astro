# outredge-system

The Outredge dev system for Astro marketing sites, and the reference
implementation of it. **Every client project starts as a copy of this repo.**

It is not a component library. It is a set of rules with just enough code to
prove they hold — a token layer that makes illegal styling fail to compile, a
page grammar with one parent, and a verification harness that refuses to report a
pass it cannot account for.

The rules live in **[ARCHITECTURE.md](ARCHITECTURE.md)**. That document is law
here and in every project copied from here. This file is how to run the thing.

---

## Stack

| | |
| --- | --- |
| **Astro**, latest stable | static output, `build.format: 'file'` for extensionless URLs |
| **Tailwind CSS v4**, CSS-first | `@theme` in CSS, no config file. The stock scales are killed — `p-4` and `text-slate-500` do not compile |
| **TypeScript**, strict | `astro check` runs in `npm run verify` |
| **Content collections + MDX** | Zod `.strict()`, CMS-shaped from the first commit |
| **Cloudflare Pages** | `_headers` in repo, `_redirects` generated from content; forms via a Pages Function |
| **Zero client JS by default** | measured, not assumed. Currently 1,268 B gzipped across the whole site |

Dependencies are default-no: `astro`, `@astrojs/mdx` and `zod` in
`dependencies`, and four dev tools that do not ship. Each one is justified in the
commit that added it.

---

## Commands

```bash
npm install

npm run dev               # /styleguide is always routed in dev
npm run build             # production: the styleguide route is NOT emitted
npm run build:styleguide  # includes /styleguide — what verify is pointed at
npm run preview           # serve the last build

npm run verify            # the §9 pass. Every commit. Fast, hermetic, never doubted.
npm run lighthouse        # the §9 gate audit, behind wrangler pages dev. Every phase gate.
npm run check             # astro check on its own
npm run springs           # regenerate the linear() spring easings
npm run shots -- /a /b    # phone and desktop screenshots of those pages, for a PR
```

### `npm run verify`

Builds with the styleguide on, serves it, and runs every §9 check against the
real output:

| check | what it asserts |
| --- | --- |
| `astro check` | zero type errors, zero warnings |
| contrast matrix | every text token on every background in every theme clears 4.5:1, computed **from the built CSS**; control boundaries clear 3:1 |
| dead classes | every class that reaches the browser resolves to a rule, matching built HTML against built CSS. A class that styles nothing fails the run |
| unused rules | the other direction: every class the built CSS targets is used by some shipped build's markup or set by a shipped script. The scanner reads comments as text, so naming a utility in prose ships its rule; the residue that existed when the check was written is declared by exact name |
| arbitrary values | every arbitrary utility in the built CSS — `p-[13px]`, `max-w-(--x)`, `[mask-type:alpha]`, `max-[600px]:` — is declared with a reason in `ARBITRARY_BY_DESIGN`, used once in `src/`, and still compiled. One that reads a token kept out of `@theme` (`max-w-(--container-narrow)`) fails as a leak and cannot be declared: it rebuilds what token placement forbids |
| JS census | every script in `dist` is named, justified and inside its gzipped budget. An undeclared one fails the run |
| overflow + structure | no horizontal overflow at 320/360/390/430/1024/1440 and at the first pixel of every breakpoint (480/768/992/1312, read from the `--breakpoint-*` tokens), exactly one `h1` and it is the first heading, zero heading skips, every image with dimensions and a non-null alt |
| keyboard | real Tab presses: every enabled control reachable, every focus visible, no ARIA impostors |
| reveal contract | every scroll-reveal group: visible with scripting off, visible under reduced motion, revealed by the head failsafe when the module throws, and arriving when scrolled to |
| axe-core | wcag2a/aa, 21a/aa, 22aa and best-practice, at 390 and 1440, zero violations |
| Turnstile fit | on the configured build, the live widget renders and its frame stays inside its column at every width — measured in pixels, because the frame is in a closed shadow root the DOM cannot see into. **Needs the network** |
| build contracts | rules the compiler cannot enforce, asserted against the built HTML and source: a form with no configured endpoint ships disabled, `as` is reserved for Section, a production build emits no styleguide route, every build ships a noindexed `404.html`, `llms.txt` is well-formed and links only built, indexable pages on the canonical origin, the sitemap lists every built indexable page and nothing else, every redirect is sound (target built, no duplicate, chain, loop or shadowed page), every behaviour script is imported by the block that needs it, every section type, base and project, is drawn on `/sections`; a project section component imports only atoms, blocks, `astro:assets` and types, and carries no `style`, `<style>`, `<script>` or `set:html`; every section field of free text has a maximum length; no component but `ClientLogo` (declared, with its reason) has an inline `style`; no CSS sets the `text-wrap` shorthand; `PAGES` covers every static page, every dynamic route family and every page added as content, and the reveal module runs before DOMContentLoaded on every page that reveals |

Two more run in CI on every pull request, beside `npm run verify`, because they
compare the PR with its base rather than with itself:

| check | what it asserts |
| --- | --- |
| `edit-scope.mjs <base>` | an edit stays in one of two lanes. **Content**: `.md`/`.yaml` under `src/content/` and pictures in the named folders under `src/assets/`, never an `.mdx`, a component or a script. **Section**: content plus Section mode's paths (`src/components/sections/*.astro`, `src/schema/project-sections.ts`), which passes and says it needs the design owner (`CODEOWNERS`). Anything else fails. Skipped by the `dev-change` label |
| `urls.mjs <base>` | no URL the base branch published has disappeared without a redirect, comparing the two builds' sitemaps. Not skippable |

Two tools are run by hand rather than by CI. Neither one passes or fails the site:

| tool | what it reports |
| --- | --- |
| `npm run distdiff -- <ref>` | every way the working tree's build differs from `<ref>`'s: files outside `_astro/` byte for byte, `_astro/` assets by content (a renamed chunk with the same bytes is not a difference; a changed rule behind an unchanged name is), and each differing page as a tag-per-line diff. Exit 0 identical, 1 different. Run it on every refactor, dependency bump and template upgrade: a change meant to alter nothing must come back identical, and every difference a change does make is either a bug or a decision you record |
| `npm run shots -- <paths>` | a full-page picture of each path at 390 and 1280 px, from the production build, into `.verify/shots/`, with reduced motion on and every lazy image loaded. A path the build does not have is an error, not a picture of the 404. Editing mode attaches these to its PR description (AGENTS.md, step 4) |

**Every check reports its own executed count, and a check reporting zero fails
the run even with zero failures.** A verification that cannot say how much it
verified has not verified anything — this system has shipped a green result from
a broken harness before, and the counting is the fix.

| referent guard | before any rendered check: the port under test is serving *this* build, proven by byte comparison |

**Every check has demonstrated its own failure mode.** A harness that has never
failed is a harness nobody has tested, so each check was fault-injected — the
thing it exists to catch was introduced, the check failed with a legible message
and exit 1, and the fault was reverted. Two of those injections found bugs in the
harness itself. A new check does not count as part of the pass until it has done
the same.

**And every check verifies its referent.** `npm run verify` refuses to start
against a port it did not open, and compares the served bytes against `dist/`
before any browser check trusts what it finds there. This is not paranoia: a
preview daemon left running by another repository once held this port, and the
harness reported 77 page/width checks and 22 axe runs — all passing, all about
somebody else's website. Counting how much you verified is necessary and not
sufficient; you also have to know what you verified.

Needs Node 24 (`.nvmrc`) and Google Chrome. Set `CHROME=/path/to/chrome` if it is
somewhere unusual. `PORT=4331 npm run verify` serves and measures on 4331; each
check's Chrome takes a free debugging port and a profile under `.verify/chrome/`,
so two checkouts can verify at the same time.

CI runs the same command on a clean checkout (`.github/workflows/verify.yml`).
That is the run to believe: a developer machine is not a clean room — a stray
`~/node_modules/@types/node` once made `astro check` pass locally for two months.

### `npm run lighthouse`

Deliberately **not** part of `verify`. Verify's contract is fast and
deterministic; an environmental audit inside it would teach people to tolerate
flakiness in the one command that must never be doubted. So:

- **`verify` runs on every commit.** Hermetic, ~30s, exit code is the truth.
- **`lighthouse` runs at every phase gate.** It builds, serves through
  `wrangler pages dev` — which is what makes `_headers`, `_redirects` and the
  Pages Functions real rather than approximated — and audits mobile.

It is scripted rather than performed by hand, because a gate number nobody can
reproduce is a number nobody should record. Both CLIs are fetched by pinned
`npx --yes`: gate-only, large, and every project copied from this template would
otherwise pay for them on `npm install`. The pin is what makes it reproducible.

Reports land in `.verify/lighthouse/` (gitignored). Record the scores in
`WORKLOG.md` with the standing caveat that they are **pre-CDN and measured on a
developer machine** — the production figure is measured against the real host
after deploy.

---

## New client project — the checklist

Work top to bottom. **Run `npm run verify` after step 3 and again at the end**;
the contrast matrix is what tells you whether the rebrand is shippable, and it
tells you by name.

### 1. Copy the template, then edit `src/consts.ts`

```bash
git clone <this repo> client-name && cd client-name
git rev-parse HEAD       # the template commit this project starts from
rm -rf .git && git init
```

**Write that commit down** in the project's first commit message and first
WORKLOG entry ("copy of outredge-system <sha>"). It is the base every later
template upgrade diffs from ([UPGRADING.md](UPGRADING.md)), and the history that
would have recorded it is the `.git` you just deleted.

**Edit `src/consts.ts` first, before anything else.** It holds everything that is
true about the site rather than about the system — name, description, canonical
origin, locale, noindexed routes — and `BaseLayout`, `src/lib/urls.ts`,
`robots.txt`, `sitemap.xml`, `llms.txt` and `astro.config.mjs` all read it. One
file, so a staging origin cannot survive into a production canonical tag. The
origin is **the host that answers 200**: if the apex redirects to `www`, it is
`www`.

Then set `name` in `package.json`.

### 2. Replace the primitives

Everything a rebrand touches is marked `PROJECT: replace`. Find all of it:

```bash
grep -rn "PROJECT: replace" src/ astro.config.mjs scripts/
```

In `src/styles/global.css`:

- the **neutral ramp** (`--gray-0` … `--gray-1000`) from the client's Figma
  variables;
- the **accent primitives** (`--accent-500`, `--accent-300`) — **two steps, not
  one.** An accent that clears 4.5:1 as text on white is far too dark to clear it
  on near-black.

### 3. Re-derive both themes

Not a find-and-replace. The semantic tokens in §2 and the `[data-theme]` blocks
in §3 point at ramp steps, and the right steps for a new ramp are different
steps. Work through the six dark-derivation rules written at the head of §3 —
dark is not inversion, elevation is lightness, lines lighten, shadows become
borders, the accent is re-picked, verify then ship.

```bash
npm run verify
```

The contrast matrix fails by name on any pair below threshold. **If a text token
cannot clear AA, move the ramp — never ship a decorative-but-failing step.**
This system deleted a "faint" text token once for exactly that reason.

### 4. Fonts

Drop source faces in `src/assets/fonts/source/`, list only the weights the design
actually applies in `scripts/subset-fonts.py`, subset them, then declare the
output in `astro.config.mjs`'s `fonts` block and uncomment `<Font>` in
`BaseLayout`. Astro emits the `@font-face` and the metric-matched fallbacks,
which are the CLS insurance.

### 5. Logo

Replace the path data in `src/components/atoms/Logo.astro`, keeping the
`currentColor` fills — that is what makes the mark follow the theme. Client
wordmarks go in `src/assets/clients/` for `ClientLogo`; narrow its `slug` prop
from `string` to a union of the real filenames while you are there.

Then the icons: put the client's MARK (not the wordmark) in
`src/assets/brand/icon.svg` as one path in a square viewBox, and run
`node scripts/build-icons.mjs`. It writes `favicon.svg` (one file that follows
the OS colour scheme), `favicon.ico` and `apple-touch-icon.png` into `public/`
in the ink of the primitive ramp, and you commit them. Re-run it after a rebrand
of the ramp.

### 6. Content collections

Define the real collections in `src/content.config.ts` from the `items` pattern,
and delete `items` once nothing references it.

- **`slug` is a schema field, never the entry id.** A filename that happens to
  equal its slug makes an id lookup work today and fail silently the day a CMS
  loader makes the id a document id. Astro's `glob()` loader ALSO reads a `slug`
  field as the entry id by default, and on a duplicate keeps one entry — with a
  `[WARN]` if the two files differ, and with nothing at all if one is a copy of
  the other. So every `glob()` here passes `generateId: idFromPath`
  (`content.config.ts`): both files survive, and the adapter's duplicate check
  fails the build naming them.

- **Write the Zod schema as the future CMS schema** — same field names, types,
  optionality. The point is that swapping `glob()` for a Sanity loader later
  changes one line.
- **One adapter per collection** (`src/lib/items.ts` is the model). Components
  take view models and never a `CollectionEntry`, so the CMS swap touches one
  file.
- `.strict()` everywhere. An unknown frontmatter key is a typo or a half-finished
  rename, and either way it should fail the build.
- **Type the adapter with the schema's own inferred type**, never
  `CollectionEntry`: its `data` is `any` here, so an annotation with it checks
  nothing. Name each schema, export `z.infer<…>` beside it (`ItemData`), and read
  `data` through that — `content.config.ts` and `items.ts` show it.

### 7. Build the pages

A page is **a stack of `<Section>`** with atoms and blocks inside. That is the
whole grammar. Below Section there is no `max-w-container-*`, no `px-*`
recreating gutters, no `py-*` recreating section rhythm, no `mx-auto` — and most
of those do not compile, which is deliberate.

**The words are content.** Every page reads its hero and its sections from its
entry in `src/content/pages/` through `src/lib/site.ts`, and draws them with
`PageHero` and `SectionStack`; the menus and shared labels are
`src/content/site/site.md`. A page file says how a page is put together, never
what it says.

The base section set is items, faq, cta, logos, prose, split, features, cards,
stats and quote; `/sections` (`src/content/pages/sections.md`) draws each one,
so the harness sweeps all of them. There is no hero type: a page's hero is its
entry's own fields. A `prose` section draws the entry's Markdown body, checked
against a closed list of tags in `src/lib/site.ts` (`PROSE_TAGS`). The example
pages, `/faq` and `/sections`, describe the template; a client project replaces
them. A page that needs a new kind of section gets a **project type**
(ARCHITECTURE §13, Section mode in `AGENTS.md`, the new-section skill): a
schema in `src/schema/project-sections.ts`, a component in
`src/components/sections/`, a branch in `ProjectSection.astro` and a band on
`/sections`. `astro check` fails until the branch exists, and every new page
may use the type at once. The template ships one, `steps`, as the worked
example: keep it, or remove its four parts together.

Add every new page FILE to `PAGES` in `scripts/verify/lib/cdp.mjs`. **A page
that is not in that list is a page nothing verifies** — and the build contracts
fail until it is (for a dynamic route, one page per shape it renders). Pages
added as content (`slug` entries, built by `src/pages/[slug].astro`) and posts
(`src/content/posts/`, built by `src/pages/posts/[slug].astro`) are read into
the list automatically, and every one is swept.

A new page joins `sitemap.xml` and `llms.txt` by existing — both read one route
list, `src/lib/routes.ts`. Its name in `llms.txt` is its entry's `label`, else
its label in the menus; a page in neither is named by its path. Posts get their
own `## Posts` list there, newest first, each with its description. `noindex: true`
on an entry — or a path in `SITE.noindex` — keeps it out of all three of the
robots tag, the sitemap and llms.txt: one rule, `isNoindexedPath`.

The first section on a page takes `spaceTop="nav"`. Scroll reveal is opt-in per
Section (`reveal`), never on the first section, and its direct children are what
arrive — see §12.2 and the comment on Section's `reveal` prop.

### 8. Forms

`functions/api/contact.ts` is a template and ships inert. Set
`TURNSTILE_SECRET_KEY`, `LEAD_TO`, `LEAD_FROM` and a provider key in the Pages
environment, point `sendLead()` at the right hop, and **verify one real
submission end to end before enabling the form.** It ships visibly disabled on
purpose: an unconfigured endpoint silently swallowing an enquiry is the most
expensive failure a marketing site has.

### 9. Deploy

- Cloudflare Pages, build command `npm run build` (**not**
  `build:styleguide` — production must not emit the styleguide).
- **Connect the Pages project to the GitHub repo (human setup).** Set the
  production branch to `main`, so every merge deploys and nothing else does,
  and turn preview deployments on for pull requests. The host then posts a
  preview link on each PR. Editing mode's review depends on that link: the
  person who merges reads the change there, not in the diff.
- `public/_headers` ships as-is unless a third-party script needs the CSP
  widened. Widen it deliberately and say why.
- Redirects are content: `src/content/redirects.yaml`, written to
  `dist/_redirects` at build by `src/pages/[redirects].ts`. It ships as `{}`.
  Fill it from the **real** list of indexed URLs — export them from Search
  Console and the old CMS, do not guess. §8's rule is that old URLs 301, never
  404.
- Secrets are environment variables. Nothing secret enters this repo.
- After the first deploy, `curl -sI https://<origin>/no-such-page` must answer
  **404**. `src/pages/404.astro` is what makes it; without `404.html` Cloudflare
  Pages answers every unknown URL with the home page and a 200. The build checks
  the file exists; only the deployed host can show the status.
- **GitHub (human setup):** Actions enabled; a `dev-change` label created
  **before the first pull request** (a PR opened before the label exists runs
  the content-only path and fails on any code change; adding the label later
  re-runs it); and branch protection on `main` requiring all three jobs from
  `.github/workflows/verify.yml` — `scope`, `urls` and `verify`.
- **Turn on "Do not allow bypassing the above settings" once the client's
  repo has a second person who can approve.** Until then an owner merging
  their own PR needs the bypass. After that, the bypass only lets someone
  skip the checks, so it should go. The template's own repo leaves it on,
  because it has one maintainer.

### 10. Verify, then hand over

```bash
npm run verify
```

Then Lighthouse mobile on the homepage and the heaviest page, behind real host
config. **100/100/100/100 is the bar**, and the numbers get recorded.

**Look at every image asset, full size, before launch.** A design export can
bake the design file's placeholder frame — a dashed stroke — into the pixels,
and on the page it reads as a CSS hairline. No check catches it: a detector
would be a heuristic over photographs, and false positives are certain. This is
a person's job.

**Then switch the project to Editing mode.** In `AGENTS.md`, change the line
`**Default mode: Build.**` to `**Default mode: Editing.**` — the one change.
From then on an agent working for the client's team follows Editing mode and
its skills (`.claude/skills/`): content through pull requests, nothing else,
enforced by the `scope` job. Developers name Build mode explicitly. Before
handing over, check that the `dev-change` label exists and that branch
protection requires `scope`, `urls` and `verify`.

**Fill in `EDITING.md` and give it to the client's team.** It is their guide
to getting a change onto the site, in their words. Every
`PROJECT: replace` in it is a name only the project knows: where they talk
to Claude, what the items are, who the developer is.

**Hide the section gallery.** In `src/content/pages/sections.md` set
`noindex: true`, and take `/sections` out of `site.md`'s menus. The robots
tag then says noindex and the sitemap and `llms.txt` leave it out. Keep the
page reachable: it is the client team's catalogue of what they can compose,
and where every new section type is reviewed. **Do not block it in
`robots.txt`.** A blocked page is never crawled, so the noindex is never
read, and a linked URL can still be indexed.

**Check the protection is real, and write the answers in the project's
WORKLOG:**
- Who owns the repo: the client's organisation or ours.
- Its GitHub plan.
- Whether branch protection and required code-owner reviews are actually
  enforced. On a **private repo on GitHub Free they are not**: the rules can
  exist on paper and enforce nothing. That needs Pro, Team or Enterprise, or
  a public repo.
- Who the code owner is. Replace `@PROJECT_design_owner` in
  `.github/CODEOWNERS` with the design owner's login or team, and turn on
  "Require review from Code Owners" in branch protection. Until both are done,
  a Section-mode PR needs nobody's approval of how it looks.

A PR cannot be approved by its own author. The client's own Claude pushes as
the client, so a code owner on our side can approve. Where we push, we
push as a bot identity (a GitHub App), never as the code owner's own
account.

**Write `src/content/brand/brand.md` with the people who own the site.**
Editing mode reads it before writing any words: how the site sounds, the
terms it uses and avoids, and what its pictures show. The template's copy
describes the template's own voice, and every line of it is meant to be
replaced.

---

## Repo map

```
ARCHITECTURE.md          the rules. Law.
AGENTS.md                the agent operating contract, Build mode then Editing
                         mode (CLAUDE.md symlinks to it)
.claude/skills/          the Editing-mode skills: update-copy, faq-edit,
                         new-item, new-post, swap-image, new-page,
                         rename-or-remove
src/consts.ts            site identity — the first file a new project edits
WORKLOG.md               append-only: decisions, reasoning, bugs with root cause
UPGRADING.md             pulling template changes and dependency upgrades into
                         a live project
EDITING.md               for the client's team: how to get a change onto the
                         site, in their words. A project fills in its names
TRAPS.md                 traps with no code to sit beside, and where every
                         other one lives
.nvmrc                   the Node major (24); CI reads it
.github/workflows/       verify.yml — scope, urls, and `npm run verify` on a
                         clean checkout
src/styles/global.css    the single source of truth for every token.
                         In this repo it is also documentation — every layer
                         opens with its rule and the trap that rule avoids.
src/styles/springs.css   GENERATED by scripts/springs/. Do not hand-edit.
src/components/
  Section.astro          the page grammar. The only page-level parent.
  PageHero.astro         a page's opening Section, from its content entry
  SectionStack.astro     a page's sections, in the order its entry lists them
  RevealScript.astro     loads the reveal module; Section renders it only when
                         a section sets `reveal`
  atoms/                 Button, TextLink, FormField (text · textarea · select ·
                         checkbox · radio), Logo, ClientLogo, VisuallyHidden,
                         JsonLd
  blocks/                SectionHeader, Actions, Faq, CtaBanner, LogoStrip,
                         ItemCard, Split, FeatureGrid, CardGrid, Stats, Quote,
                         PostList
  mdx/                   Figure, Clip, Lede — content vocabulary, MDX only
  sections/              this site's own section types (Section mode):
                         ProjectSection (their switch), Steps (the example)
  shells/                BaseLayout, Nav, Footer
src/scripts/             one vanilla module per behaviour, loaded once per page
src/lib/                 urls, media, routes (the one page list the sitemap
                         and llms.txt read), and the collection adapters:
                         items.ts, site.ts (pages, menus, the noindex rule),
                         posts.ts
src/content.config.ts    collections. CMS-shaped from the first commit.
src/schema/fields.ts     the shared field kit: CAPS, short(), long(), picture, action
src/schema/sections.ts   the base section types a page is built from
src/schema/project-sections.ts  this site's own section types (Section mode)
src/content/
  pages/                 every page's words: built-in routes and new pages
  site/site.md           shared labels and the menus
  items/                 the items collection (.md editable, .mdx developer-owned)
  posts/                 one Markdown file per post, at /posts/<slug>
  brand/brand.md         the site's voice, terms and picture rules; Editing
                         mode reads it before writing a word
  redirects.yaml         old URLs → new. `{}` when there are none
src/pages/
  [slug].astro           every page added as content
  posts/                 index.astro (the list, newest first) and [slug].astro
  [redirects].ts         writes dist/_redirects from redirects.yaml
  404.astro              what makes an unknown URL answer 404 on Pages. Keep it.
  sitemap.xml.ts,        generated from consts and src/lib/routes.ts —
  llms.txt.ts,           never written out
  robots.txt.ts
  _styleguide.astro      env-gated: injected in dev and with INCLUDE_STYLEGUIDE=1,
                         emitted by no production build
functions/api/           Cloudflare Pages Functions
public/_headers          security + cache policy
scripts/verify/          the §9 harness. Part of the repo, never a scratch
                         script in /tmp — that rule is paid for. edit-scope.mjs
                         and urls.mjs are the CI-only PR checks; distdiff.mjs
                         compares two builds by hand.
scripts/springs/         generates the linear() spring easings
scripts/*.py             font subsetting, poster grabbing, video staging
```

## Conventions worth knowing before you type

- **The Tailwind scanner reads source as text.** `` class={`text-${size}`} ``
  generates nothing and silently styles nothing. Props map to complete, literal
  class strings, always.
- **A token namespace is a fact about Tailwind, not a preference.**
  `--spacing-*` generates `p-*`/`gap-*`; `--transition-duration-*` generates
  `duration-*`. Get one wrong and the variable still emits while the utility
  never does. Verify against built output.
- **Three token groups sit outside `@theme` on purpose** — semantic colours, the
  type scale, the layout tokens — so that `bg-primary`, `text-2xl` and
  `max-w-main` do not exist. See ARCHITECTURE §2.1.1.
- **`as` is reserved for `Section`.** An `as` prop on a leaf component silently
  discards its entire `Props` type. Leaves take `headingLevel`.
- **A card is a pattern, not a component**: `bg-surface` + `border-line` +
  `rounded-md` + padding from the spacing scale.
- **Springs are the default**, and they cost zero JavaScript.
