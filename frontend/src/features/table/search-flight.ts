/**
 * The first search moves the field from the middle of the table into the dock.
 * The two fields belong to different screens that swap in one commit: the
 * leaving one notes where it was, the arriving one starts from there.
 */

import { prefersReducedMotion } from "@/lib/motion";

let left: { rect: DOMRect; at: number } | null = null;

const DURATION = 460;
const EASING = "cubic-bezier(0.2, 0.8, 0.2, 1)";

/** Call in the cleanup of a layout effect, while the form is still in the page. */
export function leaveSearchField(form: HTMLFormElement | null) {
  const rect = form?.getBoundingClientRect();
  left = rect && rect.width > 0 ? { rect, at: performance.now() } : null;
}

/**
 * Call in a layout effect. Returns true if the dock replaced the start screen
 * just now (and not, say, a projection).
 */
export function receiveSearchField(dock: HTMLElement, form: HTMLFormElement): boolean {
  const from = left && performance.now() - left.at < 250 ? left.rect : null;
  left = null;
  if (!from) return false;
  if (prefersReducedMotion()) return true;

  const to = form.getBoundingClientRect();
  form.animate(
    [
      {
        transformOrigin: "0 0",
        transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.height / to.height})`,
      },
      { transformOrigin: "0 0", transform: "none" },
    ],
    { duration: DURATION, easing: EASING },
  );
  // The panel and the other tools come up around it.
  dock.animate([{ backgroundColor: "transparent", boxShadow: "none" }, {}], { duration: 320, easing: "ease-out" });
  for (const part of dock.querySelectorAll("[data-dock-part]")) {
    part.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 160, easing: "ease-out", fill: "backwards" });
  }
  return true;
}
