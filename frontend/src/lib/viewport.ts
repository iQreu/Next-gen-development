"use client";

import { useEffect, useState } from "react";

type Callback = (entry: IntersectionObserverEntry) => void;

interface SharedObserver {
  observer: IntersectionObserver;
  callbacks: Map<Element, Callback>;
}

// One IntersectionObserver per rootMargin, shared by every caller. Hundreds of
// tiles cost one observer instead of hundreds.
const shared = new Map<string, SharedObserver>();

function getShared(rootMargin: string): SharedObserver {
  let entry = shared.get(rootMargin);
  if (!entry) {
    const callbacks = new Map<Element, Callback>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) callbacks.get(e.target)?.(e);
      },
      // scrollMargin extends the same margin to nested scroll containers.
      { rootMargin, scrollMargin: rootMargin } as IntersectionObserverInit,
    );
    entry = { observer, callbacks };
    shared.set(rootMargin, entry);
  }
  return entry;
}

export function observeIntersection(
  element: Element,
  rootMargin: string,
  callback: Callback,
): () => void {
  if (typeof IntersectionObserver === "undefined") {
    // No observer support: behave as if always visible.
    callback({ isIntersecting: true, target: element } as IntersectionObserverEntry);
    return () => undefined;
  }
  const { observer, callbacks } = getShared(rootMargin);
  callbacks.set(element, callback);
  observer.observe(element);
  return () => {
    callbacks.delete(element);
    observer.unobserve(element);
  };
}

/**
 * True while `element` is within `rootMargin` of the viewport.
 * Pass `always` to skip observing (treat as visible immediately).
 */
export function useNearViewport(
  element: Element | null,
  rootMargin = "200px",
  always = false,
): boolean {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (always || !element) return;
    return observeIntersection(element, rootMargin, (entry) =>
      setNear(entry.isIntersecting),
    );
  }, [element, rootMargin, always]);
  return always || near;
}
