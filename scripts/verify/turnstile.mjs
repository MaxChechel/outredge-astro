// Turnstile fits its column — measured in PIXELS, on the configured build.
//
// Turnstile's challenge frame has a hard 300px floor, and it sits inside a
// CLOSED shadow root: the DOM reports the widget's host at the column's width
// while the frame paints past it. So the sweep's overflow assertions, which read
// element boxes, cannot see this — and on this template's contact page at 320px
// the frame overran its 280px column by 20px, through the site margin to the
// screen edge, with every DOM check green (global.css §9, "Turnstile fit").
//
// What the browser cannot report, the screen still shows. Per §9 width, this
// loads /contact from the build with a site key configured (Cloudflare's public
// always-passes TEST key — see lib/builds.mjs), waits until the widget has
// rendered, scrolls it into view, screenshots the two gutters beside the
// widget's column across the widget's band, and requires every pixel there to be
// the ground's colour. A frame that overruns paints its border and fill into the
// gutter.
//
// AND A CONTROL, because a blank screenshot passes every gutter: the first draft
// of this check went green with the fault in place, because a clip below the
// fold comes back without the cross-origin frame painted at all. So the column
// itself must show the widget — enough non-ground pixels to be one — or the
// measurement is blind and fails as such.
//
// THE LIVE WIDGET IS THE SUBJECT, so this check needs the network: the script
// comes from challenges.cloudflare.com. A widget that never renders is a
// FAILURE, not a skip — a check that passes when its subject is absent is the
// zero-assertion pass §9 forbids.

import { connect, WIDTHS, BASE } from './lib/cdp.mjs';
import { assertServingDist } from './lib/served.mjs';
import { ensureBuild } from './lib/builds.mjs';
import { result, line, passed } from './lib/report.mjs';
import { isMain } from './lib/main.mjs';

const PAGE = '/contact';
/** Per-channel difference a pixel may have from the ground (antialiasing, colour management). */
const TOLERANCE = 8;
/** Share of the column's band that must be off the ground for the widget to count as painted. */
const MIN_PAINTED = 0.05;
/** How long the widget gets to render. It is a third party over the network. */
const RENDER_MS = 20_000;

/** Geometry of the widget's band and its column, and the ground colour, as sRGB. */
function geometry() {
  const fit = document.querySelector('.turnstile-fit');
  const token = document.querySelector('input[name="cf-turnstile-response"]');
  if (!fit) return JSON.stringify({ fit: false });
  const r = fit.getBoundingClientRect();
  let el = fit;
  let ground = 'rgb(255, 255, 255)';
  while (el) {
    const bg = getComputedStyle(el).backgroundColor;
    if (bg && bg !== 'transparent' && !/rgba?\(.*,\s*0\)$/.test(bg)) {
      ground = bg;
      break;
    }
    el = el.parentElement;
  }
  /* Through a 1px canvas, so an oklab()/color() ground reads as the pixel it paints. */
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const x = c.getContext('2d');
  x.fillStyle = ground;
  x.fillRect(0, 0, 1, 1);
  const [gr, gg, gb] = x.getImageData(0, 0, 1, 1).data;
  return JSON.stringify({
    fit: true,
    rendered: Boolean(token && token.value),
    left: r.left,
    right: r.right,
    top: r.top + scrollY,
    height: r.height,
    vw: document.documentElement.clientWidth,
    ground: [gr, gg, gb],
  });
}

/** Count the pixels in a PNG (data URL) that are not the ground colour. */
function offGround(src, ground, tolerance) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      let first = null;
      for (let i = 0; i < d.length; i += 4) {
        if (
          Math.abs(d[i] - ground[0]) > tolerance ||
          Math.abs(d[i + 1] - ground[1]) > tolerance ||
          Math.abs(d[i + 2] - ground[2]) > tolerance
        ) {
          n++;
          if (!first) first = { x: (i / 4) % c.width, y: Math.floor(i / 4 / c.width), rgb: [d[i], d[i + 1], d[i + 2]] };
        }
      }
      resolve(JSON.stringify({ n, first, w: c.width, h: c.height }));
    };
    img.onerror = () => resolve(JSON.stringify({ error: 'screenshot did not decode' }));
    img.src = src;
  });
}

