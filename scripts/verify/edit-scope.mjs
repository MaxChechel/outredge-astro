// EDIT-SCOPE CHECK: a change made by editing stays in its lane.
//
// In Editing mode (AGENTS.md) whoever edits the site — a person, or their own
// Claude — works through pull requests. The schema (src/content.config.ts) and
// `npm run verify` decide whether a change is VALID; this decides which KIND of
// change it is. Without it, an agent asked to "make the FAQ look tighter" can
// reach into a component or global.css, verify can pass, and the system drifts
// one green PR at a time.
//
// Three lanes, read from the PR's diff against its base (§13):
//
//   content   only content paths. Passes.
//   section   content plus Section mode's paths: one new section type's
//             component and schema. Passes, and says it needs the design
//             owner, whose review CODEOWNERS and branch protection require.
//   anything  else fails, with the offending paths printed. A PR that
//             genuinely needs code is a developer change and says so with the
//             `dev-change` label, which the workflow reads before running this.
//
// A guard against drift, not against a hostile actor: anyone with write access
// can add the label. That is the right trade for a team editing its own site;
// the label makes "this PR changes the system" a visible decision instead of a
// side effect.
//
// Usage: node scripts/verify/edit-scope.mjs <base-ref>   (e.g. origin/main)
// Exit 0 the change is in the content or section lane, 1 it is in neither,
// 2 the check could not run.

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

/**
 * Section mode's paths (§13): one section type is a component and a schema.
 * ProjectSection.astro, the project types' switch, is a component in the same
 * folder. Flat files only: a folder in src/components/sections/ is not a
 * section type, and verify's section contracts fail it too.
 */
const SECTION_RULES = [
  {
    match: /^src\/components\/sections\/[^/]+\.astro$/,
    why: "A section type's component, or the project types' switch. Verify checks it imports only the kit and draws only classes.",
  },
  {
    match: /^src\/schema\/project-sections\.ts$/,
    why: "The project section types' schemas. Verify checks every field is capped.",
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
const isContent = (path) => verdict(path)?.allowed === true;
const sectionRule = (path) => SECTION_RULES.find((rule) => rule.match.test(path));

const section = changed.filter((path) => !isContent(path) && sectionRule(path));
const outside = changed.filter((path) => !isContent(path) && !sectionRule(path));

console.log(`edit-scope: ${changed.length} changed file(s) checked against the content and section lanes.`);
if (outside.length) {
  console.error('\nedit-scope: FAILED. These files are outside what an edit may change:\n');
  for (const path of outside) {
    const rule = verdict(path);
    console.error(`  ${path}${rule ? ` — ${rule.why}` : ''}`);
  }
  console.error(
    '\nAn edit changes content, or content plus one section type (src/components/sections/,' +
      '\nsrc/schema/project-sections.ts). Anything else is a developer change: revert these files' +
      '\nand ask a developer, or (developers only) add the `dev-change` label to this PR.',
  );
  process.exit(1);
}
if (section.length) {
  console.log('\nedit-scope: passed, in the SECTION lane. These files are a section type (§13):\n');
  for (const path of section) console.log(`  ${path} — ${sectionRule(path).why}`);
  const note =
    'A section change needs the design owner: CODEOWNERS names them for these paths, and the PR merges only after they approve the preview.';
  console.log(`\n${note}`);
  // An annotation on the run, so the reviewer sees the lane without opening the log.
  if (process.env.GITHUB_ACTIONS) console.log(`::notice title=Section change::${note}`);
  process.exit(0);
}
console.log('edit-scope: passed, in the CONTENT lane. Every change is content.');
