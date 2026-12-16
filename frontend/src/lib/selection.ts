"use client";

import { useSyncExternalStore } from "react";
import type { Image } from "./api";
import { getImageOverrides, subscribeImageOverrides } from "./image-overrides.ts";

/**
 * Images the user has marked with the pencil. Lives at module level, so marks
 * made on the table are still there in the library and after a projection.
 * Order of marking is kept. Edited images are refreshed, deleted ones dropped.
 */
export type Selection = ReadonlyMap<number, Image>;

const EMPTY: Selection = new Map();
let selection: Selection = EMPTY;
const listeners = new Set<() => void>();

function commit(next: Selection) {
  selection = next.size === 0 ? EMPTY : next;
  for (const listener of listeners) listener();
}

/** Current marks outside React. */
export function getSelection(): Selection {
  return selection;
}

/** Marks or unmarks one image. Returns true when it ends up marked. */
export function toggleSelected(image: Image): boolean {
  const next = new Map(selection);
  if (!next.delete(image.id)) next.set(image.id, image);
  commit(next);
  return next.has(image.id);
}

export function deselectImages(ids: Iterable<number>) {
  const next = new Map(selection);
  let changed = false;
  for (const id of ids) changed = next.delete(id) || changed;
  if (changed) commit(next);
}

export function clearSelection() {
  if (selection.size > 0) commit(EMPTY);
}

export function subscribeSelection(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

subscribeImageOverrides(() => {
  if (selection.size === 0) return;
  const { updated, deleted } = getImageOverrides();
  const next = new Map(selection);
  let changed = false;
  for (const [id, image] of selection) {
    if (deleted.has(id)) {
      next.delete(id);
      changed = true;
      continue;
    }
    const fresh = updated.get(id);
    if (fresh && fresh !== image) {
      next.set(id, fresh);
      changed = true;
    }
  }
  if (changed) commit(next);
});

/** All marks; re-renders on every change. Use `[...useSelection().values()]` for the list. */
export function useSelection(): Selection {
  return useSyncExternalStore(subscribeSelection, getSelection, () => EMPTY);
}

/** Re-renders only when this image is marked or unmarked. */
export function useIsSelected(id: number): boolean {
  return useSyncExternalStore(
    subscribeSelection,
    () => selection.has(id),
    () => false,
  );
}
