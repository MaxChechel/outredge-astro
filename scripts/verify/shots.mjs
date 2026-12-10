// SHOTS: what the pages a change touches look like, for the person who
// reviews the pull request (AGENTS.md, Editing mode, step 4).
//
// Not a check. It passes nothing and fails nothing about the site, so it is not
// in `npm run verify`. It builds the production site, serves it, and saves a
// full-page screenshot of each path at a phone width and a desktop width:
//
//   npm run shots -- /contact /posts/how-an-edit-reaches-the-site
//
// into .verify/shots/ (git-ignored: pictures of a build are not source). Each
// file is named for its path and width: contact-390.png, contact-1280.png.
//
// Reduced motion is on, so every scroll-reveal group is drawn in place rather
// than caught half way in.
//
// A path the build does not have is an error, not a blank screenshot: a
// reviewer shown a 404 picture of "the new page" has been shown nothing.
//
// Exit 0: every path saved. 1: a path is missing or the build failed.
// 2: no paths, or a path that does not start with "/".

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ensureBuild } from './lib/builds.mjs';
import { startPreview } from './lib/preview.mjs';
import { connect } from './lib/cdp.mjs';

const OUT = '.verify/shots';
const WIDTHS = [
  { width: 390, mobile: true },
  { width: 1280, mobile: false },
];
/* Its own port, so it never meets a verify run's preview on 4321. */
const PORT = Number(process.env.SHOTS_PORT ?? 4397);

const paths = process.argv.slice(2);
if (paths.length === 0 || paths.some((p) => !p.startsWith('/'))) {
  console.error('shots: pass the paths of the pages the change touches, e.g. `npm run shots -- / /contact`.');
  process.exit(2);
}

const name = (path) => (path === '/' ? 'home' : path.slice(1).replace(/\/$/, '').replaceAll('/', '--'));

const build = ensureBuild('production');
if (!build.ok) {
  console.error(`shots: the build failed, so there is nothing to photograph.\n${build.log}`);
  process.exit(1);
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const preview = await startPreview({ port: PORT, dist: build.dir });
const page = await connect('shots');
const saved = [];
const missing = [];
try {
  for (const path of paths) {
    const res = await fetch(preview.base + path, { redirect: 'manual' });
    if (path !== '/404' && res.status !== 200) {
      missing.push(`${path} (the build answers ${res.status})`);
      continue;
    }
    for (const { width, mobile } of WIDTHS) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile });
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await page.send('Page.navigate', { url: preview.base + path });
      await page.eval(
        "new Promise((done) => { const ready = () => document.fonts.ready.then(() => done(true)); document.readyState === 'complete' ? ready() : addEventListener('load', ready, { once: true }); })",
        true,
      );
      /* Pictures below the fold are `loading="lazy"` and never enter a 900px
         viewport, so a full-page capture drew them as empty frames: a
         reviewer shown a blank card is shown a bug the site does not have.
         Load and decode every one before the picture is taken. */
      await page.eval(
        "Promise.all([...document.images].map((img) => { img.loading = 'eager'; return img.decode().catch(() => null); })).then(() => true)",
        true,
      );
      const height = await page.eval('Math.ceil(document.documentElement.scrollHeight)');
      const shot = await page.send('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: true,
        clip: { x: 0, y: 0, width, height, scale: 1 },
      });
      if (!shot.result?.data) throw new Error(`shots: Chrome returned no picture for ${path} at ${width}px.`);
      const file = join(OUT, `${name(path)}-${width}.png`);
      writeFileSync(file, Buffer.from(shot.result.data, 'base64'));
      saved.push(file);
    }
  }
} finally {
  page.close();
  preview.stop();
}

for (const file of saved) console.log(`shots: ${file}`);
if (missing.length) {
  console.error(`\nshots: not in this build, so not photographed:\n  ${missing.join('\n  ')}`);
  process.exit(1);
}
console.log(`\nshots: ${saved.length} picture(s) of ${paths.length} page(s) in ${OUT}/`);
