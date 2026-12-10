// @ts-check
import { defineConfig, svgoOptimizer } from 'astro/config';
// The canonical origin is declared once, in src/consts.ts, and read here — so a
// build cannot disagree with the sitemap about where the site lives.
import { SITE } from './src/consts.ts';
import mdx from '@astrojs/mdx';
import tailwindcss from '@tailwindcss/vite';

/**
 * The styleguide route, gated out of production builds.
 *
 * src/pages/_styleguide.astro is underscore-prefixed, so Astro never routes it
 * on its own. This integration injects it for `astro dev` and for a build run
 * with INCLUDE_STYLEGUIDE=1 (`npm run build:styleguide`, which is what the
 * verification harness is pointed at).
 *
 * A gate, not a `noindex`: a production build emits NOTHING for this route — no
 * orphan HTML, nothing in the sitemap, nothing to leak the internals of a client
 * project. `noindex` is a request; not existing is a fact.
 */
/** @returns {import('astro').AstroIntegration} */
function styleguideRoute() {
  const enabled = process.env.INCLUDE_STYLEGUIDE === '1';
  return {
    name: 'outredge:styleguide-route',
    hooks: {
      'astro:config:setup': ({ command, injectRoute, updateConfig, logger }) => {
        /* Whether /styleguide exists in THIS build, as a compile-time constant.
           src/data/navigation.ts reads it so that no link points at the route
           when the route is gated out: the starter's nav and footer link the
           styleguide, and without this every production page shipped ten links
           to a page the build does not emit. */
        updateConfig({
          vite: { define: { 'import.meta.env.STYLEGUIDE': JSON.stringify(command === 'dev' || enabled) } },
        });
        if (command !== 'dev' && !enabled) {
          logger.info('styleguide: route omitted (set INCLUDE_STYLEGUIDE=1 to include it)');
          return;
        }
        injectRoute({
          pattern: '/styleguide',
          entrypoint: new URL('./src/pages/_styleguide.astro', import.meta.url).pathname,
        });
        logger.info('styleguide: route injected at /styleguide');
      },
    },
  };
}

/**
 * No comments in anything a visitor can download. Source is commented freely;
 * the built site carries none of it.
 *
 * The minifier already drops ordinary CSS comments. What survives is `/*! … *\/`,
 * which lightningcss (Vite's CSS minifier) always preserves as a "legal"
 * comment and offers no switch for — and Tailwind's compiler prepends one
 * unconditionally: `tailwindcss vX | MIT License | …`. This removes it from the
 * emitted stylesheets. Markup comments are handled at the source: `.astro`
 * templates comment with `{/* *\/}`, which the compiler strips, never `<!-- -->`,
 * which it ships.
 *
 * @returns {import('vite').Plugin}
 */
function stripShippedCssComments() {
  return {
    name: 'outredge:strip-shipped-css-comments',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type === 'asset' && file.fileName.endsWith('.css')) {
          file.source = String(file.source).replace(/\/\*![\s\S]*?\*\//g, '');
        }
      }
    },
  };
}

// https://astro.build/config
export default defineConfig({
  // Declared in src/consts.ts. Required: canonical URLs, og:url and the sitemap
  // are all built from it (src/lib/urls.ts), and the build throws without it.
  site: SITE.origin,

  output: 'static',
  trailingSlash: 'never',

  // Extensionless URLs on Cloudflare Pages come from `file` format: it emits
  // /work.html, which Pages serves at /work. `directory` format would emit
  // /work/index.html and serve /work/ with a trailing slash instead.
  // src/lib/urls.ts normalizes the ".html" back out of canonical URLs.
  //
  // A HOST DECISION, not a build one: it works because Pages maps /work to
  // work.html. Moving host means checking that host does the same — on Vercel,
  // every page but the home 404s until `cleanUrls: true` is set.
  build: { format: 'file' },

  // MDX carries the content vocabulary in §4.5 — <Figure>, <Clip>, <Lede>. The
  // approved list is closed per project: a new component appearing in a body
  // requires a ruling, and src/components/mdx/index.ts is where it becomes real.
  integrations: [mdx(), styleguideRoute()],

  vite: {
    plugins: [tailwindcss(), stripShippedCssComments()],

    // The CSS minifier lowers output to `build.cssTarget`, and at Vite's stock
    // baseline (chrome87/safari14) it DELETES `linear()` easings outright —
    // which silently removes every spring token in src/styles/springs.css and
    // leaves `ease-spring-*` resolving to nothing. Baseline 2024 keeps them.
    // Verified by grepping dist for `--ease-spring-soft:linear(`; the check is
    // part of `npm run verify`.
    build: { cssTarget: ['chrome111', 'safari17.2', 'firefox112', 'edge111'] },
  },

  experimental: {
    // Inline SVGs (logos, icons) get their fills rewritten to currentColor so
    // they follow the theme, which means the full-precision path data from
    // Figma ships in the HTML. Astro's built-in SVGO pass fixes the size cost
    // without adding a dependency — svgo already ships inside Astro.
    // Flagged experimental as of Astro 7; re-check on each major upgrade.
    svgOptimizer: svgoOptimizer(),
  },

  // FONTS — placeholder. A project self-hosts and subsets its faces
  // (scripts/subset-fonts.py), declares only the weights it actually applies,
  // and lets Astro emit the @font-face plus the metric-matched fallbacks that
  // are the CLS insurance. Until then the stack falls through to system-ui:
  // see --font-sans in src/styles/global.css.
  //
  // fonts: [
  //   {
  //     provider: fontProviders.local(),
  //     name: 'Brand Sans',
  //     cssVariable: '--font-body',
  //     display: 'swap',
  //     fallbacks: ['Arial', 'sans-serif'],
  //     options: {
  //       variants: [
  //         { weight: 400, style: 'normal', src: ['./src/assets/fonts/BrandSans-Regular.subset.woff2'] },
  //         { weight: 500, style: 'normal', src: ['./src/assets/fonts/BrandSans-Medium.subset.woff2'] },
  //       ],
  //     },
  //   },
  // ],
});
