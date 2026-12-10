// ARBITRARY-VALUE CHECK — the leak token placement cannot close (§2.1.1, §4.2, §4.4).
//
// The system makes its rules compile-time facts by keeping tokens out of
// `@theme`: no `--container-main` in @theme, so no `max-w-main` to type, so no
// child can re-apply the page container. That holds for every utility Tailwind
// GENERATES from a namespace. It does not hold for the ones a developer writes
// out in full. `max-w-(--container-narrow)` and `max-w-[var(--container-narrow)]`
// compile whatever @theme says, and they rebuild exactly the thing §4.4 forbids.
// CentiPack shipped that one (TEMPLATE-NOTES E, "Section as the only page-level
// parent"): the token placement was right and the leak walked round it.
//
// So this reads the BUILT CSS — what compiled, not what someone typed; a
// typo'd arbitrary class that generated nothing is not a leak — and finds every
// class whose utility is arbitrary:
//
//   arbitrary value      p-[13px]   max-h-[80svh]   max-w-(--x)   grid-cols-[6rem_1fr]
//   arbitrary property   [mask-type:alpha]
//   arbitrary breakpoint max-[600px]:gap-sm   min-[40rem]:…   (bypasses the breakpoint tokens)
//
// and holds each one to four rules:
//
//   LEAK        the value references a token this system keeps OUT of @theme
//               (layout, type scale, semantic colours — anything global.css
//               and its imports declare outside an @theme block). Never
//               declarable: the token's legal roles are its own utilities.
//   UNDECLARED  any other arbitrary utility must be declared below with a reason.
//               §4.2 asked for "a justifying comment"; a comment nothing reads
//               is a convention, and this is the comment, read.
//   TWICE       a declared utility that appears more than once in src/. §4.2:
//               "twice = new token". The second use is the moment to make one.
//   STALE       a declaration nothing compiles any more. The list only shrinks.
//
// NOT in scope, deliberately: bracketed SELECTOR variants — `aria-[current=page]:`,
// `data-[state=open]:`, `has-[…]:`, `supports-[…]:`, `[&>*]:`. They choose
// which element a token utility applies to; they carry no value, and the
// utility after them is still checked.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { result, line, passed } from './lib/report.mjs';
import { isMain } from './lib/main.mjs';

const DIST = process.env.DIST ?? 'dist';
const SRC = 'src';
const STYLES = join(SRC, 'styles');

/**
 * Arbitrary utilities that are in the system on purpose, each with its reason.
 * PROJECT: a new entry needs a reason a reviewer can disagree with. Used twice
 * means it should be a token instead, and this check will say so.
 */
const ARBITRARY_BY_DESIGN = [
  {
    utility: 'max-h-[80svh]',
    why: 'Nav: caps the mobile menu panel to the small viewport so a long menu scrolls inside itself. A viewport fraction, not a size step; no token scale holds it.',
  },
  {
    utility: 'grid-cols-[6rem_1fr]',
    why: 'Styleguide only: the label column of the spacing specimen, sized to the longest token name. Not page layout.',
  },
  {
    utility: 'grid-cols-[9rem_1fr]',
    why: 'Styleguide only: the same specimen for the longer section-spacing names.',
  },
];

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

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

/** Split `md:hover:max-w-(--x)` into its variants and utility, ignoring colons inside [] and (). */
const splitVariants = (cls) => {
  const parts = [];
  let depth = 0;
  let cur = '';
  for (const ch of cls) {
    if (ch === '[' || ch === '(') depth++;
    if (ch === ']' || ch === ')') depth--;
    if (ch === ':' && depth === 0) {
      parts.push(cur);
      cur = '';
    } else cur += ch;
  }
  parts.push(cur);
  return { variants: parts.slice(0, -1), utility: parts.at(-1).replace(/^!|!$/g, '') };
};

