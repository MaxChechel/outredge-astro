/**
 * Navigation — the SHAPES of a menu, and the styleguide gate.
 *
 * The menus themselves are content: `nav` and `footer` in
 * src/content/site/site.md, read through src/lib/site.ts. One source per list
 * (§5) — Nav and Footer both read the adapter, so a link cannot go stale in one
 * place and not the other. This file holds the types those menus take and the
 * one rule applied to every link a page shows: a link to a route the build does
 * not emit is dropped.
 */
export interface NavLink {
  href: string;
  label: string;
  /** Shown under the label in a mega-menu panel, where there is room for it. */
  description?: string;
}

/**
 * One column of a mega-menu panel. The `title` is a real heading in the panel's
 * outline, not a styled label — a panel of thirty links with no headings is a
 * list a screen-reader user has to read end to end to navigate.
 *
 * TWO RENDER SITES. Nav.astro draws a column twice — the desktop panel and the
 * mobile fold — and they are structurally different on purpose (a disclosure vs
 * a nested <details>), so the compiler cannot pair them. A field added here
 * (an `href` for a column's landing page is the usual one) is wired in BOTH or
 * it is a page reachable on a laptop and not on a phone. The first project on
 * this system shipped exactly that, and later a mobile menu with zero links.
 * And a link that exists is not a link that is usable: an eyebrow-sized heading
 * link measured 11px tall, and reached WCAG 2.5.8's 24px only with block padding
 * cancelled by an equal negative margin, so nothing around it moved.
 * (Described, not named: the Tailwind scanner reads comments too, and a class
 * named here would ship as dead CSS.)
 */
export interface NavColumn {
  title: string;
  links: readonly NavLink[];
}

export interface NavGroup {
  /** The disclosure trigger's label. */
  label: string;
  /** Stable id — the trigger, the panel and `aria-controls` are wired by it. */
  id: string;
  columns: readonly NavColumn[];
}

export type NavItem = NavLink | NavGroup;

export const isGroup = (item: NavItem): item is NavGroup => 'columns' in item;

/**
 * Whether /styleguide exists in this build — set by the route gate in
 * astro.config.mjs. A link to a route the build does not emit is a 404 that
 * builds clean, types clean and passes every rendered check, so a link to the
 * styleguide — in a menu, or a button in page content — exists only in the
 * builds that have the page. Applied by src/lib/site.ts to every link it hands
 * out.
 */
export const STYLEGUIDE: boolean = import.meta.env.STYLEGUIDE === true;
export const routed = ({ href }: { href: string }): boolean => STYLEGUIDE || !href.startsWith('/styleguide');
