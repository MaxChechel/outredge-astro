// DEAD-CLASS CHECK — the generalisation of the `duration-base` bug.
//
// For three months this codebase shipped nine `duration-base` classes that
// styled nothing. `--duration-base` emitted as a variable, `var(--duration-base)`
// worked inside global.css, and no `duration-base` UTILITY was ever generated,
// because the namespace Tailwind actually reads is `--transition-duration-*`.
// Nothing errored. Nothing looked wrong. The transitions just ran at Tailwind's
// default duration instead of ours.
//
// A token namespace is a fact about Tailwind, not a naming preference, and the
// only way to know a fact is to check it. This check asks the one question that
// generalises past durations:
//
//     Does every class that reaches the browser have a rule behind it?
//
// It reads the BUILT HTML rather than the source — not what we meant to ship,
// what we shipped — and matches each class against the BUILT CSS. That makes it
// immune to how a class was assembled, which source-scanning would not be, and
// it catches the whole family at once: a wrong namespace, a typo, a utility
// killed by a `--*: initial` reset, a class left behind by a refactor.
//
// Anything legitimately unstyled is declared below with a reason. Same contract
// as the JS census: the exceptions are an enumerated list, not a shrug.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { result, line, passed } from './lib/report.mjs';
import { isMain } from './lib/main.mjs';
import { ensureBuild } from './lib/builds.mjs';

const DIST = process.env.DIST ?? 'dist';

/**
 * Classes that reach the browser with no CSS rule of their own, on purpose.
 * Every entry needs a reason; "it looked fine" is not one.
 */
const UNSTYLED_BY_DESIGN = [
  { match: /^group$/, why: 'Tailwind variant marker — `group-hover:` styles descendants; the marker itself has no rule.' },
  { match: /^peer$/, why: 'Tailwind variant marker, as above.' },
  { match: /^cf-turnstile$/, why: 'Cloudflare Turnstile mount point; the widget script styles it (§8).' },
  { match: /^(js|no-js)$/, why: 'State flag on <html>; selectors key off it (see the reveal contract in global.css §8), it carries nothing itself.' },
  { match: /^data-reveal$/, why: 'Reveal hook; the attribute form is what CSS targets.' },
];

