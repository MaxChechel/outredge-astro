// Headless-Chrome driver, and the page/width matrix ARCHITECTURE §9 is run
// against. Not run directly — imported by sweep.mjs and axe.mjs.
//
// Raw CDP over a WebSocket rather than Puppeteer: the harness needs one browser
// and six commands, and a 300 MB dependency that downloads its own Chromium is a
// worse trade than 30 lines. Node's built-in WebSocket makes it dependency-free.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

/** Where Chrome lives, in the order worth trying. Override with CHROME=. */
const CANDIDATES = [
  process.env.CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

export function chromePath() {
  const found = CANDIDATES.find((p) => existsSync(p));
  if (!found) {
    throw new Error(
      'verify: no Chrome found. Install Google Chrome, or set CHROME=/path/to/chrome.\n' +
        `Tried:\n${CANDIDATES.map((p) => `  ${p}`).join('\n')}`,
    );
  }
  return found;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Launch a headless Chrome for one check and return a CDP session on its page.
 *
 * NO FIXED PORT AND NO SHARED PROFILE (TEMPLATE-NOTES B15). This used to take a
 * hardcoded debugging port per check (9400, 9401, 9402) and a profile at
 * `/tmp/<name>`, identical in every project copied from this template. Two
 * projects verifying at once drove ONE browser between them: a sweep was found
 * rendering another project's page, and the run died on `TypeError: Cannot
 * read properties of undefined` rather than saying so.
 *
 * Now Chrome is asked for port 0 — the OS picks a free one — and writes the
 * port it took to `DevToolsActivePort` in its profile, which is read back. The
 * profile lives in THIS repo's `.verify/chrome/<name>`, so no other checkout
 * can share it, and it is wiped first so a stale port file from a killed run
 * cannot be read as this run's.
 *
 * @param {string} name  the check's name; one profile per check
 */
export async function connect(name) {
  const profile = resolve('.verify', 'chrome', name);
  rmSync(profile, { recursive: true, force: true });
  mkdirSync(profile, { recursive: true });

  const chrome = spawn(
    chromePath(),
    [
      '--headless=new',
      '--remote-debugging-port=0',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--hide-scrollbars',
      `--user-data-dir=${profile}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  let port;
  let targets;
  for (let i = 0; i < 80; i++) {
    try {
      port ??= Number(readFileSync(resolve(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]) || undefined;
      if (port) {
        targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
        if (targets.some((t) => t.type === 'page')) break;
      }
    } catch {
      /* not up yet */
    }
    await sleep(250);
  }
  if (!targets?.some((t) => t.type === 'page')) {
    chrome.kill();
    throw new Error(
      `verify(${name}): Chrome did not open a debugging port within 20s` +
        (port ? ` (it announced ${port}, which never listed a page)` : ' (no DevToolsActivePort in its profile)') +
        `.\n  profile: ${profile}`,
    );
  }

  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));

  let id = 0;
  const pending = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      pending.get(m.id)(m);
      pending.delete(m.id);
    }
  };
  /** Where the page was last sent, so a failure can say which page it was on. */
  let at = 'about:blank';
  const send = (method, params = {}) =>
    new Promise((res) => {
      const i = ++id;
      pending.set(i, res);
      if (method === 'Page.navigate') at = params.url;
      ws.send(JSON.stringify({ id: i, method, params }));
    });

  return {
    send,
    sleep,
    /**
     * Evaluate an expression and return its parsed JSON result.
     *
     * A PROBE IS A STRING, and three things break one. Probes are template
     * literals in the check that sends them, so inside one:
     * - a nested dollar-brace is interpolated by NODE, at definition time — a
     *   SyntaxError at import. Use string concatenation inside the probe;
     * - a backtick anywhere, a comment included, closes the literal;
     * - `\s` is consumed as an unrecognised string escape and reaches the page
     *   as `s`, so `/\s+/g` runs as `/s+/g`. It does not throw: it once
     *   rewrote every letter "s" in a check's evidence while the check itself
     *   was right. Write `\\s`, and every other regex backslash doubled.
     * Or write the probe as a function and send `(${fn.toString()})()` — the
     * reveal check does — which has none of the three.
     *
     * A PROBE THAT SCROLLS uses `behavior: 'instant'`. The site sets
     * `scroll-behavior: smooth` and `scrollIntoView` obeys it, so a probe
     * measures wherever the animation had got to: two cards were once "pressed"
     * mid-scroll, never reached, and the line read green.
     *
     * Every way this can come back without a value FAILS, naming the check,
     * the page and the reason. It used to read `r.result.result.value`
     * unguarded, so a CDP error — a closed target, another process's browser
     * on the port — surfaced as `Cannot read properties of undefined` with no
     * page and no cause (TEMPLATE-NOTES B15).
     */
    async eval(expression, awaitPromise = false) {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise });
      const where = `verify(${name}) on ${at}`;
      if (r.error) {
        throw new Error(`${where}: CDP refused Runtime.evaluate — ${r.error.message ?? JSON.stringify(r.error)}`);
      }
      if (r.result?.exceptionDetails) {
        const ex = r.result.exceptionDetails;
        throw new Error(`${where}: page threw — ${ex.exception?.description ?? ex.text}`);
      }
      if (!r.result?.result) {
        throw new Error(`${where}: Runtime.evaluate returned no result — ${JSON.stringify(r).slice(0, 200)}`);
      }
      return r.result.result.value;
    },
    close: () => {
      ws.close();
      chrome.kill();
    },
  };
}

