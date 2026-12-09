/**
 * Scroll reveal — the one attribute CSS cannot set for itself (§12.2, §6).
 *
 * THE MOTION IS NOT HERE. Opacity, translate, the spring easing, the 60ms
 * stagger, reduced motion and the no-script state all live in global.css §8.
 * This module observes each `[data-reveal-group]` and, when one reaches the
 * viewport, sets `data-reveal="in"` on it. A reveal written in JavaScript would
 * animate on the main thread and still need the CSS for reduced motion.
 *
 * THE FAILSAFE IS NOT HERE EITHER, and that is the point of where it is. The
 * hidden state is armed by `html.js`, which the inline script in BaseLayout's
 * <head> sets before anything paints. If THIS file never loads, never parses,
 * or throws before the last line, the page would keep content hidden that
 * nothing will ever show. So the last thing this module does is set
 * `data-reveal-ready` on <html>, and the head script, at DOMContentLoaded —
 * which a deferred module always runs before — reveals every group itself if
 * that attribute is missing. A failsafe inside the module it guards cannot fire
 * when the module is the thing that failed (TEMPLATE-NOTES D13's caveat; the
 * first project built from this template shipped exactly that).
 *
 * WHICH MEANS THIS MUST STAY A DEFERRED SCRIPT. Loaded `async`, imported
 * dynamically or lazily, it could run after DOMContentLoaded — after the
 * failsafe has revealed everything — and the animation would be silently gone.
 * See RevealScript.astro; asserted by the contract `reveal runs before
 * DOMContentLoaded`.
 *
 * THE GROUP IS WATCHED, AND THE GROUP IS ITS CONTENT. Put `reveal` on the
 * Section whose inner element holds the content directly, never on a mostly
 * empty band: watching a tall container fires before its words are on screen.
 * And no timer anywhere — a "reveal everything after 3s" failsafe once quietly
 * disabled the feature for every group below the fold.
 *
 * ONCE, THEN FORGOTTEN. A revealed group is unobserved immediately: the
 * animation is an entrance, not a state.
 *
 * THE OBSERVER'S MARGIN. Bottom −12%: a group starts moving as it comes into
 * view rather than once it is already read. Top +9999px: a group ABOVE the
 * viewport counts as intersecting, so a group the page jumped past — an anchor
 * link, a restored scroll position — is revealed rather than left hidden until
 * someone scrolls back up to it (TEMPLATE-NOTES C28). `threshold: 0` fires on
 * the first pixel; a tall group must not need 10% of itself on screen, because
 * on a short viewport it never would.
 */
const root = document.documentElement;
const groups = document.querySelectorAll<HTMLElement>('[data-reveal-group]');

for (const group of groups) {
  /* The stagger number, per child. CSS cannot read an integer out of an
     attribute portably, so the number goes into a custom property. */
  Array.from(group.children).forEach((child, i) => {
    (child as HTMLElement).style.setProperty('--reveal-index', String(i));
  });
}

const watcher = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.setAttribute('data-reveal', 'in');
      watcher.unobserve(entry.target);
    }
  },
  { rootMargin: '9999px 0px -12% 0px', threshold: 0 },
);

for (const group of groups) watcher.observe(group);

/* Last line, on purpose: anything above that throws leaves this unset, and the
   head script reveals every group at DOMContentLoaded. */
root.setAttribute('data-reveal-ready', '');
