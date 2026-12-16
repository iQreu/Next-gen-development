"use client";

import { useSyncExternalStore } from "react";
import { getImageColors, subscribeImageColors, type ImageColors } from "@/lib/image-color";
import type { SlidePrint } from "@/components/ui/slide-mount";
import type { Rect, Size } from "./geometry.ts";
import { GlassCamera, type Pose } from "./glass-camera.ts";
import type { Arrangement } from "./groups.ts";
import type { TableMetrics } from "./layout.ts";

/** What React needs to know about the camera. Changes a few times per gesture, not per frame. */
export interface GlassView {
  /** Query and arrangement this view belongs to. */
  scene: string;
  /** How the table was divided for the size of the screen. */
  grid: string;
  /** Part of the table that is in the DOM. */
  window: Rect;
  print: SlidePrint;
  pose: Pose;
}

/**
 * The state of the table that outlives its component: the user comes back from
 * a projection (or three views later) to the same place on the glass.
 */
export const tableSession: {
  camera: GlassCamera;
  /** Another division of the same table, chosen so that all of it fits on the screen. */
  overview: TableMetrics | null;
  /** Last measured size, so that slides are there from the first render. */
  viewport: Size | null;
  arrangement: Arrangement;
  /** Scroll position of the list; browsers drop it when the route is hidden. */
  listScroll: { key: string; top: number };
} = {
  camera: new GlassCamera(),
  overview: null,
  viewport: null,
  arrangement: "relevance",
  listScroll: { key: "", top: 0 },
};

let view: GlassView | null = null;
const viewListeners = new Set<() => void>();

export const getGlassView = () => view;

export function setGlassView(next: GlassView) {
  view = next;
  for (const listener of viewListeners) listener();
}

export function useGlassView(): GlassView | null {
  return useSyncExternalStore(
    (listener) => {
      viewListeners.add(listener);
      return () => viewListeners.delete(listener);
    },
    getGlassView,
    () => null,
  );
}

// ---------------------------------------------------------------------------
// Table or list, remembered between visits
// ---------------------------------------------------------------------------

export type TableMode = "table" | "list";
const MODE_KEY = "sciencenet:table-mode";
let mode: TableMode | null = null;
const modeListeners = new Set<() => void>();

function readMode(): TableMode {
  if (mode === null) {
    try {
      mode = localStorage.getItem(MODE_KEY) === "list" ? "list" : "table";
    } catch {
      mode = "table"; // storage blocked
    }
  }
  return mode;
}

export function setTableMode(next: TableMode) {
  mode = next;
  try {
    localStorage.setItem(MODE_KEY, next);
  } catch {
    // Not remembered, still applied.
  }
  for (const listener of modeListeners) listener();
}

export function useTableMode(): TableMode {
  return useSyncExternalStore(
    (listener) => {
      modeListeners.add(listener);
      return () => modeListeners.delete(listener);
    },
    readMode,
    () => "table",
  );
}

// ---------------------------------------------------------------------------
// Colours in waves
// ---------------------------------------------------------------------------

/** Thumbnails load a few at a time; the table rearranges in steps of this length. */
const WAVE_MS = 700;
const NO_COLORS: ImageColors = new Map();
let wave: ImageColors = NO_COLORS;

/** Takes the colours known right now, e.g. in the moment the user asks for the arrangement. */
export function refreshColorWave() {
  wave = getImageColors();
}

function subscribeWaves(listener: () => void) {
  let timer = 0;
  refreshColorWave();
  const unsubscribe = subscribeImageColors(() => {
    if (timer) return;
    timer = window.setTimeout(() => {
      timer = 0;
      refreshColorWave();
      listener();
    }, WAVE_MS);
  });
  return () => {
    window.clearTimeout(timer);
    unsubscribe();
  };
}

const subscribeNever = () => () => undefined;

/** Known colours, updated in waves while `active`. */
export function useColorWaves(active: boolean): ImageColors {
  return useSyncExternalStore(
    active ? subscribeWaves : subscribeNever,
    () => (active ? wave : NO_COLORS),
    () => NO_COLORS,
  );
}
