// Contract assertions against the BUILT OUTPUT (§9).
//
// This file exists for rules the compiler cannot enforce. The system's recurring
// move is convention → compile error where possible, convention → assertion where
// not; "documented" is the weakest of the three and is never the resting place.
// Everything here was a paragraph in ARCHITECTURE.md that something had already
// violated while the paragraph sat there being correct.
//
// Each contract states the rule, what would break it, and how it is checked, so a
// failure here reads as a design violation rather than as a broken test.

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, relative, resolve as resolvePath } from 'node:path';
import { result, line, passed } from './lib/report.mjs';
import { ensureBuild, servedFiles } from './lib/builds.mjs';
import { isMain } from './lib/main.mjs';
import { PAGES } from './lib/cdp.mjs';

const DIST = process.env.DIST ?? 'dist';

const read = (file) => {
  const path = join(DIST, file);
  if (!existsSync(path)) throw new Error(`verify: ${path} is missing — run \`npm run build:styleguide\` first.`);
  return readFileSync(path, 'utf8');
};

/**
 * §8 — A FORM WITH NO CONFIGURED ENDPOINT SHIPS DISABLED.
 *
 * Paid for. `src/scripts/contact.ts` lifted `disabled` unconditionally, so an
 * unconfigured build rendered "this form is not live yet" directly above a
 * working-looking submit button: the two halves of the page disagreeing, with the
 * misleading half being the interactive one. A screenshot found it; nothing
 * asserted it. This is that assertion.
 *
 * The check is on the BUILT HTML, not on the source, because the rule is about
 * what a visitor receives. `data-contact-ready` present means a Turnstile site key
 * exists, so the module is allowed to enable the form; absent means every control
 * must carry `disabled` and the module must refuse.
 *
 * EVERY CONTROL TYPE, and the breakdown is reported rather than summed, so the
 * next person can see at a glance that the checkbox and the radios are actually
 * in the population. A contract that says "8 controls" hides a control type
 * dropping out of the form entirely.
 */
/**
 * Is this tag carrying the `disabled` ATTRIBUTE?
 *
 * Not `/\bdisabled\b/` on the raw tag — and that naive version is why this
 * function exists. Every button in this system carries Tailwind's
 * `disabled:pointer-events-none disabled:opacity-40` in its class list, and
 * `disabled` followed by `:` is a word boundary, so the naive test returned true
 * for every button whether or not it was disabled. The contract passed its own
 * fault injection for the wrong reason, which is the exact failure the
 * demonstrate-your-failure-mode rule (§9) exists to surface.
 *
 * Blanking quoted attribute VALUES first leaves only attribute names to match.
 */
const hasDisabledAttribute = (tag) => {
  const namesOnly = tag.replace(/=\s*"[^"]*"/g, '=""').replace(/=\s*'[^']*'/g, "=''");
  return /\sdisabled(\s|=|\/?>)/.test(namesOnly);
};

