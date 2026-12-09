// DIST-DIFF: prove a change leaves the built site as it was.
//
// A refactor, a dependency bump or a template upgrade claims "nothing visible
// changed". Source cannot show that; the build can. This builds a git ref and
// the working tree and compares them:
//
//   - the list of files outside `_astro/`, and each one byte for byte;
//   - every `_astro/` file by its name with the content hash taken out, and
//     then by its bytes. Comparing names alone would pass a CSS change: the
//     hash moves, the HTML differs only in that hash, and the rule that changed
//     is never looked at.
//
// HTML is compared with `_astro/` hashes taken out of it, so a page whose only
// difference is a stylesheet's new name reports the stylesheet, not the page.
// A page that differs is shown as a diff with one tag per line.
//
// Any difference is either a bug or a decision: fix it, or record it (WORKLOG,
// or AUDIT.md in a project). This script does not judge which.
//
// Both builds include the styleguide (INCLUDE_STYLEGUIDE=1): it is the page
// that renders every component, so a component change shows there even when no
// shipped page uses that component yet.
//
// Usage:
//   node scripts/verify/distdiff.mjs <ref>            build <ref> and the working tree
//   node scripts/verify/distdiff.mjs --dirs <a> <b>   compare two existing builds
// Exit 0 identical, 1 different, 2 the comparison could not run.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { buildBoth } from './lib/base-build.mjs';

const USAGE =
  'usage: node scripts/verify/distdiff.mjs <ref>            (e.g. main, origin/main, HEAD)\n' +
  '       node scripts/verify/distdiff.mjs --dirs <a> <b>';

const fail = (msg) => {
  console.error(`distdiff: ${msg}`);
  process.exit(2);
};

const args = process.argv.slice(2);
const WORK = join(resolve('.'), '.verify', 'distdiff');
let A, B, labelA, labelB;
if (args[0] === '--dirs' && args.length === 3) {
  [A, B] = args.slice(1).map((d) => resolve(d));
  for (const d of [A, B]) if (!existsSync(join(d, 'index.html'))) fail(`${d} is not a build (no index.html).`);
  [labelA, labelB] = args.slice(1);
} else if (args.length === 1 && !args[0].startsWith('-')) {
  ({ base: A, head: B } = buildBoth({ ref: args[0], work: WORK, env: { INCLUDE_STYLEGUIDE: '1' }, fail }));
  [labelA, labelB] = [args[0], 'working tree'];
} else {
  console.error(USAGE);
  process.exit(2);
}

/** Every file under `dir`, as paths relative to it. */
const files = (dir) => {
  const out = [];
  const walk = (d) => {
    for (const e of readdirSync(d)) {
      const p = join(d, e);
      if (statSync(p).isDirectory()) walk(p);
      else out.push(relative(dir, p));
    }
  };
  walk(dir);
  return out.sort();
};

// `item-two.CnJhA-7__2pLYAi.webp` → `item-two._2pLYAi.webp`: the 8-character
// content hash goes, the image-variant suffix (a hash of the transform) stays.
const HASHED = /^(.*?)\.[A-Za-z0-9_-]{8}((?:_[A-Za-z0-9]+)?\.[A-Za-z0-9]+)$/;
const unhash = (name) => {
  const m = name.match(HASHED);
  return m ? `${m[1]}.${m[2].replace(/^\./, '')}` : name;
};

const TEXT = /\.(html|css|js|mjs|svg|txt|xml|json|webmanifest)$|^_headers$|^_redirects$/;
const sha = (buf) => createHash('sha256').update(buf).digest('hex');

/** A diff of two texts, one tag per line, through git's own differ. */
const showDiff = (name, a, b) => {
  const split = (t) => t.replace(/></g, '>\n<');
  const dir = join(WORK, 'diff', name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'a'), split(a));
  writeFileSync(join(dir, 'b'), split(b));
  const r = spawnSync('git', ['diff', '--no-index', '--no-color', '-U1', 'a', 'b'], { cwd: dir, encoding: 'utf8' });
  const body = r.stdout.split('\n').slice(4); // drop git's header
  const LIMIT = 40;
  for (const line of body.slice(0, LIMIT)) if (line) console.log(`      ${line}`);
  if (body.length > LIMIT) console.log(`      … ${body.length - LIMIT} more line(s); the full diff is ${join(dir)}`);
};

console.log(`distdiff: ${labelA} → ${labelB}\n`);