/** Characters Tailwind escapes in a generated selector. */
const escapeClass = (name) => name.replace(/[.:/[\]()!#%,'"*+>~=$^|?{}\\@&]/g, (c) => `\\${c}`);

/** A selector boundary — what may legally follow a class name in a selector. */
const BOUNDARY = new Set(['{', ',', ':', ' ', '>', '+', '~', '.', '[', ')', '\n', '\r', '\t']);

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

/** Is `name` present as a class selector anywhere in `css`? */
function hasRule(css, name) {
  const needle = `.${escapeClass(name)}`;
  let from = 0;
  for (;;) {
    const at = css.indexOf(needle, from);
    if (at === -1) return false;
    const after = css[at + needle.length];
    // `.text-h1` must not match inside `.text-h10`; the next character has to
    // end the class name rather than continue it.
    if (after === undefined || BOUNDARY.has(after)) return true;
    from = at + 1;
  }
}

export function utilities() {
  let files;
  try {
    files = walk(DIST);
  } catch {
    throw new Error(`verify: no ${DIST}/ — run \`npm run build\` first.`);
  }

  /* BOTH sources, and the second one is not optional: Astro emits a page's
     scoped `<style>` into the HTML rather than into a stylesheet when it is small
     enough. Reading only *.css would report every scoped class in this repo —
     the whole styleguide chrome — as dead, which is the check crying wolf on its
     first run and being switched off by its second. */
  const stylesheets = files.filter((f) => f.endsWith('.css')).map((f) => readFileSync(f, 'utf8'));
  const inline = [];
  for (const file of files.filter((f) => f.endsWith('.html'))) {
    for (const m of readFileSync(file, 'utf8').matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
      inline.push(m[1]);
    }
  }
  const css = [...stylesheets, ...inline].join('\n');
  if (!css.trim()) throw new Error(`verify: ${DIST}/ contains no CSS to check classes against.`);

  /** class name -> the pages it appears on. */
  const used = new Map();
  for (const file of files.filter((f) => f.endsWith('.html'))) {
    const html = readFileSync(file, 'utf8');
    for (const m of html.matchAll(/\sclass="([^"]*)"/g)) {
      for (const name of m[1].split(/\s+/).filter(Boolean)) {
        if (!used.has(name)) used.set(name, new Set());
        used.get(name).add(relative(DIST, file));
      }
    }
  }

  let failures = 0;
  const notes = [];
  const declared = [];

  for (const [name, pages] of [...used].sort()) {
    if (hasRule(css, name)) continue;
    const exception = UNSTYLED_BY_DESIGN.find((e) => e.match.test(name));
    if (exception) {
      declared.push(name);
      continue;
    }
    failures++;
    const where = [...pages].slice(0, 3).join(', ');
    notes.push(
      `DEAD CLASS "${name}" — in the markup on ${pages.size} page(s) (${where}), no rule in any stylesheet.`,
    );
    notes.push('    It styles nothing. Either the utility never generated (check the token namespace against Tailwind, not against memory), or the class is a leftover.');
  }

  /* Report what was found, not what was hoped for — a failing run that also
     prints "all resolve to a rule" teaches the reader to skim the summary. */
  notes.push(
    failures === 0
      ? `${used.size} distinct classes reach the browser; all resolve to a rule.`
      : `${used.size} distinct classes reach the browser; ${failures} resolve to nothing.`,
  );
  if (declared.length) {
    notes.push(`${declared.length} declared unstyled by design: ${declared.sort().join(', ')}`);
  }

  return result('dead classes', {
    checks: used.size,
    failures,
    unit: 'distinct classes in built HTML',
    notes,
  });
}

/* ==========================================================================
   THE OTHER DIRECTION — EVERY RULE HAS A CLASS THAT USES IT.

   The check above asks whether each class in the markup has a rule. This one
   asks whether each class a rule targets reaches the markup — because the
   Tailwind scanner reads source AS TEXT, comments and prose included, and
   generates a utility for any word it recognises. A comment that named the
   two classes a nav fix used shipped a `.-my-xs` rule nothing used; only a diff
   of the built CSS found it. Bytes every visitor downloads, for nothing.

   "Used" means: in a class attribute in ANY shipped build (styleguide,
   production, configured — env-gated markup is real markup), or set at runtime
   by a shipped script (`classList.add/toggle/replace` with a literal). The CSS
   read is the styleguide build's, the superset.

   What is declared below was the residue when this check was written (after
   global.css stopped the scanner reading the repo's docs and harness), each
   name listed exactly — no patterns — so anything NEW fails. Shrink the list;
   never grow it to get to green (AGENTS.md).
   ========================================================================== */

const UNUSED_BY_DESIGN = [
  {
    names: ['clip', 'clip-toggle', 'clip-icon', 'is-playing', 'aspect-16/9', 'aspect-1/1'],
    why: "Clip, the MDX vocabulary video, is on no page in the starter; its rules ship for the project whose content uses it. Its aspect prop maps to literal classes (no inline style, §13), and only 3/2 is also used elsewhere.",
  },
  {
    names: ['pt-section-sm', 'pb-section-sm'],
    why: "Section's spacing props: each value is a literal so the scanner sees it (global.css header); the starter's pages use some values, a project's use others.",
  },
  {
    names: ['mx-auto', 'border-collapse', 'appearance-none', 'text-accent', 'ease-spring-snappy', 'p-sm'],
    why: 'Named in documentation — the styleguide and component comments must name the classes they explain, and the scanner reads them.',
  },
  {
    names: [
      'collapse', 'container', 'contents', 'filter', 'fixed', 'inline', 'invert', 'lowercase', 'outline',
      'resize', 'shrink', 'static', 'transform', 'transition', 'underline', 'visible',
    ],
    why: 'Plain English words in comments and prose that are also utility names. A few bytes each; rewriting prose to dodge the scanner is not worth it.',
  },
];

/** Class names a selector prelude targets, unescaped. */
const selectorClasses = (css) => {
  const out = new Set();
  for (const m of css.matchAll(/([^{}]+)\{/g)) {
    const prelude = m[1].trim();
    if (prelude.startsWith('@')) continue;
    for (const c of prelude.matchAll(/\.((?:\\.|[\w-])+)/g)) out.add(c[1].replace(/\\(.)/g, '$1'));
  }
  return out;
};

export function unusedRules() {
  const css = walk(DIST)
    .filter((f) => f.endsWith('.css'))
    .map((f) => readFileSync(f, 'utf8'))
    .join('\n');
  if (!css.trim()) throw new Error(`verify: ${DIST}/ contains no CSS.`);
  const targeted = selectorClasses(css);

  const used = new Set();
  const notes = [];
  const dirs = [DIST];
  for (const name of ['production', 'configured']) {
    const b = ensureBuild(name);
    if (!b.ok) return result('unused rules', { checks: 1, failures: 1, notes: [`${name} build failed — ${b.log}`] });
    dirs.push(b.dir);
  }
  for (const dir of dirs) {
    for (const file of walk(dir)) {
      if (!/\.(html|js|mjs)$/.test(file)) continue;
      const text = readFileSync(file, 'utf8');
      if (file.endsWith('.html')) {
        for (const m of text.matchAll(/\sclass="([^"]*)"/g)) m[1].split(/\s+/).forEach((n) => n && used.add(n));
      }
      for (const m of text.matchAll(/classList\.(?:add|toggle|replace)\(([^)]*)\)/g)) {
        for (const q of m[1].matchAll(/['"`]([\w-]+)['"`]/g)) used.add(q[1]);
      }
    }
  }

  const declared = new Map();
  for (const d of UNUSED_BY_DESIGN) for (const n of d.names) declared.set(n, d);

  let failures = 0;
  const excused = [];
  for (const name of [...targeted].sort()) {
    if (used.has(name)) continue;
    if (declared.has(name)) {
      excused.push(name);
      continue;
    }
    failures++;
    notes.push(`UNUSED RULE ".${name}" — the built CSS targets it and no shipped build uses it.`);
  }
  if (failures) {
    notes.push(
      '    Usually a class NAMED IN A COMMENT or in prose: the Tailwind scanner reads text, so naming a utility generates it. ' +
        'Describe it instead, or remove the rule. Declaring it below is for a class that is real API with no page using it yet.',
    );
  }
  /* A declared name that IS used now, or that no rule targets any more, is a
     stale entry: the list only ever shrinks, and this is how it shrinks. */
  const stale = [...declared.keys()].filter((n) => used.has(n) || !targeted.has(n));
  for (const n of stale) {
    failures++;
    notes.push(`STALE DECLARATION ".${n}" — ${used.has(n) ? 'now used' : 'no rule targets it any more'}. Remove it from UNUSED_BY_DESIGN.`);
  }

  notes.push(
    `${targeted.size} classes targeted by the built CSS; ${targeted.size - excused.length - (failures - stale.length)} used, ` +
      `${excused.length} declared unused by design, ${failures - stale.length} unused.`,
  );
  return result('unused rules', { checks: targeted.size + declared.size, failures, unit: 'classes targeted by built CSS', notes });
}

if (isMain(import.meta.url)) {
  for (const r of [utilities(), unusedRules()]) {
    console.log(line(r));
    for (const n of r.notes) console.log(`         ${n}`);
    if (!passed(r)) process.exitCode = 1;
  }
}
