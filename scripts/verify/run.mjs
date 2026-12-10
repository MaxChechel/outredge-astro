#!/usr/bin/env node
// `npm run verify` — the full ARCHITECTURE §9 pass.
//
// Builds with the styleguide route on, serves the build, and runs every check
// against the real output. Each check reports its own executed count; a check
// that reports zero fails the run even with zero failures, because a
// verification that cannot say how much it verified has not verified anything.
//
// The harness lives in the repo, versioned alongside the code it checks, and is
// never a scratch script in /tmp. That rule is paid for: in the build this system
// came from, a sweep script was deleted out of /tmp between runs, `grep -c`
// counted an empty stream, and a clean pass was reported over nothing.

import { spawn } from 'node:child_process';
import { line, passed, ok, bad, dim } from './lib/report.mjs';
import { startPreview } from './lib/preview.mjs';
import { buildWarnings, ensureBuild } from './lib/builds.mjs';
import { contrast } from './contrast.mjs';
import { contracts } from './contracts.mjs';
import { jsCensus } from './js-census.mjs';
import { utilities, unusedRules } from './utilities.mjs';
import { arbitrary } from './arbitrary.mjs';
import { sweep } from './sweep.mjs';
import { axe } from './axe.mjs';
import { keyboard } from './keyboard.mjs';
import { reveal } from './reveal.mjs';
import { turnstile } from './turnstile.mjs';

/* PORT and BASE are declared once, in lib/cdp.mjs: this file serves on PORT,
   every check measures BASE, and both derive from the one env var. The
   wait-for-server loop is lib/preview.mjs, which owns the server's lifecycle
   and proves what is on the port before returning it. */
import { PORT, WIDTHS } from './lib/cdp.mjs';

function run(cmd, args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, ...env },
    });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    child.on('close', (code) => resolve({ code, out }));
  });
}

const results = [];
let preview;

try {
  console.log(dim('\nverify — ARCHITECTURE §9\n'));

  // --- astro check -----------------------------------------------------------
  // First, because a type error makes every check after it a check of the wrong
  // code. tsconfig's `exclude` lists node_modules explicitly; without it,
  // `exclude` REPLACES TypeScript's defaults, every dependency gets type-checked,
  // and this times out and "passes" on partial output.
  //
  // All three counts are parsed, never the tail: `astro check | tail -3` prints
  // the warnings line, the hints line and `Result`, and the error count and the
  // errors themselves sit above them — a run with one error looks clean.
  process.stdout.write(dim('  astro check…\r'));
  const check = await run('npx', ['astro', 'check']);
  const counts = /(\d+) errors?[\s\S]*?(\d+) warnings?[\s\S]*?(\d+) hints?/.exec(
    check.out.replace(/\x1b\[[0-9;]*m/g, ''),
  );
  const [errors, warnings, hints] = counts ? counts.slice(1).map(Number) : [NaN, NaN, NaN];
  results.push({
    name: 'astro check',
    checks: Number.isNaN(errors) ? 0 : 1,
    failures: errors + warnings,
    unit: 'type-check run',
    notes: Number.isNaN(errors)
      ? ['could not parse astro check output — treating as unverified', check.out.slice(-600)]
      : [`${errors} errors, ${warnings} warnings, ${hints} hints`, ...(errors + warnings ? [check.out.slice(-1500)] : [])],
  });

  // --- build -----------------------------------------------------------------
  process.stdout.write(dim('  build (styleguide route on)…\r'));
  const build = await run('npx', ['astro', 'build'], { INCLUDE_STYLEGUIDE: '1' });
  if (build.code !== 0) {
    console.log(bad('\n  build failed:\n'));
    console.log(build.out);
    process.exit(1);
  }

  // --- build warnings ----------------------------------------------------------
  // A build that exits 0 can still have dropped a CSS rule or a content entry;
  // the warning is the only record (lib/builds.mjs). Every build verify makes is
  // read: the styleguide build here, both production-shaped builds below.
  const warned = [];
  for (const [label, w] of [
    ['styleguide build', buildWarnings(build.out)],
    ...['production', 'configured'].map((n) => [n, ensureBuild(n).warnings]),
  ]) {
    for (const line of w) warned.push(`${label}: ${line}`);
  }
  results.push({
    name: 'build warnings',
    checks: 3,
    failures: warned.length,
    unit: 'builds read for warnings',
    notes: warned.length
      ? [...warned, 'A warning is work the build threw away. Fix its cause; do not filter it.']
      : ['styleguide, production and configured builds: no warnings'],
  });

  // --- static checks, straight off dist --------------------------------------
  results.push(contrast());
  results.push(utilities());
  results.push(unusedRules());
  results.push(arbitrary());
  results.push(jsCensus());
  process.stdout.write(dim('  build contracts…             \r'));
  results.push(contracts());

  // --- serve, then the rendered checks ---------------------------------------
  //
  // startPreview owns the daemon's whole lifecycle and refuses to hand back a
  // port it has not proved is serving THIS build. See lib/preview.mjs for what
  // that cost.
  process.stdout.write(dim('  starting preview server…      \r'));
  preview = await startPreview({ port: PORT });
  process.stdout.write(dim(`  serving dist (${preview.bytes} B on /)…   \r`));

  process.stdout.write(dim(`  sweep (${WIDTHS.length} widths)…           \r`));
  results.push(await sweep());
  process.stdout.write(dim('  keyboard…                    \r'));
  results.push(await keyboard());
  process.stdout.write(dim('  reveal…                      \r'));
  results.push(await reveal());
  process.stdout.write(dim('  axe-core…                    \r'));
  results.push(await axe());

  // --- the configured build, served, for what only it renders ----------------
  // The Turnstile widget exists only with a site key. One preview at a time
  // (a second `astro preview` reports "already running" and serves nothing,
  // lib/served.mjs), so dist/'s server stops first; the same port, proven to
  // be serving the configured build before anything is measured on it.
  preview.stop();
  process.stdout.write(dim('  serving the configured build… \r'));
  preview = await startPreview({ port: PORT, dist: ensureBuild('configured').dir });
  process.stdout.write(dim('  Turnstile fit (network)…      \r'));
  results.push(await turnstile());
} finally {
  preview?.stop();
}

// --- report ------------------------------------------------------------------
console.log('');
for (const r of results) {
  console.log(line(r));
  for (const n of r.notes) console.log(dim(`         ${n}`));
}

const empty = results.filter((r) => r.checks === 0);
const failed = results.filter((r) => r.failures > 0);
const totalChecks = results.reduce((n, r) => n + r.checks, 0);

console.log('');
console.log(`  ${results.length} checks, ${totalChecks} assertions executed`);
if (empty.length) {
  console.log(bad(`  ${empty.length} check(s) reported ZERO executed assertions: ${empty.map((r) => r.name).join(', ')}`));
  console.log(dim('  A pass with zero reported checks is a failure (§9).'));
}
if (failed.length) {
  console.log(bad(`  ${failed.length} check(s) failed: ${failed.map((r) => r.name).join(', ')}`));
}

const green = results.every(passed);
console.log(green ? ok('\n  §9 PASS\n') : bad('\n  §9 FAIL\n'));
process.exit(green ? 0 : 1);
