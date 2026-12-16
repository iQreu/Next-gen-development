"use client";

import { useSyncExternalStore } from "react";
import type { Image } from "./api";

/**
 * Local edits and deletions of images, for views that hold images outside the
 * TanStack Query cache (the streamed search grid). Query-backed views are
 * refreshed through invalidation instead.
 */
export interface ImageOverrides {
  updated: ReadonlyMap<number, Image>;
  deleted: ReadonlySet<number>;
}

const EMPTY: ImageOverrides = { updated: new Map(), deleted: new Set() };
let state: ImageOverrides = EMPTY;
const listeners = new Set<() => void>();

function commit(next: ImageOverrides) {
  state = next;
  for (const listener of listeners) listener();
}

export function markImageUpdated(image: Image) {
  const updated = new Map(state.updated);
  updated.set(image.id, image);
  commit({ ...state, updated });
}

export function markImageDeleted(id: number) {
  const deleted = new Set(state.deleted);
  deleted.add(id);
  commit({ ...state, deleted });
}

/** Current overrides outside React (e.g. for placeholder data). */
export function getImageOverrides(): ImageOverrides {
  return state;
}

/** For other module stores that must follow edits and deletions (e.g. the selection). */
export function subscribeImageOverrides(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useImageOverrides(): ImageOverrides {
  return useSyncExternalStore(
    subscribeImageOverrides,
    () => state,
    () => EMPTY,
  );
}

export function applyOverrides(images: readonly Image[], overrides: ImageOverrides): Image[] {
  if (overrides.updated.size === 0 && overrides.deleted.size === 0) return images as Image[];
  const result: Image[] = [];
  for (const image of images) {
    if (overrides.deleted.has(image.id)) continue;
    result.push(overrides.updated.get(image.id) ?? image);
  }
  return result;
}
