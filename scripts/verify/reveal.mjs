// The scroll-reveal contract, pressed (§9, §12.2, §12.3).
//
// Scroll reveal hides content and promises to put it back. Both halves of that
// promise are invisible in source and silent when broken. On the first project
// built from this template, removing the `html.js` guard hid every revealed
// element on eight pages with scripting off, and NINE OF TEN CHECKS STAYED
// GREEN: axe has no opinion on an element at opacity 0, the sweep sees no
// overflow, every link still resolves (TEMPLATE-NOTES D13). So this check asks
// the browser what it actually painted, in four states:
//
//   1. SCRIPTING OFF — nothing may be hidden. The hidden state is gated on
//      `html.js`, which only the inline head script sets.
//   2. REDUCED MOTION — visible and still, never hidden waiting for an
//      observer (§12.3).
//   3. THE MODULE FAILS — `IntersectionObserver` is removed before the page
//      loads, so src/scripts/reveal.ts throws before it marks itself ready.
//      The failsafe in BaseLayout's <head> must reveal every group. This is the
//      state the first project got wrong: its failsafe lived inside the module.
//   4. THE HAPPY PATH — read the page top to bottom, each group scrolled to in
//      turn; every group must arrive. And at least one group, somewhere in the
//      run, must have been HIDDEN before it was scrolled to — otherwise states
//      1–3 would pass just as well with the whole feature deleted.
//
// Probes are plain functions serialised with toString(), not template-literal
// strings: a probe string is where `\s` silently becomes `s` and a backtick in
// a comment closes the literal (TEMPLATE-NOTES C12).

import { connect, PAGES, BASE } from './lib/cdp.mjs';
import { assertServingDist } from './lib/served.mjs';
import { result, line, passed } from './lib/report.mjs';
import { isMain } from './lib/main.mjs';

/** Every group child's painted state on the current page. Runs in the page. */
function probe() {
  var groups = document.querySelectorAll('[data-reveal-group]');
  var out = { groups: groups.length, children: 0, hidden: [], arrived: 0 };
  for (var g = 0; g < groups.length; g++) {
    if (groups[g].getAttribute('data-reveal') === 'in') out.arrived++;
    var kids = groups[g].children;
    for (var k = 0; k < kids.length; k++) {
      out.children++;
      var cs = getComputedStyle(kids[k]);
      if (Number(cs.opacity) < 0.99 || (cs.translate !== 'none' && cs.translate !== '0px')) {
        out.hidden.push(
          'group ' + g + ' child ' + k + ' <' + kids[k].tagName.toLowerCase() + '> opacity=' + cs.opacity +
            ' translate=' + cs.translate,
        );
      }
    }
  }
  return JSON.stringify(out);
}

/** Scroll group i to the centre — INSTANTLY (TEMPLATE-NOTES C25: the site sets
 *  `scroll-behavior: smooth`, and a smooth scroll measures wherever the
 *  animation had got to). */
const scrollTo = (i) =>
  `(function () { var g = document.querySelectorAll('[data-reveal-group]')[${i}];
     if (g) g.scrollIntoView({ block: 'center', behavior: 'instant' }); return 1; })()`;

const PROBE = `(${probe.toString()})()`;

/** Long enough for the snappy spring (280ms) plus a stagger of several children. */
const SETTLE = 900;

