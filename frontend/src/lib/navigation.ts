"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useSyncExternalStore } from "react";
import type { Image } from "./api";
import { focusMain } from "./keyboard";

/**
 * The way from a slide into the projection and back. Views stay mounted but
 * hidden behind the projection, so most of it is remembering which slide to
 * show, and keeping the browser history free of copies.
 */

const PROJECTION = /^\/image\/(\d+)$/;

interface Return {
  id: number;
  /** By the browser's Back button: the browser restores the scroll position itself. */
  popped: boolean;
}

interface Copy {
  href: string;
  length: number;
}

let currentPath: string | null = null;
/** True once the user has moved between two pages of the app. */
let moved = false;

/** The slide that was last opened, until the projection is left. */
let opened: Image | null = null;
/** Address of the page it was opened from. */
let openedFrom: string | null = null;
let returning: Return | null = null;
/**
 * Leaving the projection replaces its history entry, so the page the slide was
 * opened from is there twice in a row. The next slide opened from the copy
 * takes the copy's place; otherwise every photo would cost one more Back.
 */
let copy: Copy | null = null;
let nextCopy: Copy | null = null;

const listeners = new Set<() => void>();
function notify() {
  for (const listener of listeners) listener();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const currentHref = () => window.location.pathname + window.location.search;

/**
 * Call when a slide is being opened. Returns true if the navigation should
 * replace the current history entry.
 */
export function noteOpening(image: Image): boolean {
  opened = image;
  openedFrom = currentHref();
  notify();
  return copy !== null && copy.href === openedFrom && copy.length === window.history.length;
}

/** The photo on its way into the projector: lets it appear before the route is ready. */
export function useOpenedImage(): Image | null {
  return useSyncExternalStore(
    subscribe,
    () => opened,
    () => null,
  );
}

/**
 * Call just before leaving the projection for `href` (with `replace` and
 * `scroll: false`). That view comes back with this slide in sight and focused,
 * also when the user has moved on to a photo further down.
 */
export function returnToSlide(id: number, href: string) {
  returning = { id, popped: false };
  nextCopy = openedFrom === href ? { href, length: window.history.length } : null;
  notify();
}

/** For views that place the slide themselves (the table). Others are handled by NavigationTracker. */
export function useReturningSlide(): number | null {
  const value = useSyncExternalStore(
    subscribe,
    () => returning,
    () => null,
  );
  return value?.id ?? null;
}

/** The slide has been shown. */
export function settleReturn() {
  if (!returning) return;
  returning = null;
  notify();
}

/** False while `pathname` is the first page of the visit. */
export function cameFromApp(pathname: string): boolean {
  return moved || (currentPath !== null && currentPath !== pathname);
}

/** Puts a slide of a scrolling view on the screen and gives it the focus. */
function showSlide({ id, popped }: Return) {
  const links = document.querySelectorAll<HTMLElement>(`#main a[href="/image/${id}"]`);
  const slide = [...links].find((link) => link.checkVisibility());
  const centre = () => slide?.scrollIntoView({ block: "center", behavior: "instant" });
  if (popped) {
    // After the browser has restored its own position: only if the user went on to another photo.
    requestAnimationFrame(() => {
      const box = slide?.getBoundingClientRect();
      if (box && (box.bottom < 0 || box.top > window.innerHeight)) centre();
    });
  } else if (slide) centre();
  else window.scrollTo(0, 0);
  slide?.focus({ preventScroll: true });
}

/** Mount once in the root layout (inside Suspense: it reads the pathname). */
export function NavigationTracker() {
  const pathname = usePathname();

  useEffect(() => {
    const onPopState = () => {
      openedFrom = null;
      const left = PROJECTION.exec(currentPath ?? "");
      if (!left || PROJECTION.test(window.location.pathname)) return;
      returning = { id: Number(left[1]), popped: true };
      notify();
    };
    // Capture: before the router renders the page the user goes back to.
    window.addEventListener("popstate", onPopState, { capture: true });
    return () => window.removeEventListener("popstate", onPopState, { capture: true });
  }, []);

  // A layout effect, so a view transition already measures the slide in its final place.
  useLayoutEffect(() => {
    // The table moves its camera, or the list its own scroller.
    if (!returning || pathname === "/" || PROJECTION.test(pathname)) return;
    showSlide(returning);
    settleReturn();
  }, [pathname]);

  useEffect(() => {
    if (pathname === currentPath) return;
    if (currentPath !== null) moved = true;
    currentPath = pathname;
    copy = nextCopy;
    nextCopy = null;
    // The link that was pressed is hidden now. Unless the view has taken the
    // focus itself, the keyboard goes on from its beginning.
    const active = document.activeElement;
    if (moved && (active === null || active === document.body || !active.checkVisibility())) {
      focusMain();
    }
    if (PROJECTION.test(pathname)) return;
    // Whatever the view did not find is not going to appear later.
    settleReturn();
    if (opened) {
      opened = null;
      notify();
    }
  }, [pathname]);

  return null;
}