function formShipsDisabled() {
  const notes = [];
  let checks = 0;
  let failures = 0;

  const pages = readdirSync(DIST).filter((f) => f.endsWith('.html'));
  for (const file of pages) {
    const html = read(file);
    const forms = [...html.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/g)].map((m) => m[0]);
    for (const form of forms) {
      if (!/data-contact-form/.test(form)) continue;
      checks++;

      const ready = /data-contact-ready/.test(form);
      const submits = [...form.matchAll(/<(button|input)\b[^>]*type=["']submit["'][^>]*>/g)].map((m) => m[0]);

      /* `<fieldset disabled>` disables every control inside it, per the HTML
         spec, and that is the correct way to make a radio group inert — so a
         contract that only looked for the attribute on each control would
         false-positive on correct markup. Model the real rule, not a convention:
         collect the character ranges covered by a disabled fieldset, and treat
         anything inside one as disabled. A contract people have to work around
         is a contract people delete. */
      const disabledRanges = [];
      for (const m of form.matchAll(/<fieldset\b[^>]*>/g)) {
        if (!hasDisabledAttribute(m[0])) continue;
        const close = form.indexOf('</fieldset>', m.index);
        disabledRanges.push([m.index, close === -1 ? form.length : close]);
      }
      const insideDisabledFieldset = (at) => disabledRanges.some(([a, b]) => at > a && at < b);

      const controls = [...form.matchAll(/<(input|textarea|select|button)\b[^>]*>/g)]
        .map((m) => ({ tag: m[0], element: m[1], at: m.index }))
        // The honeypot is deliberately not disabled: a bot must be able to fill
        // it, which is the entire mechanism.
        .filter((c) => !/company_website/.test(c.tag))
        // Nothing types into a hidden input.
        .filter((c) => !/type=["']hidden["']/.test(c.tag));

      if (ready) {
        notes.push(`${file}: contact form is configured (data-contact-ready) — enable path allowed`);
        continue;
      }

      /* Report the population by type. "8 controls" hides a control type falling
         out of the form; "checkbox 1, radio 3, select 1" does not. */
      const kindOf = (c) => {
        const type = /type=["']([a-z]+)["']/.exec(c.tag)?.[1];
        return c.element === 'input' ? (type ?? 'text') : c.element;
      };
      const breakdown = {};
      for (const c of controls) breakdown[kindOf(c)] = (breakdown[kindOf(c)] ?? 0) + 1;
      const census = Object.entries(breakdown)
        .sort()
        .map(([k, n]) => `${k} ${n}`)
        .join(', ');

      const enabledSubmits = submits.filter((c) => !hasDisabledAttribute(c));
      const enabled = controls.filter((c) => !hasDisabledAttribute(c.tag) && !insideDisabledFieldset(c.at));

      if (submits.length === 0) {
        failures++;
        notes.push(`${file}: contact form has no submit control — cannot verify the ships-disabled rule`);
      } else if (enabledSubmits.length) {
        failures++;
        notes.push(
          `${file}: SUBMIT CONTROL IS ENABLED on a build with no configured endpoint (§8). ` +
            'An unverified endpoint must not be reachable.',
        );
        notes.push(`    ${enabledSubmits[0].slice(0, 140)}`);
      } else if (enabled.length) {
        failures++;
        for (const c of enabled) {
          notes.push(
            `${file}: ${kindOf(c).toUpperCase()} CONTROL "${/name=["']([^"']*)["']/.exec(c.tag)?.[1] ?? '?'}" ` +
              'IS ENABLED with no configured endpoint (§8). A control that accepts input invites someone ' +
              'to fill this form and lose it.',
          );
          notes.push(`    ${c.tag.slice(0, 140)}`);
        }
      } else {
        notes.push(`${file}: ships disabled — ${controls.length} controls (${census}), no endpoint configured`);
      }
    }
  }

  if (checks === 0) notes.push('no [data-contact-form] in this build — nothing to assert');
  return { checks, failures, notes };
}

/**
 * §2.4 / §10 — A PRODUCTION BUILD EMITS NO STYLEGUIDE ROUTE.
 *
 * The gate is an injected route rather than a `noindex`, because `noindex` is a
 * request and not existing is a fact. But "the integration does the right thing"
 * is exactly the kind of claim that stays true until someone edits the config, so
 * it gets asserted: run a real production build into a scratch directory and look.
 *
 * A leaked styleguide on a client site publishes that client's token values,
 * component inventory and internal notes to anyone who guesses the URL.
 */
function productionOmitsStyleguide() {
  const notes = [];
  const build = ensureBuild('production');
  if (!build.ok) {
    return { checks: 1, failures: 1, notes: ['production build failed', build.log] };
  }
  const out = build.dir;

  const leaked = readdirSync(out).filter((f) => /styleguide/i.test(f));
  if (leaked.length) {
    return {
      checks: 1,
      failures: 1,
      notes: [`PRODUCTION BUILD EMITTED THE STYLEGUIDE: ${leaked.join(', ')} (§2.4/§10)`],
    };
  }
  notes.push(`production build emits ${readdirSync(out).filter((f) => f.endsWith('.html')).length} page(s), none of them the styleguide`);
  return { checks: 1, failures: 0, notes };
}

/* ---------------------------------------------------------------------------
   Shared by the three contracts below: the builds a visitor can receive, and
   small readers over their HTML. Attribute values are read as Astro emits them
   (double-quoted); `&amp;` is the only entity that occurs in a URL here.
   ------------------------------------------------------------------------- */

/** The styleguide build plus both production-shaped builds. */
function shippedBuilds() {
  const builds = [{ name: 'styleguide build', dir: DIST, ok: existsSync(join(DIST, 'index.html')), log: '' }];
  for (const name of ['production', 'configured']) builds.push(ensureBuild(name));
  return builds;
}

/** The canonical origin, from the one module that declares it. */
const SITE_ORIGIN = /origin:\s*'([^']+)'/.exec(readFileSync('src/consts.ts', 'utf8'))?.[1] ?? '';

const attr = (tag, name) => {
  const m = new RegExp(`\\s${name}="([^"]*)"`, 'i').exec(tag);
  return m ? m[1].replace(/&amp;/g, '&') : null;
};
const tags = (html, names) => [...html.matchAll(new RegExp(`<(?:${names})\\b[^>]*>`, 'gi'))].map((m) => m[0]);

/** `contact.html` → `/contact`, `index.html` → `/`, `a/index.html` → `/a/`. */
const pagePath = (file) => '/' + file.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '');

/**
 * B6 — EVERY INTERNAL LINK RESOLVES, IN EVERY BUILD THAT SHIPS.
 *
 * §9 demands zero broken refs for images and says nothing about `href`, and a
 * static build has no objection to an anchor pointing at a URL it never wrote. A
 * 404 is not a rendering defect: it builds clean, types clean, sweeps clean and
 * passes axe. A project on this system shipped two dead footer links on every
 * page from its first build, and the starter itself linked /styleguide ten times
 * from every page of a production build that does not emit it.
 *
 * Internal means relative, root-relative or on the canonical origin. A link
 * resolves when the build emits the file it names (format: 'file', so /contact
 * is contact.html) or when _redirects sends it somewhere. A FRAGMENT must name an
 * element on the target page: a skip link or an index entry pointing at an id no
 * page has is a link that goes nowhere while looking like it works.
 */
function internalLinksResolve() {
  const notes = [];
  let checks = 0;
  let failures = 0;

  for (const build of shippedBuilds()) {
    if (!build.ok) {
      checks++;
      failures++;
      notes.push(`${build.name}: build failed — ${build.log}`);
      continue;
    }
    const files = new Set(servedFiles(build.dir));
    const redirects = existsSync(join(build.dir, '_redirects'))
      ? new Set(
          readFileSync(join(build.dir, '_redirects'), 'utf8')
            .split('\n')
            .map((l) => l.trim())
            .filter((l) => l && !l.startsWith('#'))
            .map((l) => l.split(/\s+/)[0]),
        )
      : new Set();
    const ids = new Map();
    const idsOf = (file) => {
      if (!ids.has(file)) {
        const html = readFileSync(join(build.dir, file), 'utf8');
        ids.set(file, new Set([...html.matchAll(/\s(?:id|name)="([^"]+)"/g)].map((m) => m[1])));
      }
      return ids.get(file);
    };
    const fileFor = (pathname) => {
      const p = decodeURIComponent(pathname).replace(/^\//, '');
      const bare = p.replace(/\/$/, '');
      return [p === '' ? 'index.html' : null, p, `${bare}.html`, `${bare}/index.html`].find((c) => c && files.has(c));
    };

    const dead = new Map();
    let links = 0;
    for (const page of [...files].filter((f) => f.endsWith('.html'))) {
      const html = readFileSync(join(build.dir, page), 'utf8');
      const base = new URL(pagePath(page), SITE_ORIGIN || 'https://site.invalid');
      for (const tag of tags(html, 'a|link')) {
        const href = attr(tag, 'href');
        if (href === null || href === '' || href === '#') continue;
        if (/^\/\//.test(href)) continue;
        if (/^[a-z][a-z0-9+.-]*:/i.test(href) && !(SITE_ORIGIN && href.startsWith(SITE_ORIGIN))) continue;
        const url = new URL(href, base);
        links++;
        const target = fileFor(url.pathname);
        let problem = null;
        if (!target) {
          if (!redirects.has(url.pathname)) problem = 'no such page in this build';
        } else if (url.hash && target.endsWith('.html') && !idsOf(target).has(decodeURIComponent(url.hash.slice(1)))) {
          problem = `${pagePath(target)} has no element with id "${decodeURIComponent(url.hash.slice(1))}"`;
        }
        if (problem) {
          const key = `${href} — ${problem}`;
          if (!dead.has(key)) dead.set(key, new Set());
          dead.get(key).add(pagePath(page));
        }
      }
    }

    checks += links;
    failures += [...dead.values()].reduce((n, pages) => n + pages.size, 0);
    notes.push(`${build.name}: ${links} internal link(s), ${dead.size} dead target(s)`);
    for (const [key, pages] of dead) {
      notes.push(`    DEAD LINK ${key} — on ${pages.size} page(s): ${[...pages].slice(0, 4).join(', ')}`);
    }
  }
  return { checks, failures, notes };
}

/**
 * NO COMMENTS IN ANYTHING A VISITOR CAN DOWNLOAD.
 *
 * Source is commented freely; the built site carries none of it. A flat rule on
 * purpose: the author of a comment is the last person able to judge whether it
 * is safe to publish. This starter once served the paragraph explaining its
 * contact form's honeypot, beside the form, to the bots it existed to fool.
 *
 * Checked in the BUILD, because Astro strips an HTML comment in some positions
 * (a direct child of a component's slot) and ships it verbatim in others (inside
 * a plain element) — a grep of source flags both and half its hits are false,
 * and a fault injected in the stripped position passes. Per file type:
 *   html, svg, xml   `<!--`, plus inline <script>/<style> read as js/css
 *   css              any block comment, including `/*!` legal comments
 *   js               block comments, and line comments at the start of a line
 *                    (where a minifier leaves `//# sourceMappingURL`)
 *   txt              `#` lines (robots.txt)
 *   llms.txt         `<!--`: it is MARKDOWN served as .txt (llmstxt.org), so
 *                    its `#` lines are headings and its comments are HTML ones
 * Host-consumed files (_headers, _redirects) are never served and are skipped.
 */
/** Served as .txt, written in Markdown (llmstxt.org): `#` is a heading there. */
const MARKDOWN_TXT = new Set(['llms.txt', 'llms-full.txt']);

function noCommentsShipped() {
  const notes = [];
  let checks = 0;
  let failures = 0;

  const jsComments = (code) => [
    ...[...code.matchAll(/\/\*[\s\S]{0,48}/g)].map((m) => m[0]),
    ...[...code.matchAll(/^[ \t]*\/\/.{0,48}/gm)].map((m) => m[0]),
  ];
  const cssComments = (code) => [...code.matchAll(/\/\*[\s\S]{0,48}/g)].map((m) => m[0]);
  const markupComments = (code) => [...code.matchAll(/<!--[\s\S]{0,48}/g)].map((m) => m[0]);

  for (const build of shippedBuilds()) {
    if (!build.ok) {
      checks++;
      failures++;
      notes.push(`${build.name}: build failed — ${build.log}`);
      continue;
    }
    let scanned = 0;
    let found = 0;
    const summaryAt = notes.length;
    notes.push('');
    for (const file of servedFiles(build.dir)) {
      const ext = file.split('.').pop().toLowerCase();
      if (!['html', 'svg', 'xml', 'css', 'js', 'mjs', 'txt'].includes(ext)) continue;
      const code = readFileSync(join(build.dir, file), 'utf8');
      let hits = [];
      if (ext === 'html') {
        hits = markupComments(code);
        for (const m of code.matchAll(/<(script|style)\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
          if (/application\/ld\+json/.test(m[2])) continue;
          hits.push(...(m[1].toLowerCase() === 'style' ? cssComments(m[3]) : jsComments(m[3])));
        }
      } else if (ext === 'svg' || ext === 'xml') hits = markupComments(code);
      else if (ext === 'css') hits = cssComments(code);
      else if (ext === 'js' || ext === 'mjs') hits = jsComments(code);
      else if (MARKDOWN_TXT.has(file)) hits = markupComments(code);
      else if (ext === 'txt') hits = [...code.matchAll(/^[ \t]*#.{0,48}/gm)].map((m) => m[0]);

      checks++;
      scanned++;
      if (hits.length) {
        failures++;
        found += hits.length;
        notes.push(
          `    ${build.name}: ${file} ships ${hits.length} comment(s) — ` +
            hits.slice(0, 2).map((h) => JSON.stringify(h.replace(/\s+/g, ' ') + '…')).join(', '),
        );
      }
    }
    notes[summaryAt] = `${build.name}: ${scanned} served file(s) scanned, ${found} comment(s)`;
  }
  if (failures) {
    notes.push(
      '    Comment in source with {/* … */} in .astro templates (compiled away) — never <!-- -->, which ships. ' +
        "CSS legal comments are stripped by astro.config.mjs's build hook.",
    );
  }
  return { checks, failures, notes };
}

/**
 * Third-party origins this system loads, and every CSP directive each one needs.
 * A script from another origin rarely needs only `script-src`: it frames, it
 * calls home. Declaring the set is what lets the CSP contract demand ALL of them
 * — the per-directive gap is exactly where a form broke in production once
 * (`connect-src` named a service the site no longer used and not the one it
 * posted to; every submission was refused by the browser).
 *
 * PROJECT: a new third party is declared here, with its reason, in the same
 * change that adds it to `_headers` and to the JS census.
 */
const THIRD_PARTY = [
  {
    origin: 'https://challenges.cloudflare.com',
    /* Per Cloudflare's Turnstile CSP reference (checked 2026-10-01): script-src
       and frame-src. NOT connect-src — the widget talks to its own origin from
       inside its iframe; only pre-clearance mode needs connect-src, and then
       'self', for the cf_clearance endpoint. The starter used to admit
       connect-src too, on an assumption nobody had checked. */
    directives: ['script-src', 'frame-src'],
    why: 'Cloudflare Turnstile on the contact form (§8): the script loads from it and renders its challenge in an iframe from it.',
  },
];

/** Where each kind of reference in the built output is governed by the CSP. */
function cspReferences(dir) {
  const refs = new Map();
  const add = (directive, url) => {
    if (!url) return;
    for (const u of url.split(',').map((c) => c.trim().split(/\s+/)[0]).filter(Boolean)) {
      if (!refs.has(directive)) refs.set(directive, new Set());
      refs.get(directive).add(u);
    }
  };
  for (const file of servedFiles(dir)) {
    const code = () => readFileSync(join(dir, file), 'utf8');
    if (file.endsWith('.html')) {
      const html = code();
      for (const t of tags(html, 'script')) add('script-src', attr(t, 'src'));
      for (const t of tags(html, 'link')) {
        const rel = (attr(t, 'rel') ?? '').toLowerCase();
        if (rel === 'stylesheet') add('style-src', attr(t, 'href'));
        if (/icon/.test(rel)) add('img-src', attr(t, 'href'));
        if (rel === 'preload' && attr(t, 'as') === 'font') add('font-src', attr(t, 'href'));
      }
      for (const t of tags(html, 'img')) {
        add('img-src', attr(t, 'src'));
        add('img-src', attr(t, 'srcset'));
      }
      for (const t of tags(html, 'source')) {
        add('img-src', attr(t, 'srcset'));
        add('media-src', attr(t, 'src'));
      }
      for (const t of tags(html, 'video|audio')) {
        add('media-src', attr(t, 'src'));
        add('media-src', attr(t, 'data-src'));
        add('img-src', attr(t, 'poster'));
      }
      for (const t of tags(html, 'iframe')) add('frame-src', attr(t, 'src'));
      for (const t of tags(html, 'form')) add('form-action', attr(t, 'action') ?? '');
      for (const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) cssRefs(m[1], add);
    } else if (file.endsWith('.css')) {
      cssRefs(code(), add);
    }
  }
  return refs;
}

function cssRefs(css, add) {
  for (const m of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
    add(/\.(woff2?|ttf|otf)(\?|#|$)/i.test(m[1]) ? 'font-src' : 'img-src', m[1]);
  }
}

/** A reference as the CSP sees it: `'self'`, a scheme like `data:`, or an origin. */
function sourceOf(url) {
  if (url === '' || url.startsWith('/') && !url.startsWith('//')) return "'self'";
  if (/^data:/i.test(url)) return 'data:';
  if (/^blob:/i.test(url)) return 'blob:';
  if (!/^[a-z][a-z0-9+.-]*:|^\/\//i.test(url)) return "'self'";
  const u = new URL(url, SITE_ORIGIN || 'https://site.invalid');
  return SITE_ORIGIN && u.origin === SITE_ORIGIN ? "'self'" : u.origin;
}

/** Does a CSP source list admit this source? */
function admits(list, source) {
  return list.some((s) => {
    if (s === source || s === '*' && !/^'|^(data|blob):$/.test(source)) return true;
    if (/^[a-z]+:$/.test(s) && !source.startsWith("'")) return source.startsWith(s);
    const wild = /^(https?:\/\/)?\*\.(.+)$/.exec(s);
    return Boolean(wild && /^https?:\/\//.test(source) && new URL(source).hostname.endsWith('.' + wild[2]));
  });
}

/** Parses the Content-Security-Policy set for `/*` in a build's _headers. */
function readCsp(dir) {
  const path = join(dir, '_headers');
  if (!existsSync(path)) return null;
  const line = readFileSync(path, 'utf8')
    .split('\n')
    .find((l) => /^\s*Content-Security-Policy:/i.test(l));
  if (!line) return null;
  const policy = new Map();
  for (const part of line.replace(/^\s*Content-Security-Policy:\s*/i, '').split(';')) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name) policy.set(name.toLowerCase(), sources);
  }
  return policy;
}

const KEYWORD = /^'/;
const FETCH_DIRECTIVES = ['script-src', 'style-src', 'img-src', 'font-src', 'media-src', 'connect-src', 'frame-src'];

/**
 * B7 — THE CSP MATCHES WHAT THE SITE ACTUALLY LOADS, IN BOTH DIRECTIONS.
 *
 * A CSP is a response header, and `astro dev` and `astro preview` do not apply
 * `_headers`, so the policy is inert everywhere except a real deploy. No rendered
 * check can see it. This reads `_headers` beside each production-shaped build and
 * the references in that build, per directive:
 *
 *   1. everything the build loads is admitted by the directive that governs it
 *      — including every directive a declared THIRD_PARTY needs, once the build
 *      loads anything from it;
 *   2. every non-keyword source the policy admits is used by some build — which
 *      is what catches an allowlist rotting into a list of things somebody once
 *      used, or might.
 *
 * PER DIRECTIVE, not as a flat set of origins: an earlier version of this check
 * elsewhere read the policy as one set, so an origin removed from `connect-src`
 * while it stayed in `form-action` looked fine — and passed its own fault
 * injection.
 */
function cspMatchesTheSite() {
  const notes = [];
  let checks = 0;
  let failures = 0;
  const fail = (msg) => {
    failures++;
    notes.push(`    ${msg}`);
  };

  const builds = ['production', 'configured'].map(ensureBuild);
  const used = new Map();
  for (const build of builds) {
    if (!build.ok) {
      checks++;
      fail(`${build.name}: build failed — ${build.log}`);
      continue;
    }
    const policy = readCsp(build.dir);
    checks++;
    if (!policy) {
      fail(`${build.name}: no Content-Security-Policy in _headers`);
      continue;
    }
    /* The build's summary line goes ABOVE its failures, so each failure reads
       under the build it belongs to. */
    const summaryAt = notes.length;
    notes.push('');
    const governing = (d) => policy.get(d) ?? policy.get('default-src') ?? [];
    const refs = cspReferences(build.dir);
    const markUsed = (d, src) => {
      if (!used.has(d)) used.set(d, new Set());
      used.get(d).add(src);
    };

    let n = 0;
    for (const [directive, urls] of refs) {
      for (const url of urls) {
        const src = sourceOf(url);
        markUsed(directive, src);
        checks++;
        n++;
        if (!admits(governing(directive), src)) {
          fail(`${build.name}: ${directive} does not admit ${src}, which the build loads (${url.slice(0, 80)})`);
        }
      }
    }
    const referenced = new Set([...refs.values()].flatMap((u) => [...u].map(sourceOf)));
    for (const tp of THIRD_PARTY.filter((t) => referenced.has(t.origin))) {
      for (const directive of tp.directives) {
        markUsed(directive, tp.origin);
        checks++;
        if (!admits(governing(directive), tp.origin)) {
          fail(`${build.name}: ${directive} does not admit ${tp.origin}. This build loads from it, and it is declared as needing ${directive} — ${tp.why}`);
        }
      }
    }
    notes[summaryAt] = `${build.name}: ${n} reference(s) checked against the directive that governs each`;
  }

  /* Direction 2, over the union of both builds. */
  const policy = builds.find((b) => b.ok) && readCsp(builds.find((b) => b.ok).dir);
  if (policy) {
    for (const [directive, sources] of policy) {
      if (!FETCH_DIRECTIVES.includes(directive) && directive !== 'form-action') continue;
      for (const s of sources.filter((x) => !KEYWORD.test(x))) {
        checks++;
        const seen = [...(used.get(directive) ?? [])];
        if (!seen.some((src) => admits([s], src))) {
          fail(
            `${directive} admits ${s}, and no build of this site loads anything there. A permission nothing uses ` +
              "is how an allowlist rots; remove it, or declare what needs it.",
          );
        }
      }
    }
  }
  return { checks, failures, notes };
}

/**
 * §4.2 — `as` IS RESERVED FOR SECTION, AS A NAME.
 *
 * A leaf component whose `Props` declares a key called `as` can have its entire
 * `Props` type silently discarded — every prop on it stops being checked, with no
 * error anywhere. `VisuallyHidden` shipped that way: `<VisuallyHidden as={42}
 * nonsense="x">` raised nothing at all.
 *
 * The trigger is narrow (see §4.2 for the exact mechanism) and depends on an
 * unrelated detail of the file, which is precisely why the rule is about the NAME
 * rather than about the circumstances: a rule you have to re-derive per file is a
 * rule that gets it wrong once.
 *
 * A static check rather than a type probe, because the failure is the ABSENCE of
 * type errors — there is nothing for `astro check` to report. Reading the source
 * for the name is the only reliable detector.
 */
function asPropReservedForSection() {
  const notes = [];
  let checks = 0;
  let failures = 0;

  for (const file of componentFiles()) {
    const source = readFileSync(file, 'utf8');
    const frontmatter = /^---\n([\s\S]*?)\n---/.exec(source)?.[1];
    if (!frontmatter) continue;
    checks++;
    if (!/^\s*as\??\s*:/m.test(frontmatter)) continue;
    if (file.endsWith('Section.astro')) {
      notes.push(`${file}: declares \`as\` — the one sanctioned use (§4.2), typing re-verified`);
      continue;
    }
    failures++;
    notes.push(
      `${file}: declares an \`as\` prop. §4.2 reserves that NAME for Section — on a leaf ` +
        'component it can discard the entire Props type, silently. Rename it (headingLevel, ' +
        'element, variant …).',
    );
  }

  notes.push(`${checks} component(s) scanned for a reserved \`as\` prop`);
  return { checks, failures, notes };
}

/** Every .astro file under src/components, for the source-level contracts. */
function componentFiles() {
  const components = [];
  const walkSrc = (dir) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walkSrc(full);
      else if (full.endsWith('.astro')) components.push(full);
    }
  };
  walkSrc('src/components');
  return components;
}

/**
 * F10 — EVERY BLOCK OWNS ITS SCRIPT.
 *
 * A behaviour a block needs is imported BY THE BLOCK, in its own `<script>`.
 * Astro then emits it on exactly the pages that render the block, and nowhere
 * else. Imported by the page that happens to use the block today, the block
 * renders anywhere else — a new page, a page built from content — as markup
 * without behaviour, and nothing fails: a carousel on the first project built
 * on this system lost its loop and drag that way. And a script imported by
 * nothing ships on no page while whatever it was for renders dead, as this
 * starter's video clip did.
 *
 * Read from source: every module in src/scripts/ must be imported, and only
 * from src/components/, unless it is declared below as belonging to a page.
 */
const PAGE_SCRIPTS = {
  contact: { page: 'src/pages/contact.astro', why: 'The contact form is the page, not a block: one form, on one page (§8).' },
};

function blocksOwnTheirScripts() {
  const notes = [];
  let checks = 0;
  let failures = 0;
  const astroFiles = [];
  const walkSrc = (dir) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walkSrc(full);
      else if (full.endsWith('.astro')) astroFiles.push(full);
    }
  };
  walkSrc('src');

  const importers = new Map();
  for (const file of astroFiles) {
    const text = readFileSync(file, 'utf8');
    for (const block of text.matchAll(/<script(?![^>]*is:inline)[^>]*>([\s\S]*?)<\/script>/g)) {
      for (const m of block[1].matchAll(/import\s+['"][./]*scripts\/([\w-]+)(?:\.ts)?['"]/g)) {
        if (!importers.has(m[1])) importers.set(m[1], []);
        importers.get(m[1]).push(file);
      }
    }
  }

  const scripts = readdirSync('src/scripts').filter((f) => f.endsWith('.ts')).map((f) => f.replace(/\.ts$/, ''));
  for (const name of scripts) {
    checks++;
    const by = importers.get(name) ?? [];
    if (!by.length) {
      failures++;
      notes.push(
        `src/scripts/${name}.ts is imported by nothing — it ships on no page, and whatever needs it renders without its ` +
          'behaviour. Import it from the block that needs it.',
      );
      continue;
    }
    const declared = PAGE_SCRIPTS[name];
    for (const file of by) {
      if (file.startsWith('src/components/')) continue;
      if (declared && file === declared.page) continue;
      failures++;
      notes.push(
        `src/scripts/${name}.ts is imported by ${file}, a page — the block that needs it renders without it on every ` +
          'other page. Move the import into the block.',
      );
    }
  }
  for (const name of Object.keys(PAGE_SCRIPTS)) {
    if (!scripts.includes(name)) {
      failures++;
      notes.push(`PAGE_SCRIPTS declares ${name}, which src/scripts/ no longer has — remove the declaration.`);
    }
  }
  if (!failures) notes.push(`${scripts.length} script(s), each imported by the block that needs it (${Object.keys(PAGE_SCRIPTS).length} page-owned, declared)`);
  return { checks, failures, notes };
}

/**
 * Astro — `slot` IS RESERVED, AS A PROP NAME. No exceptions.
 *
 * `slot` is Astro's slot-assignment attribute, consumed before a component sees
 * its props. So a component that declares a `slot` prop never receives it — and
 * worse, a component passed `slot="…"` as a direct child of a parent with no
 * matching named slot is DISCARDED: no error, no warning, no element. A project
 * built on this system shipped its category pages with no hero image that way,
 * with `astro check` and the whole of §9 green, because nothing in the output
 * was wrong; there was simply less of it.
 *
 * Static, for the same reason as the `as` contract: the failure is an absence,
 * and an absence gives a type checker nothing to report.
 */
function slotPropReserved() {
  const notes = [];
  let checks = 0;
  let failures = 0;

  for (const file of componentFiles()) {
    const frontmatter = /^---\n([\s\S]*?)\n---/.exec(readFileSync(file, 'utf8'))?.[1];
    if (!frontmatter) continue;
    checks++;
    if (!/^\s*slot\??\s*:/m.test(frontmatter)) continue;
    failures++;
    notes.push(
      `${file}: declares a \`slot\` prop. \`slot\` is reserved by Astro for slot assignment — the ` +
        'attribute is consumed before the component sees it, and a component passed `slot="…"` as a direct ' +
        'child of a parent with no matching named slot is silently dropped. Rename it (`label`, `name`, `area` …).',
    );
  }

  notes.push(`${checks} component(s) scanned for a reserved \`slot\` prop`);
  return { checks, failures, notes };
}

/**
 * A10 — EVERY BUILD THAT SHIPS HAS A 404 PAGE, AND IT IS NOT INDEXED.
 *
 * Without `404.html`, Cloudflare Pages treats the site as a single-page app and
 * answers any unknown path with the home page and a 200: unlimited duplicate
 * home pages, and crawlers parsing it as whatever file they asked for. The
 * template shipped without one; the first site built from it found out from
 * PageSpeed. Nothing renders wrong when the page is missing — there is simply a
 * file the host looks for and does not find — so it is asserted here.
 *
 * Three things per build: the file exists, it says noindex, and the sitemap
 * does not list it. The 404 STATUS is a fact about the host and is checkable
 * only after a deploy; that is a launch checklist item, not this contract.
 */
function notFoundPageShips() {
  const notes = [];
  let checks = 0;
  let failures = 0;

  for (const build of shippedBuilds()) {
    if (!build.ok) {
      checks++;
      failures++;
      notes.push(`${build.name}: build failed — ${build.log}`);
      continue;
    }
    const page = join(build.dir, '404.html');
    checks++;
    if (!existsSync(page)) {
      failures++;
      notes.push(
        `${build.name}: no 404.html — Cloudflare Pages will answer every unknown URL with the home page and a 200. ` +
          'Restore src/pages/404.astro.',
      );
      continue;
    }
    checks++;
    const html = readFileSync(page, 'utf8');
    const robots = tags(html, 'meta').find((t) => attr(t, 'name') === 'robots');
    if (!robots || !/noindex/.test(attr(robots, 'content') ?? '')) {
      failures++;
      notes.push(`${build.name}: 404.html does not carry <meta name="robots" content="noindex"> — an error page must never be indexed.`);
    }
    checks++;
    const sitemap = existsSync(join(build.dir, 'sitemap.xml')) ? readFileSync(join(build.dir, 'sitemap.xml'), 'utf8') : '';
    if (/<loc>[^<]*\/404<\/loc>/.test(sitemap)) {
      failures++;
      notes.push(`${build.name}: sitemap.xml lists /404.`);
    }
  }

  if (!failures) notes.push(`${checks / 3} build(s): 404.html present, noindexed, absent from the sitemap`);
  return { checks, failures, notes };
}

/**
 * D17 — LLMS.TXT IS WELL-FORMED, AND EVERY LINK IN IT IS A PAGE WORTH INDEXING.
 *
 * /llms.txt is an index for language models (llmstxt.org): one H1, a blockquote
 * summary, then `## ` sections of `- [name](url): note` links. It is generated
 * from the same page list as the sitemap, and this asserts the result, not the
 * generator — per shipped build: the file exists; its shape is the format's; it
 * links something; and every link is absolute on the canonical origin, names a
 * page this build emits, and that page is not noindexed. A link the model
 * follows to a 404 or to a page the site told crawlers to ignore is the index
 * contradicting the site.
 */
function llmsTxtResolves() {
  const notes = [];
  let checks = 0;
  let failures = 0;
  const fail = (msg) => {
    failures++;
    notes.push(msg);
  };

  for (const build of shippedBuilds()) {
    if (!build.ok) {
      checks++;
      fail(`${build.name}: build failed — ${build.log}`);
      continue;
    }
    const failedBefore = failures;
    const file = join(build.dir, 'llms.txt');
    checks++;
    if (!existsSync(file)) {
      fail(`${build.name}: no llms.txt — restore src/pages/llms.txt.ts.`);
      continue;
    }
    const lines = readFileSync(file, 'utf8').split('\n');

    checks++;
    const h1s = lines.filter((l) => /^# /.test(l)).length;
    if (!/^# \S/.test(lines[0] ?? '') || h1s !== 1) {
      fail(`${build.name}: llms.txt must open with its one H1 ("# Name") — first line ${JSON.stringify(lines[0])}, ${h1s} H1 line(s).`);
    }
    checks++;
    const firstSection = lines.findIndex((l) => /^## /.test(l));
    const quote = lines.findIndex((l) => /^> \S/.test(l));
    if (quote < 0 || (firstSection >= 0 && quote > firstSection)) {
      fail(`${build.name}: llms.txt has no "> summary" blockquote before its first section.`);
    }

    const links = [];
    lines.forEach((l, i) => {
      if (firstSection < 0 || i <= firstSection || l === '' || /^## \S/.test(l)) return;
      const m = /^- \[((?:[^\]\\]|\\.)+)\]\(([^)\s]+)\)(?:: \S.*)?$/.exec(l);
      checks++;
      if (!m) fail(`${build.name}: llms.txt line ${i + 1} is not "## Section" or "- [name](url): note" — ${JSON.stringify(l.slice(0, 60))}`);
      else links.push({ line: i + 1, url: m[2] });
    });
    checks++;
    if (!links.length) fail(`${build.name}: llms.txt links nothing — an index with no entries.`);

    for (const { line, url } of links) {
      checks++;
      if (!SITE_ORIGIN || !url.startsWith(`${SITE_ORIGIN}/`)) {
        fail(`${build.name}: llms.txt line ${line} links ${url} — every link is absolute on the canonical origin (${SITE_ORIGIN}).`);
        continue;
      }
      const path = new URL(url).pathname.replace(/^\//, '').replace(/\/$/, '');
      const target = [path === '' ? 'index.html' : null, `${path}.html`, `${path}/index.html`].find(
        (c) => c && existsSync(join(build.dir, c)),
      );
      if (!target) {
        fail(`${build.name}: llms.txt line ${line} links ${url}, which this build does not emit.`);
        continue;
      }
      const robots = tags(readFileSync(join(build.dir, target), 'utf8'), 'meta').find((t) => attr(t, 'name') === 'robots');
      if (robots && /noindex/.test(attr(robots, 'content') ?? '')) {
        fail(`${build.name}: llms.txt line ${line} links ${url}, which is noindexed — the index contradicts the page.`);
      }
    }
    if (failures === failedBefore) notes.push(`${build.name}: llms.txt well-formed, ${links.length} link(s), all built and indexable`);
  }
  return { checks, failures, notes };
}

/**
 * B14 — THE SWEPT PAGE LIST COVERS WHAT THE BUILD EMITS.
 *
 * Every rendered check — sweep, keyboard, reveal, axe — walks `PAGES` in
 * lib/cdp.mjs, a hand-kept list. A page missing from it is a page whose
 * overflow, focus rings and accessibility nobody has looked at, and the list
 * asked to be extended with a "PROJECT: extend" note and nothing else. On the
 * first project built from this template, adding three product pages to it
 * failed the sweep twice at once on overflow that had shipped unseen.
 *
 * Read from dist/ (the styleguide build, which emits every route): each page is
 * matched to the src/pages route that drew it. A STATIC route must be in PAGES
 * itself. A DYNAMIC route (`[slug]`, `[...rest]`) is a family: at least one of
 * its pages must be in PAGES, because the family shares a template and one
 * member exercises it — which members, so that every shape is covered, is the
 * list's own comment to make. Host and data files (robots, sitemap) are not
 * pages and are skipped.
 *
 * EXCEPT THE PAGES ADDED AS CONTENT (`[slug].astro`, `posts/[slug].astro`):
 * every one of them must be swept. A content page is its own list of sections, so each is its own shape,
 * and PAGES reads them from src/content/pages/ (`contentPages()`, cdp.mjs) — a
 * page that read misses is a page nobody checks.
 */
const EVERY_MEMBER_SWEPT = new Set(['[slug].astro', 'posts/[slug].astro']);

function sweptPagesCoverTheBuild() {
  const notes = [];
  let checks = 0;
  let failures = 0;

  const routeFiles = [];
  const walkPages = (dir) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walkPages(full);
      else if (/\.(astro|md|mdx)$/.test(entry)) routeFiles.push(full.slice('src/pages/'.length));
    }
  };
  walkPages('src/pages');

  /* A route file → the URL path pattern it draws. `_styleguide.astro` is
     routed as /styleguide by the gate in astro.config.mjs, not by Astro's
     filename rule; every other `_` file is unrouted (TEMPLATE-NOTES C34). */
  const routes = routeFiles
    .map((file) => {
      const name = file.replace(/\.(astro|md|mdx)$/, '').replace(/(^|\/)index$/, '$1');
      if (name === '_styleguide') return { file, path: '/styleguide', dynamic: false };
      if (name.split('/').some((seg) => seg.startsWith('_'))) return null;
      const path = '/' + name;
      const dynamic = /\[/.test(name);
      const re = new RegExp(
        '^' +
          path
            .split('/')
            .map((seg) => (/^\[\.\.\./.test(seg) ? '.+' : /^\[/.test(seg) ? '[^/]+' : seg.replace(/[.*+?^${}()|\\]/g, '\\$&')))
            .join('/') +
          '$',
      );
      return { file, path, dynamic, re };
    })
    .filter(Boolean);

  const emitted = servedFiles(DIST)
    .filter((f) => f.endsWith('.html'))
    .map(pagePath)
    .map((p) => (p.length > 1 ? p.replace(/\/$/, '') : p));

  checks++;
  if (!emitted.length) {
    failures++;
    notes.push(`dist/ emits no pages — run \`npm run build:styleguide\` first.`);
    return { checks, failures, notes };
  }

  const swept = new Set(PAGES);
  const families = new Map();
  for (const page of emitted) {
    checks++;
    const route = routes.find((r) => !r.dynamic && r.path === page) ?? routes.find((r) => r.dynamic && r.re.test(page));
    if (!route) {
      failures++;
      notes.push(`dist/ emits ${page}, and no file in src/pages accounts for it — the route table here is out of date.`);
      continue;
    }
    if (route.dynamic) {
      if (!families.has(route.file)) families.set(route.file, []);
      families.get(route.file).push(page);
      continue;
    }
    if (!swept.has(page)) {
      failures++;
      notes.push(
        `${page} is built (src/pages/${route.file}) and nothing sweeps it — add it to PAGES in scripts/verify/lib/cdp.mjs.`,
      );
    }
  }
  for (const [file, members] of families) {
    if (EVERY_MEMBER_SWEPT.has(file)) {
      for (const page of members) {
        checks++;
        if (!swept.has(page)) {
          failures++;
          notes.push(
            `${page} is a page added as content (src/pages/${file}) and nothing sweeps it — ` +
              `\`${file.startsWith('posts/') ? 'postPages' : 'contentPages'}()\` in scripts/verify/lib/cdp.mjs did not read its \`slug:\` line.`,
          );
        }
      }
      continue;
    }
    if (!members.some((m) => swept.has(m))) {
      failures++;
      notes.push(
        `src/pages/${file} builds ${members.length} page(s) (${members.slice(0, 3).join(', ')}${members.length > 3 ? ' …' : ''}) ` +
          'and PAGES names none of them — add at least one of each shape the family renders.',
      );
    }
  }
  for (const page of PAGES) {
    checks++;
    if (!emitted.includes(page)) {
      failures++;
      notes.push(`PAGES names ${page}, which dist/ does not emit — the rendered checks would measure an error page.`);
    }
  }

  if (!failures) {
    notes.push(
      `${emitted.length} page(s) emitted, ${PAGES.length} swept; ${families.size} dynamic route famil${families.size === 1 ? 'y' : 'ies'}`,
    );
  }
  return { checks, failures, notes };
}

/**
 * §12.2 — THE REVEAL MODULE RUNS BEFORE DOMContentLoaded, ON EVERY PAGE THAT
 * REVEALS ANYTHING.
 *
 * The failsafe in BaseLayout's <head> reveals every group at DOMContentLoaded
 * unless the module has already marked <html> `data-reveal-ready`. That is
 * correct ONLY while the module is a deferred script: a `type="module"` (or
 * `defer`) script without `async`, which the browser always executes before
 * DOMContentLoaded. Make it `async`, import it dynamically, or lazy-load it,
 * and the failsafe fires first and switches every reveal off — content still
 * visible, so nothing looks broken, and the animation is simply gone. That
 * regression is silent, so it is asserted here, on the built HTML: every page
 * with a `data-reveal-group` must carry the module (found by the code it
 * contains, `--reveal-index`) in a script tag the browser runs before
 * DOMContentLoaded — inline or by src.
 */
function revealRunsBeforeDomContentLoaded() {
  const notes = [];
  let checks = 0;
  let failures = 0;
  const SIGNATURE = '--reveal-index';

  for (const build of shippedBuilds()) {
    if (!build.ok) {
      checks++;
      failures++;
      notes.push(`${build.name}: build failed — ${build.log}`);
      continue;
    }
    const code = (src) => {
      const file = join(build.dir, src.replace(/^\//, ''));
      return src.startsWith('/') && existsSync(file) ? readFileSync(file, 'utf8') : '';
    };
    for (const file of servedFiles(build.dir).filter((f) => f.endsWith('.html'))) {
      const html = readFileSync(join(build.dir, file), 'utf8');
      /* The ATTRIBUTE on an element — the head failsafe's own selector string
         contains the name on every page. */
      if (!/<[a-z][^>]*\sdata-reveal-group[\s=>]/i.test(html)) continue;
      checks++;
      const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].map((m) => ({
        tag: m[1],
        body: m[2],
        src: attr(`<script${m[1]}>`, 'src'),
      }));
      const carriers = scripts.filter((s) => s.body.includes(SIGNATURE) || (s.src && code(s.src).includes(SIGNATURE)));
      const deferred = (s) =>
        !/\sasync(\s|=|$)/i.test(s.tag) && (/type="module"/i.test(s.tag) || (s.src && /\sdefer(\s|=|$)/i.test(s.tag)));
      if (carriers.some(deferred)) continue;

      failures++;
      const page = pagePath(file);
      if (carriers.length) {
        notes.push(
          `${build.name} ${page}: the reveal module is loaded \`async\` (or as a classic script) — it can run after ` +
            'DOMContentLoaded, when the head failsafe has already revealed every group and the animation is gone.',
        );
      } else if (scripts.some((s) => /import\(/.test(s.body) || (s.src && /import\(/.test(code(s.src))))) {
        notes.push(
          `${build.name} ${page}: the reveal module is not in a script tag on the page — it looks dynamically ` +
            'imported. It would run after DOMContentLoaded, when the head failsafe has already revealed everything.',
        );
      } else {
        notes.push(`${build.name} ${page}: has a data-reveal-group and no reveal module — Section must render <RevealScript />.`);
      }
    }
  }

  if (!failures) notes.push(`${checks} page(s) with a reveal group, each running the module before DOMContentLoaded`);
  if (!checks) {
    checks = 1;
    failures = 1;
    notes.push('no built page has a data-reveal-group — nothing to assert. Keep a `reveal` Section in the starter.');
  }
  return { checks, failures, notes };
}

/**
 * THE REDIRECTS ARE SOUND, in the build that ships.
 *
 * dist/_redirects is generated from src/content/redirects.yaml
 * (src/pages/[redirects].ts). The schema checks each rule's shape and the
 * generator that every rule written was loaded; these are the rules that need
 * the finished build and the whole list at once:
 *
 *   - every target is a page this build emits (a redirect to a 404 is a 404
 *     with an extra hop);
 *   - no source appears twice (the host takes the first and the second is
 *     silently dead);
 *   - no target is itself a source (A → B → C is a chain, A → B → A a loop:
 *     each hop costs a round trip and a share of ranking, and a loop never
 *     arrives);
 *   - no source is a live page (the host answers the redirect first, so the
 *     page could never be reached).
 *
 * And the file exists at all: with no _redirects in the build, every rule in
 * the content file is silently not deployed.
 */
function redirectsAreSound() {
  const build = ensureBuild('production');
  if (!build.ok) return { checks: 1, failures: 1, notes: [`production build failed — ${build.log}`] };
  const file = join(build.dir, '_redirects');
  if (!existsSync(file)) {
    return {
      checks: 1,
      failures: 1,
      notes: ['NO _redirects IN THE BUILD. src/pages/[redirects].ts emits one always, even with no rules.'],
    };
  }
  const files = new Set(servedFiles(build.dir));
  const resolves = (path) => {
    const p = decodeURIComponent(path.split('#')[0]).replace(/^\//, '').replace(/\/$/, '');
    return [p === '' ? 'index.html' : null, `${p}.html`, `${p}/index.html`, p].some((c) => c && files.has(c));
  };
  const rules = readFileSync(file, 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => {
      const [from, to, status] = l.split(/\s+/);
      return { from, to, status };
    });

  let checks = 1;
  let failures = 0;
  const notes = [];
  const fail = (message) => {
    failures++;
    notes.push(`    ${message}`);
  };
  const froms = new Map();
  for (const r of rules) froms.set(r.from, (froms.get(r.from) ?? 0) + 1);
  for (const r of rules) {
    checks += 4;
    if (!resolves(r.to)) fail(`${r.from} → ${r.to}: the target is not a page in this build.`);
    if (froms.get(r.from) > 1) fail(`${r.from}: listed ${froms.get(r.from)} times; keep one.`);
    if (froms.has(r.to)) fail(`${r.from} → ${r.to} → … : ${r.to} is itself redirected. Point ${r.from} at the final page.`);
    if (resolves(r.from)) fail(`${r.from}: a live page answers this URL, so the redirect would hide it. Remove the redirect or the page.`);
  }
  if (failures) notes.unshift(`${failures} problem(s) in src/content/redirects.yaml:`);
  else
    notes.push(
      rules.length
        ? `${rules.length} redirect(s), every target built, no chains, loops, duplicates or shadowed pages`
        : '_redirects present, no rules yet',
    );
  return { checks, failures, notes };
}

/**
 * THE SITEMAP AND THE PAGES AGREE — the one noindex rule, asserted on the build.
 *
 * Per shipped build, both directions:
 *   - every <loc> is on the canonical origin, names a page this build emits,
 *     and that page carries no robots noindex (a sitemap that lists a page the
 *     page itself forbids indexing is the site contradicting itself);
 *   - every page the build emits that is NOT noindexed, other than 404, is in
 *     the sitemap (a page left out is a page found only by luck — the usual way
 *     is a new route whose pages never reach `indexedPaths`).
 *
 * The rule itself lives once, in `isNoindexedPath` (src/lib/site.ts), and the
 * robots tag, the sitemap and llms.txt all ask it. This checks the answer, not
 * the plumbing, so a consumer that stops asking is caught by what it emits.
 */
function sitemapMatchesThePages() {
  const notes = [];
  let checks = 0;
  let failures = 0;
  const fail = (msg) => {
    failures++;
    notes.push(msg);
  };
  for (const build of shippedBuilds()) {
    checks++;
    if (!build.ok) {
      fail(`${build.name}: build failed — ${build.log}`);
      continue;
    }
    const file = join(build.dir, 'sitemap.xml');
    if (!existsSync(file)) {
      fail(`${build.name}: no sitemap.xml — restore src/pages/sitemap.xml.ts.`);
      continue;
    }
    const failedBefore = failures;
    const noindexed = (page) => {
      const robots = tags(readFileSync(join(build.dir, page), 'utf8'), 'meta').find((t) => attr(t, 'name') === 'robots');
      return Boolean(robots && /noindex/.test(attr(robots, 'content') ?? ''));
    };
    const pages = servedFiles(build.dir).filter((f) => f.endsWith('.html'));
    const listed = new Set();
    for (const [, loc] of readFileSync(file, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)) {
      checks++;
      if (!SITE_ORIGIN || !(loc === SITE_ORIGIN || loc.startsWith(`${SITE_ORIGIN}/`))) {
        fail(`${build.name}: sitemap lists ${loc} — every <loc> is on the canonical origin (${SITE_ORIGIN}).`);
        continue;
      }
      const path = new URL(loc).pathname.replace(/^\//, '').replace(/\/$/, '');
      const page = [path === '' ? 'index.html' : null, `${path}.html`, `${path}/index.html`].find((c) => c && pages.includes(c));
      if (!page) {
        fail(`${build.name}: sitemap lists ${loc}, which this build does not emit.`);
        continue;
      }
      listed.add(page);
      if (noindexed(page)) fail(`${build.name}: sitemap lists ${loc}, whose page says noindex — the sitemap contradicts the page.`);
    }
    for (const page of pages) {
      if (page === '404.html' || listed.has(page)) continue;
      checks++;
      if (!noindexed(page)) {
        fail(
          `${build.name}: ${pagePath(page)} is built and indexable but not in the sitemap. Either its route ` +
            'does not reach `indexedPaths` (src/lib/routes.ts), or it is meant to be noindexed and its robots ' +
            'tag does not say so (BaseLayout asks `isNoindexedPath`, src/lib/site.ts).',
        );
      }
    }
    if (failures === failedBefore) notes.push(`${build.name}: ${listed.size} URL(s) listed, every one built and indexable, none left out`);
  }
  return { checks, failures, notes };
}

/**
 * §13 — EVERY SECTION TYPE IS DRAWN ON THE GALLERY PAGE.
 *
 * `/sections` (src/content/pages/sections.md) draws each section type once, and
 * that is how a type gets rendered at every §9 width, read by axe and tabbed
 * through on every verify: a type no page uses is code nothing checks. The spec
 * said so and nothing held it — a type added to src/schema/sections.ts and never
 * written into the gallery would ship unswept until a client's page first used
 * it, in production.
 *
 * Read from SOURCE, both ends: the types are the section schemas themselves,
 * base (src/schema/sections.ts) and project (src/schema/project-sections.ts),
 * loaded by lib/section-fields.mjs; the page's types are its front matter's
 * `- type:` lines. That the page itself is built and swept is `swept pages
 * cover the build`'s job.
 */
function everySectionTypeIsDrawn() {
  const notes = [];
  let checks = 0;
  let failures = 0;

  const schemas = sectionSchemas();
  checks++;
  if (!schemas.ok || schemas.types.length === 0) {
    failures++;
    notes.push(`could not read the section types: ${schemas.ok ? 'none found' : schemas.error}. Fix the contract, not the schema.`);
    return { checks, failures, notes };
  }
  const types = schemas.types.map((t) => t.type);
  const origin = Object.fromEntries(schemas.types.map((t) => [t.type, t.origin === 'project' ? 'src/schema/project-sections.ts' : 'src/schema/sections.ts']));

  const dir = 'src/content/pages';
  const gallery = readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => ({ file: join(dir, f), text: readFileSync(join(dir, f), 'utf8') }))
    .find(({ text }) => /^slug:\s*sections\s*$/m.test(/^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? ''));
  checks++;
  if (!gallery) {
    failures++;
    notes.push(
      `no page in ${dir} has \`slug: sections\`. The gallery is where every section type is drawn and swept ` +
        '(§13); restore it, with one band per type.',
    );
    return { checks, failures, notes };
  }

  const frontmatter = /^---\n([\s\S]*?)\n---/.exec(gallery.text)?.[1] ?? '';
  const drawn = new Set([...frontmatter.matchAll(/^\s*-\s+type:\s*([\w-]+)\s*$/gm)].map((m) => m[1]));
  for (const type of types) {
    checks++;
    if (drawn.has(type)) continue;
    failures++;
    notes.push(
      `section type "${type}" (${origin[type]}) is not drawn on /sections. Add a band of it to ${gallery.file} — ` +
        'realistic copy at the length the layout is drawn for — so every verify renders and checks it.',
    );
  }
  if (failures === 0) notes.push(`${types.length} section type(s), each drawn on /sections (${gallery.file})`);
  return { checks, failures, notes };
}

/* ------------------------------------------------------------------------
   §13 SECTION MODE. A project section type is built from the kit and nothing
   else. These four contracts are what make "composed from the base kit" a
   check rather than a hope; each was run red before it counted.
   ------------------------------------------------------------------------ */

const SECTIONS_DIR = 'src/components/sections';

/** The project section components, flat: Section mode adds files, never folders. */
function sectionComponentFiles() {
  if (!existsSync(SECTIONS_DIR)) return { files: [], folders: [] };
  const files = [];
  const folders = [];
  for (const entry of readdirSync(SECTIONS_DIR)) {
    const full = join(SECTIONS_DIR, entry);
    if (statSync(full).isDirectory()) folders.push(full);
    else files.push(full);
  }
  return { files, folders };
}

const frontmatterOf = (source) => /^---\n([\s\S]*?)\n---/.exec(source)?.[1] ?? '';

/**
 * §13 — A SECTION COMPONENT IMPORTS ONLY THE KIT.
 *
 * An explicit allowlist, not a denylist: the agent that writes a section type
 * is the one most likely to reach for something new, and a list of what is
 * forbidden is a list of what it has not thought of yet. Allowed:
 *
 *   - value imports from src/components/atoms/ and src/components/blocks/;
 *   - `astro:assets`;
 *   - `import type` from src/lib/ and src/schema/ (the view types);
 *   - ProjectSection.astro alone may import its sibling section components.
 *
 * Never Section itself (SectionStack wraps every type in it; a second one
 * nests bands), never a script, never a package. A dynamic `import()`,
 * `import.meta.glob`, `Astro.glob` or `require` fails outright: none of them
 * can be checked against the list.
 */
function sectionImportsAllowlisted() {
  const notes = [];
  let checks = 0;
  let failures = 0;
  const fail = (msg) => {
    failures++;
    notes.push(msg);
  };

  const { files, folders } = sectionComponentFiles();
  for (const folder of folders) {
    checks++;
    fail(`${folder}: a folder inside ${SECTIONS_DIR}. Section types are flat files, one per type (§13); move it up.`);
  }

  const KIT = ['src/components/atoms/', 'src/components/blocks/'];
  const TYPES = ['src/lib/', 'src/schema/'];
  let imports = 0;

  for (const file of files) {
    checks++;
    if (!file.endsWith('.astro')) {
      fail(`${file}: not a .astro component. ${SECTIONS_DIR} holds section components only (§13).`);
      continue;
    }
    const source = readFileSync(file, 'utf8');
    const isSwitch = file.endsWith('/ProjectSection.astro');

    for (const [pattern, what] of [
      [/\bimport\s*\(/, 'a dynamic `import()`'],
      [/import\.meta\.glob/, '`import.meta.glob`'],
      [/Astro\.glob/, '`Astro.glob`'],
      [/\brequire\s*\(/, '`require()`'],
    ]) {
      if (pattern.test(source)) fail(`${file}: uses ${what}. A section imports statically from the kit, so the list can be checked (§13).`);
    }

    const fm = frontmatterOf(source);
    for (const m of fm.matchAll(/^\s*import\s+(?:(type)\s+)?([\s\S]*?)\s+from\s+['"]([^'"]+)['"]|^\s*import\s+['"]([^'"]+)['"]/gm)) {
      imports++;
      const typeOnly = Boolean(m[1]);
      const spec = m[3] ?? m[4];
      if (m[4]) {
        fail(`${file}: side-effect import '${spec}'. A section component runs no script of its own; a block that needs one owns it (§13).`);
        continue;
      }
      if (spec === 'astro:assets') continue;
      if (!spec.startsWith('.')) {
        fail(`${file}: imports '${spec}'. Packages are not in the kit; a section is composed from atoms and blocks (§13).`);
        continue;
      }
      const target = relative(process.cwd(), resolvePath(dirname(file), spec)).split('\\').join('/');
      if (target === 'src/components/Section.astro') {
        fail(`${file}: imports Section. SectionStack already wraps every section type in one; a second nests the band (§13).`);
        continue;
      }
      if (KIT.some((dir) => target.startsWith(dir))) continue;
      if (typeOnly && TYPES.some((dir) => target.startsWith(dir))) continue;
      if (isSwitch && target.startsWith(`${SECTIONS_DIR}/`) && target.endsWith('.astro') && !target.slice(SECTIONS_DIR.length + 1).includes('/')) continue;
      fail(
        `${file}: imports '${spec}' (${target}). A section component may import atoms and blocks, astro:assets, ` +
          `and types (\`import type\`) from src/lib/ and src/schema/ (§13). If the kit cannot build it, it needs a developer.`,
      );
    }
  }

  if (!failures) notes.push(`${files.length} section component(s), ${imports} import(s), each from the kit`);
  return { checks, failures, notes };
}

/**
 * §13 — A SECTION COMPONENT IS MARKUP AND CLASSES.
 *
 * No `style` attribute, no `<style>`, no `<script>`, no `set:html`, no
 * `is:inline`, no `define:vars`. Each is a way to put a value on the page that
 * is not a token: the design system's guarantees (contrast, spacing, type,
 * motion, the CSP) are made by the kit and hold only for what the kit draws.
 */
function sectionMarkupIsKitOnly() {
  const notes = [];
  let checks = 0;
  let failures = 0;
  const FORBIDDEN = [
    [/\sstyle\s*=/, 'a `style` attribute'],
    [/<style\b/i, 'a `<style>` block'],
    [/<script\b/i, 'a `<script>`'],
    [/\bset:html\b/, '`set:html`'],
    [/\bis:inline\b/, '`is:inline`'],
    [/\bdefine:vars\b/, '`define:vars`'],
  ];
  const { files } = sectionComponentFiles();
  for (const file of files.filter((f) => f.endsWith('.astro'))) {
    const body = readFileSync(file, 'utf8').replace(/^---\n[\s\S]*?\n---/, '');
    for (const [pattern, what] of FORBIDDEN) {
      checks++;
      if (pattern.test(body)) {
        failures++;
        notes.push(`${file}: has ${what}. A section component is markup and kit classes only (§13); a value the tokens do not have needs a developer.`);
      }
    }
  }
  if (!failures) notes.push(`${files.length} section component(s): markup and classes only`);
  return { checks, failures, notes };
}

/**
 * §4.2 — NO INLINE STYLE IN A COMPONENT, BUT ONE.
 *
 * A `style` attribute is a value outside the tokens that no utility check
 * sees. The one exception is declared, with its reason; a declaration whose
 * file no longer needs it fails too, so the list cannot rot into permission.
 * Pages under src/pages/ (the styleguide's swatches draw raw token values) are
 * out of scope: they are not components and Section mode cannot write them.
 */
const INLINE_STYLE_DECLARED = {
  'src/components/atoms/ClientLogo.astro':
    "each logo's aspect ratio comes from its own SVG viewBox, read at build time; a closed set of classes cannot hold every client's mark.",
};

function noInlineStyleInComponents() {
  const notes = [];
  let checks = 0;
  let failures = 0;
  const seen = new Set();
  for (const file of componentFiles()) {
    checks++;
    const body = readFileSync(file, 'utf8').replace(/^---\n[\s\S]*?\n---/, '');
    if (!/\sstyle\s*=/.test(body)) continue;
    const key = file.split('\\').join('/');
    if (INLINE_STYLE_DECLARED[key]) {
      seen.add(key);
      notes.push(`${key}: inline style, declared — ${INLINE_STYLE_DECLARED[key]}`);
      continue;
    }
    failures++;
    notes.push(`${key}: a \`style\` attribute. Use a token utility, or map a closed set of values to literal classes (Clip's aspect does). §4.2.`);
  }
  for (const key of Object.keys(INLINE_STYLE_DECLARED)) {
    if (seen.has(key)) continue;
    checks++;
    failures++;
    notes.push(`${key}: declared as the inline-style exception but has no \`style\` attribute. Remove the declaration in contracts.mjs.`);
  }
  notes.push(`${componentFiles().length} component(s) scanned; src/pages/ is out of scope`);
  return { checks, failures, notes };
}

/**
 * §13 — EVERY SECTION FIELD OF FREE TEXT HAS A MAXIMUM.
 *
 * A layout is drawn for the copy it has. Short fixed-layout fields (eyebrows,
 * headings, titles, labels, captions, attributions) carry a cap from CAPS in
 * src/schema/fields.ts; long text carries the generous LONG ceiling. A string
 * with no maximum is a field nobody measured. An untyped field (`z.any()`,
 * `z.unknown()`, a custom type other than the collection's image) is a field
 * nothing checks at all, and fails too.
 *
 * Walks the schemas themselves (lib/section-fields.mjs), base and project, so
 * a project type is held to the same rule the moment it is added.
 */
let schemaReport;
/** The section schemas, base and project, as lib/section-fields.mjs reads them. Run once. */
function sectionSchemas() {
  if (schemaReport) return schemaReport;
  const run = spawnSync(process.execPath, ['scripts/verify/lib/section-fields.mjs'], { encoding: 'utf8' });
  if (run.status !== 0) {
    const err = run.stderr.split('\n').filter((l) => !/ExperimentalWarning|--trace-warnings/.test(l)).join('\n').trim();
    schemaReport = { ok: false, error: err.slice(-600) };
  } else {
    schemaReport = { ok: true, ...JSON.parse(run.stdout) };
  }
  return schemaReport;
}

function sectionFieldsCapped() {
  const notes = [];
  const schemas = sectionSchemas();
  if (!schemas.ok) return { checks: 1, failures: 1, notes: [`could not load the section schemas: ${schemas.error}`] };
  const { types, fields, untyped } = schemas;
  let failures = 0;
  for (const f of fields) {
    if (f.max != null) continue;
    failures++;
    notes.push(
      `${f.path}: a string with no maximum. Use short(CAPS.<role>) for a field set in a fixed layout, ` +
        'or long() for running text (src/schema/fields.ts).',
    );
  }
  for (const u of untyped) {
    failures++;
    notes.push(`${u.path}: typed as \`${u.type}\`. Give it a real type, so the build can check what is written in it.`);
  }
  const project = types.filter((t) => t.origin === 'project').length;
  if (!failures) notes.push(`${types.length} section type(s) (${project} project), ${fields.length} string field(s), every one capped`);
  return { checks: fields.length + untyped.length, failures, notes };
}

/**
 * §9 — NOTHING SETS THE `text-wrap` SHORTHAND.
 *
 * Paid for. `text-wrap` is shorthand for `text-wrap-mode` AND
 * `text-wrap-style`, so `text-wrap: pretty` on `.text-sm` also set the mode
 * back to `wrap`. The desktop nav's `whitespace-nowrap` row inherited
 * `nowrap`, every link in it reset it, and a menu too full for 992 px grew a
 * second and third line instead of overflowing: no scroll, no offender,
 * nothing for the sweep to see. Type styles set `text-wrap-style` only.
 *
 * Read from the BUILT CSS, because Tailwind's `text-balance` and
 * `text-pretty` utilities emit the same shorthand and never appear in a
 * stylesheet anyone wrote. `text-wrap-mode` and `text-wrap-style` are fine.
 */
function noTextWrapShorthand() {
  const notes = [];
  let checks = 0;
  let failures = 0;
  const SHORTHAND = /(?<![\w-])text-wrap\s*:\s*[^;}]+/g;

  for (const file of servedFiles(DIST)) {
    const ext = file.split('.').pop().toLowerCase();
    if (ext !== 'css' && ext !== 'html') continue;
    let css = readFileSync(join(DIST, file), 'utf8');
    if (ext === 'html') css = [...css.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
    if (!css) continue;
    checks++;
    const hits = [...css.matchAll(SHORTHAND)].map((m) => m[0].trim());
    if (hits.length) {
      failures++;
      notes.push(
        `${file}: sets the \`text-wrap\` shorthand (${[...new Set(hits)].join(', ')}). It resets the wrap mode, so a ` +
          'nowrap row wraps anyway. Use `text-wrap-style` in a type style, and drop Tailwind `text-balance` / `text-pretty`.',
      );
    }
  }
  if (!failures) notes.push(`${checks} stylesheet(s) scanned; wrap mode is only ever set by \`white-space\` / \`text-wrap-mode\``);
  return { checks, failures, notes };
}

const CONTRACTS = [
  ['form ships disabled (§8)', formShipsDisabled],
  ['reveal runs before DOMContentLoaded (§12.2)', revealRunsBeforeDomContentLoaded],
  ['swept pages cover the build', sweptPagesCoverTheBuild],
  ['every section type drawn (§13)', everySectionTypeIsDrawn],
  ['section imports are the kit (§13)', sectionImportsAllowlisted],
  ['section markup is classes only (§13)', sectionMarkupIsKitOnly],
  ['section fields are capped (§13)', sectionFieldsCapped],
  ['no inline style in components (§4.2)', noInlineStyleInComponents],
  ['404 page ships', notFoundPageShips],
  ['llms.txt resolves', llmsTxtResolves],
  ['sitemap matches the pages', sitemapMatchesThePages],
  ['blocks own their scripts', blocksOwnTheirScripts],
  ['`as` reserved for Section (§4.2)', asPropReservedForSection],
  ['`slot` reserved by Astro', slotPropReserved],
  ['production omits styleguide (§2.4)', productionOmitsStyleguide],
  ['internal links resolve', internalLinksResolve],
  ['redirects are sound', redirectsAreSound],
  ['CSP matches the site', cspMatchesTheSite],
  ['no comments shipped', noCommentsShipped],
  ['no `text-wrap` shorthand (§9)', noTextWrapShorthand],
];

export function contracts() {
  let checks = 0;
  let failures = 0;
  const notes = [];

  for (const [label, fn] of CONTRACTS) {
    const r = fn();
    checks += r.checks;
    failures += r.failures;
    notes.push(`${label}: ${r.checks} assertion(s), ${r.failures} failure(s)`);
    for (const n of r.notes) notes.push(`    ${n}`);
  }

  return result('build contracts', {
    checks,
    failures,
    unit: 'contract assertions',
    notes,
  });
}

if (isMain(import.meta.url)) {
  const r = contracts();
  console.log(line(r));
  for (const n of r.notes) console.log(`         ${n}`);
  process.exit(passed(r) ? 0 : 1);
}
