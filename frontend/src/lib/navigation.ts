"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Tracks in-app navigation so a "back" button never leaves the app.
let previousPath: string | null = null;
let currentPath: string | null = null;
let poppedSinceLastPath = false;
let arrivedByHistoryTraversal = false;

/** Mount once in the root layout (inside Suspense: it reads the pathname). */
export function NavigationTracker() {
  const pathname = usePathname();

  useEffect(() => {
    const onPopState = () => {
      poppedSinceLastPath = true;
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (pathname === currentPath) return;
    previousPath = currentPath;
    currentPath = pathname;
    arrivedByHistoryTraversal = poppedSinceLastPath;
    poppedSinceLastPath = false;
  }, [pathname]);

  return null;
}

/**
 * True when the previous history entry is a page of this app that was left by
 * a regular (push) navigation. Call it in event handlers only.
 */
export function canGoBack(): boolean {
  return previousPath !== null && !arrivedByHistoryTraversal;
}