const isArbitraryUtility = (u) => /[[(]/.test(u);
const isArbitraryBreakpoint = (v) => /^(min|max)-\[/.test(v);

/** Custom properties declared inside / outside @theme blocks, across the system's stylesheets. */
export function tokenPlacement() {
  const inTheme = new Set();
  const outside = new Set();
  for (const file of walk(STYLES).filter((f) => f.endsWith('.css'))) {
    const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    // Mark the character ranges of every @theme block (brace-matched).
    const ranges = [];
    for (const m of css.matchAll(/@theme\b[^{]*\{/g)) {
      let depth = 1;
      let i = m.index + m[0].length;
      while (depth && i < css.length) {
        if (css[i] === '{') depth++;
        else if (css[i] === '}') depth--;
        i++;
      }
      ranges.push([m.index, i]);
    }
    for (const d of css.matchAll(/(--[\w-]+)\s*:/g)) {
      const name = d[1];
      if (name.endsWith('-*')) continue;
      (ranges.some(([a, b]) => d.index > a && d.index < b) ? inTheme : outside).add(name);
    }
  }
  // A token declared in both places is a theme token with a runtime override; @theme wins.
  for (const n of inTheme) outside.delete(n);
  return { inTheme, outside };
}

/** How many times does `cls` appear as a whole class-like token across src/? */
function sourceUses(cls, sources) {
  const esc = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?<![\\w\\-:\\[(])${esc}(?![\\w\\-\\])])`, 'g');
  const where = [];
  for (const [file, text] of sources) {
    const n = [...text.matchAll(re)].length;
    if (n) where.push(`${file}${n > 1 ? ` ×${n}` : ''}`);
  }
  const count = where.reduce((n, w) => n + (Number(w.split(' ×')[1]) || 1), 0);
  return { count, where };
}

export function arbitrary() {
  const css = walk(DIST)
    .filter((f) => f.endsWith('.css'))
    .map((f) => readFileSync(f, 'utf8'))
    .join('\n');
  if (!css.trim()) throw new Error(`verify: ${DIST}/ contains no CSS.`);

  const { outside } = tokenPlacement();
  if (!outside.size) {
    return result('arbitrary values', {
      checks: 0,
      failures: 0,
      notes: [`found no tokens outside @theme in ${STYLES}/ — the referent is wrong, so nothing below would mean anything.`],
    });
  }

  const sources = walk(SRC)
    .filter((f) => /\.(astro|ts|tsx|js|mjs|md|mdx|css)$/.test(f))
    .map((f) => [f, readFileSync(f, 'utf8')]);

  const found = new Map(); // utility-bearing class -> reason it is in scope
  for (const cls of selectorClasses(css)) {
    const { variants, utility } = splitVariants(cls);
    if (isArbitraryUtility(utility) || variants.some(isArbitraryBreakpoint)) found.set(cls, utility);
  }

  const declared = new Map(ARBITRARY_BY_DESIGN.map((d) => [d.utility, d]));
  const notes = [];
  let failures = 0;

  for (const [cls, utility] of [...found].sort()) {
    const refs = [...cls.matchAll(/(?:\(|var\()(--[\w-]+)/g)].map((m) => m[1]);
    const leaked = refs.filter((r) => outside.has(r));
    if (leaked.length) {
      failures++;
      notes.push(
        `LEAK ".${cls}" — ${leaked.join(', ')} ${leaked.length > 1 ? 'are' : 'is'} kept out of @theme on purpose (§2.1.1), ` +
          'so no utility for it exists. Writing it out in full rebuilds what the placement forbids. ' +
          'Use the token\'s own utility (container-*, text-h*, the semantic colour classes), or make it a Section decision (§4.4). Not declarable.',
      );
      continue;
    }
    const d = declared.get(cls) ?? declared.get(utility);
    if (!d) {
      failures++;
      notes.push(
        `UNDECLARED ".${cls}" — an arbitrary ${utility.startsWith('[') ? 'property' : isArbitraryUtility(utility) ? 'value' : 'breakpoint'} with no ruling. ` +
          'Use a token utility; if none fits, declare it in ARBITRARY_BY_DESIGN with the reason (§4.2), or add the token.',
      );
      continue;
    }
    const { count, where } = sourceUses(cls, sources);
    if (count > 1) {
      failures++;
      notes.push(`TWICE ".${cls}" — used ${count} times (${where.join(', ')}). §4.2: twice = new token. Make it one.`);
    }
  }

  for (const d of ARBITRARY_BY_DESIGN) {
    if (!d.why?.trim()) {
      failures++;
      notes.push(`ARBITRARY_BY_DESIGN entry "${d.utility}" has no reason. A declaration without a ruling is not a declaration.`);
    }
    const live = [...found.keys()].some((c) => c === d.utility || found.get(c) === d.utility);
    if (!live) {
      failures++;
      notes.push(`STALE DECLARATION "${d.utility}" — nothing in the built CSS uses it any more. Remove it from ARBITRARY_BY_DESIGN.`);
    }
  }

  notes.push(
    `${found.size} arbitrary utilit${found.size === 1 ? 'y' : 'ies'} in the built CSS, ${declared.size} declared; ` +
      `${outside.size} tokens outside @theme guarded against leaks.`,
  );
  return result('arbitrary values', {
    checks: found.size + declared.size + 1,
    failures,
    unit: 'arbitrary-value rulings',
    notes,
  });
}

if (isMain(import.meta.url)) {
  const r = arbitrary();
  console.log(line(r));
  for (const n of r.notes) console.log(`         ${n}`);
  if (!passed(r)) process.exitCode = 1;
}
