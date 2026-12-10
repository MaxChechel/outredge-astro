# Upgrading a live project

For the developer who looks after a client site built from this template. Two
kinds of upgrade, one method:

- **Template changes**: fixes, checks, section types and rules added to
  outredge-system since the project was copied from it.
- **Dependencies**: Astro, Tailwind, zod and the dev tools, once a year or when
  an advisory lands.

The method for both is the same. Work on one branch, one commit per change.
Make `npm run verify` pass, then run `npm run distdiff -- main`, and explain
every difference it reports in the project's WORKLOG. A difference nobody can
explain is a bug until shown otherwise.

The project is probably in Editing mode by now (`AGENTS.md`). An agent doing
this work must be told **Build mode** by name.

---

## Before you start

**Find the template base**, the outredge-system commit the project was copied
from. The README checklist records it in the project's first commit message
and first WORKLOG entry ("copy of outredge-system `<sha>`").

If nobody wrote it down, recover it. Take the template commits from around the
date of the project's first commit. Diff each one against the project's first
commit, over files projects rarely touch (`scripts/verify/`,
`src/components/Section.astro`). The commit with the smallest diff is the base.
Record it now, so the next upgrade does not have to do this again.

**Start from a green `main`.** Run `npm run verify` on it before you change
anything. A failure that was already there is not this upgrade's to explain.
Record it and fix it first, on its own.

---

## Pulling template changes

A project is a copy, not a fork: `rm -rf .git` cut the history. Fetching the
template still gives git the template's file versions, and with them
`git apply -3` merges a template diff into the project's own changes. Where
both changed the same lines, it leaves ordinary conflict markers.

```bash
git remote add template <outredge-system URL>    # once per project
git fetch template
git switch -c template-upgrade main

BASE=<the template base>
git log --oneline $BASE..template/main           # what changed, one line each
git diff --stat $BASE template/main              # which files
```

### 1. Read the rulings, not just the diff

Read the template's WORKLOG entries since the base. A diff shows what
changed; the WORKLOG says why, and what was decided against. For each ruling,
decide whether it applies to this project. If it does not, add an entry to
the project's `AUDIT.md` with the reason. A ruling that is skipped without a
record will be re-litigated by the next upgrade.

### 2. Apply by area, one commit each

```bash
git diff $BASE template/main -- scripts/verify .github | git apply -3
```

| take from the template | never take; the project owns it |
| --- | --- |
| `ARCHITECTURE.md`: replace it whole; it is the canonical copy | `src/consts.ts` |
| `AGENTS.md` (keep the project's **Default mode** line) | `src/content/**`, `src/assets/**`: the client's words and pictures |
| `TRAPS.md`, `UPGRADING.md` | the token **values** in `src/styles/global.css`: primitives, themes, fonts. Take the rules and comments, keep the values |
| `scripts/verify/`, `scripts/springs/`, `.github/` | `public/` fonts, logo, favicon |
| `.claude/skills/` | `WORKLOG.md`, `AUDIT.md`: the project's own record |
| `src/components/`, `src/lib/`, `src/pages/` | `EDITING.md` once filled in (take the template's changes to its wording, keep the project's names) |
| `src/content.config.ts`, the base half of `src/schema/sections.ts` | the project half of `src/schema/sections.ts` |
| `package.json` ranges and scripts (keep `name` and any project dependency `AUDIT.md` justifies) | |

Take one area per commit, and build and check each commit on its own.
A component the project restyled after copying is where conflicts land.
Resolve each one by keeping the project's design decision and the template's
fix. If both cannot stand together, record which one won in `AUDIT.md`.

**Never resolve a conflict in a check by taking the weaker side.** A
template check that fails on the project has found something. Fix the
project, or argue the check is wrong in the WORKLOG. Do not keep the
project's older, looser copy.

### 3. Schema changes reach the content

When `src/content.config.ts` or the section types change, the build names
every entry that no longer fits. A new required field is a question for the
site's owners, not a gap to fill. The Editing-mode rule applies: **do not
invent claims**. A slug the change renames or removes gets a redirect in
`src/content/redirects.yaml`. The `urls` job fails the PR without one.

### 4. Re-read the deviations

`ARCHITECTURE.md` is now the template's current text. Read each entry in
the project's `AUDIT.md` against it. Some deviations have become the rule,
some have become unnecessary, and a few may now be forbidden outright.
Update each entry to say which.

### 5. Check

```bash
npm install                    # if package.json or the lockfile changed
npm run verify
npm run distdiff -- main       # every way the built site differs from main's
npm run lighthouse             # if anything that ships changed
```

Every difference `distdiff` reports goes into the WORKLOG entry with its
cause. Most will be the template fixes you meant to take. Anything else is a
bug, or a decision you record.

### 6. Record and open the PR

Add a WORKLOG entry titled "outredge-system `<base>` → `<new sha>`". It
lists what was taken, what was declined and why (with its `AUDIT.md`
entry), the measured numbers, and each `distdiff` difference. **The new
sha is the next upgrade's base.**

Open the PR with the `dev-change` label, because the `scope` job fails any
non-content change without it. `urls` and `verify` run as always. A person
merges.

---

## Dependencies

Check the template first. If outredge-system has already made this upgrade,
pull its commit as above: its WORKLOG has the differences already explained.

```bash
npm outdated
npm audit
```

1. **Within the ranges first.** Raise the minimums in `package.json` to the
   fixed versions, then run `npm update` for the transitive set. Commit that
   on its own.
2. **Majors one at a time**, each on its own branch with its own commit, after
   reading its changelog. A major blocked upstream is recorded and left. For
   example, `astro check` refuses TypeScript 7 until TypeScript 7.1 and
   `@astrojs/ts-content-mapper` are stable (template WORKLOG, 2026-12-10).
3. **Node moves as a pair**: `.nvmrc` and `@types/node` change together, and
   CI reads `.nvmrc`.
4. **An advisory with no clean fix** is either accepted with a reason or
   overridden with a reason. Write it down either way. For example, the five
   moderate css-what advisories under svgo were accepted because svgo runs at
   build time, on SVGs that came through a reviewed PR.
5. **Check each step**: run `npm run verify`, then
   `npm run distdiff -- main`, then `npm run lighthouse`. Upstream changes
   show up as differences too. Astro 7.4 stopped writing image originals no
   page used, and Tailwind 4.3.5 prints `var(--x, )` where 4.3.3 printed
   `var(--x,)`. Each one gets a line saying what it is and why it is
   harmless, or it is the bug.
6. **A new dependency** is default no: justify it in the commit that adds it,
   and in `AUDIT.md` if the template does not have it.

The dependency task in the template's WORKLOG (2026-12-10) is a worked
example of all six steps.
