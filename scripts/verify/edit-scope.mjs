// EDIT-SCOPE CHECK: a content change may only touch content.
//
// In Editing mode (AGENTS.md) whoever edits the site — a person, or their own
// Claude — works through pull requests. The schema (src/content.config.ts) and
// `npm run verify` decide whether a content change is VALID; this decides
// whether the change is CONTENT at all. Without it, an agent asked to "make the
// FAQ look tighter" can reach into a component or global.css, verify can pass,
// and the system drifts one green PR at a time.
//
// So the rule is an allowlist of paths, read from the PR's diff against its
// base. Anything outside it fails, with the offending paths printed. A PR that
// genuinely needs code is a developer change and says so with the `dev-change`
// label, which the workflow reads before running this at all.
//
// A guard against drift, not against a hostile actor: anyone with write access
// can add the label. That is the right trade for a team editing its own site;
// the label makes "this PR changes the system" a visible decision instead of a
// side effect.
//
// Usage: node scripts/verify/edit-scope.mjs <base-ref>   (e.g. origin/main)
// Exit 0 every change is content, 1 something is not, 2 the check could not run.

import { spawnSync } from 'node:child_process';

/**
 * What a content edit may touch, each with the reason it is content.
 *
 * MDX IS NOT CONTENT HERE, even under src/content/. A Markdown entry can only
 * hold words and the fields its schema allows; an MDX entry can `import` any
 * component and render it with any props — which is code. So the collections
 * an editor works in load `.md` files only (pages, site), and the MDX items are
 * developer-owned: a content PR that touches one fails, by name.
 *
 * PROJECT: a new picture folder that content points at is added to PICTURES.
 */
const PICTURES = ['items', 'clients', 'pages', 'posts'];
const RULES = [
  {
    match: /^src\/content\/.*\.mdx$/,
    allowed: false,
    why: 'An MDX entry can import a component — that is code, so it is a developer change.',
  },
  {
    match: /^src\/content\/.*\.(md|ya?ml)$/,
    allowed: true,
    why: 'Collection entries: every field is checked by a .strict() schema.',
  },
  {
    match: new RegExp(`^src/assets/(${PICTURES.join('|')})/[^/]+\\.(avif|webp|jpe?g|png|svg)$`),
    allowed: true,
    why: 'Pictures that content points at; alt text is required by the schema.',
  },
];

const base = process.argv[2];
if (!base || base.startsWith('-')) {
  console.error('edit-scope: pass the base ref, e.g. `node scripts/verify/edit-scope.mjs origin/main`.');
  process.exit(2);
}

// `--no-renames`: git detects renames by default, and `--name-only` then prints
// only the DESTINATION. Moving src/components/blocks/Faq.astro into
// src/content/ would list one allowed path and hide the deletion of a
// component. With renames off, a move is a delete plus an add, and both paths
// are checked.
//
// `-z`: without it git quotes any path with unusual bytes
// ("src/assets/items/caf\303\251.webp"), and the leading quote fails the
// allowlist for a file that is content. NUL-separated output is the path
// exactly as it is on disk.
const diff = spawnSync('git', ['diff', '--name-only', '--no-renames', '-z', `${base}...HEAD`], { encoding: 'utf8' });
if (diff.status !== 0) {
  console.error(`edit-scope: git diff against ${base} failed.\n${diff.stderr}`);
  process.exit(2);
}

const changed = diff.stdout.split('\0').filter(Boolean);
if (changed.length === 0) {
  // A pass with nothing examined is not a pass (§9).
  console.error('edit-scope: the diff is empty, so nothing was checked. Is the base ref right?');
  process.exit(2);
}

const verdict = (path) => RULES.find((rule) => rule.match.test(path));
const outside = changed.filter((path) => !verdict(path)?.allowed);

console.log(`edit-scope: ${changed.length} changed file(s) checked against the content allowlist.`);
if (outside.length) {
  console.error('\nedit-scope: FAILED. These files are outside what a content edit may change:\n');
  for (const path of outside) {
    const rule = verdict(path);
    console.error(`  ${path}${rule ? ` — ${rule.why}` : ''}`);
  }
  console.error(
    '\nIf the request really needs a code change, it is a developer change: revert these files' +
      '\nand ask a developer, or (developers only) add the `dev-change` label to this PR.',
  );
  process.exit(1);
}
console.log('edit-scope: passed. Every change is content.');