// _astro/ first, because every page refers to it.
//
// An asset with the same bytes in both builds is the same asset, whatever it is
// called: Vite names a shared CSS chunk after the first module in it, so adding
// a component can rename a chunk without changing a byte of it. Those are
// matched by content. What is left is paired by name with the hash taken out,
// and those pairs are the assets that changed.
const assetsOf = (dir) => {
  const m = new Map(); // file → sha
  if (existsSync(join(dir, '_astro'))) {
    for (const f of files(join(dir, '_astro'))) m.set(f, sha(readFileSync(join(dir, '_astro', f))));
  }
  return m;
};
const astroA = assetsOf(A);
const astroB = assetsOf(B);
const shasB = new Set(astroB.values());
const shared = new Set([...astroA.values()].filter((h) => shasB.has(h)));

// What an `_astro/` reference becomes before two texts are compared: the same
// token in both builds when the bytes behind it are the same, else the name
// without its hash (and the asset itself is judged below).
const token = (assets) => (f) => {
  const h = assets.get(f);
  return h && shared.has(h) ? `=${h.slice(0, 12)}` : unhash(f);
};
const normalise = (text, assets) =>
  text.replace(/\/_astro\/([^"'\s)?#,]+)/g, (_, f) => `/_astro/${token(assets)(f)}`);

const differences = [];
const report = (line) => {
  differences.push(line);
  console.log(line);
};

// 1. Everything outside _astro/, byte for byte.
const isAsset = (f) => f.startsWith('_astro/');
const pagesA = files(A).filter((f) => !isAsset(f));
const pagesB = files(B).filter((f) => !isAsset(f));
for (const f of pagesA.filter((f) => !pagesB.includes(f))) report(`  only in ${labelA}: ${f}`);
for (const f of pagesB.filter((f) => !pagesA.includes(f))) report(`  only in ${labelB}: ${f}`);
for (const f of pagesA.filter((f) => pagesB.includes(f))) {
  const a = readFileSync(join(A, f));
  const b = readFileSync(join(B, f));
  if (a.equals(b)) continue;
  if (!TEXT.test(f)) {
    report(`  differs: ${f} (${a.length} → ${b.length} bytes)`);
    continue;
  }
  const [ta, tb] = [normalise(a.toString('utf8'), astroA), normalise(b.toString('utf8'), astroB)];
  if (ta === tb) continue; // only asset names moved; the assets are judged below
  report(`  differs: ${f}`);
  showDiff(f, ta, tb);
}

// 2. _astro/: matched by content, then the rest paired by unhashed name.
const byName = (assets) => {
  const m = new Map(); // unhashed name → file, for the assets with no twin
  for (const [f, h] of assets) {
    if (shared.has(h)) continue;
    const key = unhash(f);
    if (m.has(key)) fail(`two changed files in _astro/ unhash to ${key} (${m.get(key)} and ${f}); the name pattern needs work.`);
    m.set(key, f);
  }
  return m;
};
const renamed = [...astroA]
  .filter(([, h]) => shared.has(h))
  .map(([f, h]) => [f, [...astroB].find(([, hb]) => hb === h)[0]])
  .filter(([fa, fb]) => unhash(fa) !== unhash(fb));
for (const [fa, fb] of renamed) console.log(`  (same bytes, new name: _astro/${fa} → _astro/${fb})`);

const changedA = byName(astroA);
const changedB = byName(astroB);
for (const [k, f] of changedA) if (!changedB.has(k)) report(`  only in ${labelA}: _astro/${f}`);
for (const [k, f] of changedB) if (!changedA.has(k)) report(`  only in ${labelB}: _astro/${f}`);
for (const [k, fa] of changedA) {
  const fb = changedB.get(k);
  if (!fb) continue;
  const a = readFileSync(join(A, '_astro', fa));
  const b = readFileSync(join(B, '_astro', fb));
  if (!TEXT.test(k)) {
    report(`  differs: _astro/${k} (${a.length} → ${b.length} bytes)`);
    continue;
  }
  const [ta, tb] = [normalise(a.toString('utf8'), astroA), normalise(b.toString('utf8'), astroB)];
  if (ta === tb) continue; // only the names of what it refers to moved
  report(`  differs: _astro/${k}`);
  showDiff(`_astro/${k}`, ta.replace(/([;{}])/g, '$1\n'), tb.replace(/([;{}])/g, '$1\n'));
}

const total = pagesA.length + astroA.size;
if (differences.length) {
  console.log(
    `\ndistdiff: ${differences.length} difference(s). Each is a bug or a decision: fix it, or record why it is meant.`,
  );
  process.exit(1);
}
console.log(`distdiff: identical. ${total} file(s) compared (${astroA.size} in _astro/, by content).`);
rmSync(join(WORK, 'diff'), { recursive: true, force: true });
