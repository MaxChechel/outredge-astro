// Two builds to compare: a git ref, built in a temporary worktree beside this
// one, and the working tree as it stands. Used by the checks that judge a
// change against what it changes (urls.mjs) and by distdiff.mjs.
//
// Every failure calls `fail(message)`, which must not return: each caller
// exits with its own "could not run" code and prefix.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve('.');

/**
 * Builds `ref` and the working tree under `work`.
 * @param {object} o
 * @param {string} o.ref     the git ref to build as the base
 * @param {string} o.work    a scratch directory; emptied first
 * @param {object} o.env     extra env for both builds
 * @param {(msg: string) => never} o.fail
 * @returns {{ base: string, head: string }} the two output directories
 */
export function buildBoth({ ref, work, env = {}, fail }) {
  const baseSrc = join(work, 'base-src');
  const out = { base: join(work, 'base-dist'), head: join(work, 'head-dist') };

  const cleanup = () => {
    if (existsSync(baseSrc)) spawnSync('git', ['worktree', 'remove', '--force', baseSrc], { cwd: ROOT });
  };
  const run = (cmd, args, cwd) => {
    const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', env: { ...process.env, ...env } });
    if (r.status !== 0) {
      cleanup();
      fail(`\`${cmd} ${args.join(' ')}\` failed in ${cwd}.\n${(r.stderr || r.stdout).slice(-1500)}`);
    }
    return r.stdout;
  };

  rmSync(work, { recursive: true, force: true });
  spawnSync('git', ['worktree', 'prune'], { cwd: ROOT });

  run('git', ['worktree', 'add', '--detach', baseSrc, ref], ROOT);
  const sameLock =
    readFileSync(join(ROOT, 'package-lock.json'), 'utf8') === readFileSync(join(baseSrc, 'package-lock.json'), 'utf8');
  // Identical lockfile: the installed tree is the same, so reuse it rather than
  // spend a minute on a second `npm ci`. Different lockfile: install for real —
  // a base built with this branch's dependencies is not the base.
  //
  // EVERY PACKAGE IS LINKED, NOT node_modules ITSELF. Astro keeps its content
  // cache in `node_modules/.astro`, so a linked node_modules makes the two builds
  // share one cache, and a file the base loaded can come back in this branch's
  // build (TEMPLATE-NOTES C33: the file loader serves its last good load when a
  // file fails to parse). Measured with parallel builds over linked worktrees:
  // one failed on a picture that only another worktree had. The base gets a real
  // node_modules folder whose entries are links, minus `.astro`.
  if (sameLock) {
    const modules = join(baseSrc, 'node_modules');
    mkdirSync(modules);
    for (const entry of readdirSync(join(ROOT, 'node_modules'))) {
      if (entry !== '.astro') symlinkSync(join(ROOT, 'node_modules', entry), join(modules, entry));
    }
  } else run('npm', ['ci', '--no-audit', '--no-fund'], baseSrc);
  run('npx', ['astro', 'build', '--outDir', out.base], baseSrc);
  run('npx', ['astro', 'build', '--outDir', out.head], ROOT);
  cleanup();
  return out;
}