export async function reveal() {
  await assertServingDist(BASE);
  const page = await connect('reveal');
  const notes = [];
  let checks = 0;
  let failures = 0;
  let groupsSeen = 0;
  let hiddenBeforeScroll = 0;
  const fail = (msg) => {
    failures++;
    notes.push(msg);
  };

  try {
    await page.send('Page.enable');
    /* A phone-height viewport, so a page's later groups start below the fold:
       state 4 needs something that is genuinely waiting to be revealed. */
    await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 640, deviceScaleFactor: 1, mobile: true });

    const load = async (path, ms = SETTLE) => {
      await page.send('Page.navigate', { url: BASE + path });
      await page.sleep(ms);
      return JSON.parse(await page.eval(PROBE));
    };

    for (const path of PAGES) {
      /* 4a — at rest, scripting on. Also tells us whether this page has groups. */
      const rest = await load(path);
      if (!rest.groups) continue;
      groupsSeen += rest.groups;
      if (rest.hidden.length) hiddenBeforeScroll++;

      /* 1 — scripting off. */
      await page.send('Emulation.setScriptExecutionDisabled', { value: true });
      const off = await load(path, 500);
      await page.send('Emulation.setScriptExecutionDisabled', { value: false });
      checks++;
      if (off.hidden.length) {
        fail(
          `CONTENT HIDDEN WITHOUT JAVASCRIPT — ${path}: ${off.hidden.length} of ${off.children} revealed element(s) ` +
            `painted invisible with scripting off. First: ${off.hidden[0]}. The hidden state must apply only under ` +
            '`html.js` (§12.2).',
        );
      }

      /* 2 — reduced motion. */
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      const calm = await load(path);
      await page.send('Emulation.setEmulatedMedia', { features: [] });
      checks++;
      if (calm.hidden.length) {
        fail(
          `CONTENT HIDDEN UNDER REDUCED MOTION — ${path}: ${calm.hidden.length} element(s). First: ${calm.hidden[0]}. ` +
            '§12.3 requires visible and unanimated, not hidden and waiting.',
        );
      }

      /* 3 — the module fails. */
      const { identifier } = (
        await page.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.IntersectionObserver = undefined;' })
      ).result;
      const broken = await load(path);
      await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
      checks++;
      if (broken.hidden.length) {
        fail(
          `CONTENT LOST WHEN THE REVEAL MODULE FAILS — ${path}: with the module throwing, ${broken.hidden.length} ` +
            `element(s) stayed hidden. First: ${broken.hidden[0]}. The failsafe in BaseLayout's <head> must reveal ` +
            'every group at DOMContentLoaded when <html> lacks data-reveal-ready.',
        );
      }

      /* 4b — the happy path: read the page in order. */
      await load(path, 300);
      for (let i = 0; i < rest.groups; i++) {
        await page.eval(scrollTo(i));
        await page.sleep(260);
      }
      await page.sleep(SETTLE);
      const live = JSON.parse(await page.eval(PROBE));
      checks++;
      if (live.hidden.length || live.arrived !== live.groups) {
        fail(
          `REVEAL NEVER ARRIVED — ${path}: ${live.arrived} of ${live.groups} group(s) revealed, ` +
            `${live.hidden.length} element(s) still hidden after each group was scrolled to centre. ` +
            `First: ${live.hidden[0] ?? '(group not marked in)'}.`,
        );
      }
    }

    /* The check has a subject, and the feature is really there. */
    checks++;
    if (!groupsSeen) {
      fail('NO REVEAL GROUP on any swept page — this check has nothing to press. Keep a `reveal` Section in PAGES.');
    } else if (!hiddenBeforeScroll) {
      fail(
        `NOTHING WAS EVER HIDDEN — ${groupsSeen} group(s), none hidden before being scrolled to at 390×640. ` +
          'Either the reveal no longer hides anything (the feature is gone) or every group sits above the fold.',
      );
    }

    if (!failures) {
      notes.push(
        `${groupsSeen} reveal group(s): visible with scripting off, visible under reduced motion, revealed by the ` +
          `head failsafe when the module throws, and arriving on scroll (hidden before scroll on ${hiddenBeforeScroll} page(s))`,
      );
    }
  } finally {
    page.close();
  }

  return result('reveal contract', { checks, failures, unit: 'reveal-state checks', notes });
}

if (isMain(import.meta.url)) {
  const r = await reveal();
  console.log(line(r));
  for (const n of r.notes) console.log(`         ${n}`);
  process.exit(passed(r) ? 0 : 1);
}
