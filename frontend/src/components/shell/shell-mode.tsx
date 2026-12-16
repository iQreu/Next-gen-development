"use client";

import { ViewTransition, useLayoutEffect, type ReactNode } from "react";

export interface ShellModeOptions {
  /** "off" turns the whole page into the dark projection room. */
  light?: "on" | "off";
  /** "fill": the view takes the viewport below the header and the page never scrolls. */
  view?: "scroll" | "fill";
}

/**
 * Sets the shell for as long as the calling view is visible: attributes on
 * <html>, read by globals.css. Runs as a layout effect, so a view transition
 * photographs the new state, and is undone when the route is hidden.
 */
export function useShellMode({ light, view }: ShellModeOptions) {
  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    if (light) dataset.light = light;
    if (view) dataset.view = view;
    return () => {
      if (light) dataset.light = "on";
      if (view) dataset.view = "scroll";
    };
  }, [light, view]);
}

/** Component form of useShellMode, for route files. */
export function ShellMode(props: ShellModeOptions) {
  useShellMode(props);
  return null;
}

/** Same decision before hydration, so a reloaded projection is dark from the first paint. */
const FIRST_PAINT = `(function(d,p){d.light=/^\\/image\\//.test(p)?"off":"on";d.view=p==="/"?"fill":"scroll"})(document.documentElement.dataset,location.pathname)`;

export function ShellModeScript() {
  return (
    <script
      // Inert on the client: React must not warn about a script it would never run.
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: FIRST_PAINT }}
    />
  );
}

/**
 * Wrap the projection view in this: entering and leaving it dissolves the light
 * (420 ms) even when no slide travels with it.
 */
export function LightsTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="lights" exit="lights" default="none">
      {children}
    </ViewTransition>
  );
}