/**
 * The preview server's port, and the URL every check measures. ONE place
 * (TEMPLATE-NOTES B13): run.mjs serves on PORT and every check reads BASE, and
 * both come from here. They used to be read separately — run.mjs from PORT,
 * this file from BASE with its own 4321 default — so `PORT=4331 npm run verify`
 * served on 4331 and measured whatever was on 4321.
 */
export const PORT = Number(process.env.PORT ?? 4321);
export const BASE = `http://localhost:${PORT}`;

/**
 * The pages added AS CONTENT (src/content/pages/*.md with a `slug`), which
 * src/pages/[slug].astro builds. EVERY one is swept, not one per shape: each is
 * its own list of sections, so each is its own shape. And they are read from the
 * content, not written below, because whoever adds one in Editing mode may not
 * touch scripts/ (scripts/verify/edit-scope.mjs) — a page that had to be listed
 * here by hand would ship unswept.
 *
 * Read with a line match, not a YAML parser (dependencies are default-no): the
 * schema allows one `slug: <word>` line in the frontmatter, and if this ever
 * misreads one, the contract `swept pages cover the build` fails on the page it
 * missed.
 */
export function contentPages(dir = resolve('src/content/pages')) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true })
    .filter((f) => String(f).endsWith('.md'))
    .flatMap((f) => {
      const front = readFileSync(resolve(dir, String(f)), 'utf8').match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
      const slug = front.match(/^slug:\s*['"]?([^'"\s#]+)['"]?\s*(?:#.*)?$/m)?.[1];
      return slug ? [`/${slug}`] : [];
    })
    .sort();
}

/**
 * The posts (src/content/posts/*.md), which src/pages/posts/[slug].astro
 * builds: /posts/<slug>. EVERY one is swept, for the reason every content page
 * is — a post's body is whatever its editor wrote, so each is its own shape —
 * and read from the content for the same reason. PROJECT: a site with hundreds
 * of posts may sweep a sample instead; that is a ruling, recorded where
 * EVERY_MEMBER_SWEPT lives (contracts.mjs), not a quiet edit here.
 */
export function postPages(dir = resolve('src/content/posts')) {
  return contentPages(dir).map((p) => `/posts${p}`);
}

/**
 * Every page the build emits with the styleguide route on. PROJECT: extend as
 * real pages land — a page that is not in this list is a page nothing verifies.
 *
 * ENFORCED, not just requested: the contract `swept pages cover the build`
 * (contracts.mjs) fails when dist/ emits a page this list does not name, or a
 * dynamic route family with no member here (TEMPLATE-NOTES B14). For a family,
 * one page per distinct SHAPE is the rule — the members that between them
 * render every optional branch and every section type — not every member.
 */
export const PAGES = ['/', '/contact', '/styleguide', '/404', '/posts', ...contentPages(), ...postPages()];

/**
 * The first pixel of every declared breakpoint, read from the tokens in
 * src/styles/global.css. A min-width layout is at its tightest the moment it
 * switches on: the desktop nav at lg is drawn into 992 px, and a 1024 sweep
 * hands it 32 px of slack it will not have on a real screen. Read, not copied,
 * so adding or moving a breakpoint moves the sweep with it.
 */
function breakpointWidths() {
  const css = readFileSync(resolve('src/styles/global.css'), 'utf8');
  const found = [...css.matchAll(/--breakpoint-([a-z0-9]+):\s*([\d.]+)rem;/g)].map(([, , rem]) => Math.round(Number(rem) * 16));
  if (found.length === 0) {
    throw new Error('verify: no --breakpoint-* tokens found in src/styles/global.css; the sweep cannot know where layouts switch.');
  }
  return found;
}

/**
 * §9's widths: the device widths, plus the first pixel of every breakpoint.
 * Not negotiable, and not a sample.
 */
export const WIDTHS = [...new Set([320, 360, 390, 430, 1024, 1440, ...breakpointWidths()])].sort((a, b) => a - b);
