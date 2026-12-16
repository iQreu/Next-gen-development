"use client";

import { useLayoutEffect } from "react";

/**
 * Title of the tab while the calling view is visible. Next.js writes the title
 * of the route after us and sometimes late, so ours is kept until the view goes.
 */
export function useDocumentTitle(title: string) {
  // `document.title` reads back like this. Comparing with anything else would
  // never match, and the observer below would go on answering itself.
  const normalized = title.replace(/[\t\n\f\r ]+/g, " ").trim();
  useLayoutEffect(() => {
    const apply = () => {
      if (document.title !== normalized) document.title = normalized;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [normalized]);
}