export async function turnstile() {
  const configured = ensureBuild('configured');
  const notes = [];
  let checks = 0;
  let failures = 0;
  const fail = (msg) => {
    failures++;
    notes.push(msg);
  };
  if (!configured.ok) {
    return result('Turnstile fit', { checks: 1, failures: 1, unit: 'width checks', notes: [`configured build failed — ${configured.log}`] });
  }
  await assertServingDist(BASE, configured.dir);

  const page = await connect('turnstile');
  try {
    for (const width of WIDTHS) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 });
      await page.send('Page.navigate', { url: BASE + PAGE });

      let g = { fit: false };
      const started = Date.now();
      while (Date.now() - started < RENDER_MS) {
        await page.sleep(250);
        g = JSON.parse(await page.eval(`(${geometry.toString()})()`));
        if (g.fit && g.rendered) break;
      }
      checks++;
      if (!g.fit) {
        fail(`${PAGE} at ${width}: no .turnstile-fit in the configured build — the widget has lost its wrapper.`);
        continue;
      }
      if (!g.rendered) {
        fail(
          `${PAGE} at ${width}: Turnstile never rendered in ${RENDER_MS / 1000}s (no token). This check needs the ` +
            'network (challenges.cloudflare.com); without the widget there is nothing to measure, and that is a failure.',
        );
        continue;
      }
      /* In view, INSTANTLY (the site scrolls smoothly; a probe must not), and
         painted, not just issued: the frame draws after the token exists. A
         cross-origin frame outside the viewport is not in the screenshot. */
      await page.eval(
        "(() => { document.querySelector('.turnstile-fit').scrollIntoView({ block: 'center', behavior: 'instant' }); return 1; })()",
      );
      await page.sleep(800);
      g = JSON.parse(await page.eval(`(${geometry.toString()})()`));

      /* The control: the widget is in the pixels at all. */
      const band = await page.send('Page.captureScreenshot', {
        format: 'png',
        clip: { x: Math.floor(g.left), y: Math.floor(g.top), width: Math.floor(g.right - g.left), height: Math.ceil(g.height), scale: 1 },
      });
      const seen = band.result?.data
        ? JSON.parse(
            await page.eval(
              `(${offGround.toString()})(${JSON.stringify('data:image/png;base64,' + band.result.data)}, ${JSON.stringify(g.ground)}, ${TOLERANCE})`,
              true,
            ),
          )
        : { error: 'screenshot failed' };
      checks++;
      if (seen.error || seen.n < MIN_PAINTED * seen.w * seen.h) {
        fail(
          `${PAGE} at ${width}: the widget is not in the screenshot (${seen.error ?? `${seen.n} of ${seen.w * seen.h} column pixels off the ground`}) — ` +
            'a gutter measured beside nothing passes for nothing.',
        );
        continue;
      }

      const strips = [
        ['right', Math.ceil(g.right) + 1, g.vw - (Math.ceil(g.right) + 1)],
        ['left', 0, Math.floor(g.left) - 1],
      ].filter(([, , w]) => w >= 1);
      for (const [side, x, w] of strips) {
        const shot = await page.send('Page.captureScreenshot', {
          format: 'png',
          clip: { x, y: Math.floor(g.top), width: w, height: Math.ceil(g.height), scale: 1 },
        });
        if (!shot.result?.data) {
          fail(`${PAGE} at ${width}: screenshot of the ${side} gutter failed — ${JSON.stringify(shot.error ?? shot).slice(0, 160)}`);
          continue;
        }
        const r = JSON.parse(
          await page.eval(
            `(${offGround.toString()})(${JSON.stringify('data:image/png;base64,' + shot.result.data)}, ${JSON.stringify(g.ground)}, ${TOLERANCE})`,
            true,
          ),
        );
        checks++;
        if (r.error) fail(`${PAGE} at ${width}: ${r.error}`);
        else if (r.n) {
          fail(
            `TURNSTILE OVERRUNS ITS COLUMN — ${PAGE} at ${width}: ${r.n} pixel(s) in the ${side} gutter are not the ground ` +
              `(rgb ${g.ground.join(' ')}); first at gutter x=${r.first.x}, y=${r.first.y}, rgb ${r.first.rgb.join(' ')}. ` +
              `Column ${Math.round(g.left)}–${Math.round(g.right)} of ${g.vw}px. The frame has a 300px floor; see global.css §9, "Turnstile fit".`,
          );
        }
      }
    }
  } finally {
    page.close();
  }

  if (!failures) notes.push(`${PAGE} on the configured build: the widget rendered and stayed inside its column at ${WIDTHS.length} widths`);
  return result('Turnstile fit', { checks, failures, unit: 'gutter checks', notes });
}

if (isMain(import.meta.url)) {
  const { startPreview } = await import('./lib/preview.mjs');
  const { PORT } = await import('./lib/cdp.mjs');
  const preview = await startPreview({ port: PORT, dist: ensureBuild('configured').dir });
  try {
    const r = await turnstile();
    console.log(line(r));
    for (const n of r.notes) console.log(`         ${n}`);
    process.exitCode = passed(r) ? 0 : 1;
  } finally {
    preview.stop();
  }
}
