"use client";

import { useSyncExternalStore } from "react";
import { getImageOverrides, subscribeImageOverrides } from "./image-overrides.ts";

/**
 * The ordered list of images the user came from, so the projection can offer
 * previous / next and a way back. Set it when a slide is opened. Kept in
 * sessionStorage, so a reloaded projection still knows its neighbours.
 */
export interface Sequence {
  kind: "search" | "library" | "collection";
  /** Name of the place, for people: `wyniki „nebula”`, `Biblioteka`, a collection's name. */
  label: string;
  /** Where "Zapal światło" goes, e.g. "/?q=nebula". */
  href: string;
  /** Image ids in the order they were shown. */
  ids: readonly number[];
  /** Set for results in their original order: the projection may load more of them. */
  search?: { query: string; total: number };
}

export interface Neighbours {
  prev: number | null;
  next: number | null;
  /** 0-based position, or -1 when the image is not part of the sequence. */
  index: number;
  total: number;
}

const STORAGE_KEY = "sciencenet:sequence";
let sequence: Sequence | null | undefined; // undefined = storage not read yet
const listeners = new Set<() => void>();

function isSequence(value: unknown): value is Sequence {
  if (typeof value !== "object" || value === null) return false;
  const { label, href, ids, search } = value as Partial<Sequence>;
  return (
    typeof label === "string" &&
    typeof href === "string" &&
    href.startsWith("/") &&
    Array.isArray(ids) &&
    ids.every(Number.isInteger) &&
    (search === undefined || (typeof search?.query === "string" && typeof search.total === "number"))
  );
}

function restore(): Sequence | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null");
    return isSequence(value) ? value : null;
  } catch {
    return null; // storage blocked or corrupted
  }
}

/** Current sequence outside React. */
export function getSequence(): Sequence | null {
  if (sequence === undefined) sequence = restore();
  return sequence;
}

export function setSequence(next: Sequence | null) {
  sequence = next;
  try {
    if (next) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage is a convenience; the in-memory copy is enough.
  }
  for (const listener of listeners) listener();
}

/** Position and neighbours of `id` in `ids`, skipping deleted images. */
export function neighboursOf(
  ids: readonly number[],
  id: number,
  deleted: ReadonlySet<number> = new Set(),
): Neighbours {
  const list = deleted.size === 0 ? ids : ids.filter((other) => other === id || !deleted.has(other));
  const index = list.indexOf(id);
  if (index === -1) return { prev: null, next: null, index: -1, total: list.length };
  return {
    prev: index > 0 ? list[index - 1] : null,
    next: index < list.length - 1 ? list[index + 1] : null,
    index,
    total: list.length,
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const unsubscribeOverrides = subscribeImageOverrides(listener);
  return () => {
    listeners.delete(listener);
    unsubscribeOverrides();
  };
}

export function useSequence(): Sequence | null {
  return useSyncExternalStore(subscribe, getSequence, () => null);
}

export function useNeighbours(id: number): Neighbours {
  const current = useSequence();
  const deleted = useSyncExternalStore(
    subscribeImageOverrides,
    () => getImageOverrides().deleted,
    () => NONE,
  );
  return neighboursOf(current?.ids ?? [], id, deleted);
}

const NONE: ReadonlySet<number> = new Set();
