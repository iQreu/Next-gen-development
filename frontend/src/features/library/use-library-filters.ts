"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ImageSource } from "@/lib/api";

/** Longest text the backend accepts as `q`. */
export const MAX_QUERY = 200;
const TYPING_PAUSE_MS = 300;

export interface LibraryFilters {
  q: string;
  source: ImageSource | "";
}

function readFilters(params: { get(name: string): string | null }): LibraryFilters {
  const source = params.get("source");
  return {
    q: (params.get("q") ?? "").trim().slice(0, MAX_QUERY),
    source: source === "nasa_images" || source === "apod" || source === "user" ? source : "",
  };
}

export function libraryHref({ q, source }: LibraryFilters): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (source) params.set("source", source);
  const query = params.toString();
  return query ? `/library?${query}` : "/library";
}

/**
 * Filters of the library, kept in the URL so that a reload and "back" restore
 * them. `text` is what is in the field; `filters.q` follows after a pause in typing.
 */
export function useLibraryFilters() {
  const params = useSearchParams();
  const visible = usePathname() === "/library";
  const timer = useRef<number | undefined>(undefined);

  const inUrl = readFilters(params);
  const [filters, setFilters] = useState(inUrl);
  const [text, setText] = useState(inUrl.q);
  // The last text sent to the URL from here; anything else came from a link or the back button.
  const [sent, setSent] = useState(inUrl.q);
  // While the route is hidden the URL belongs to another view: keep what we had.
  if (visible && (filters.q !== inUrl.q || filters.source !== inUrl.source)) {
    setFilters(inUrl);
    if (inUrl.q !== sent) {
      setSent(inUrl.q);
      setText(inUrl.q);
    }
  }

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function commit(next: LibraryFilters) {
    window.clearTimeout(timer.current);
    setSent(next.q);
    // Next.js follows the native history API: useSearchParams updates, nothing navigates.
    if (next.q !== filters.q || next.source !== filters.source) window.history.replaceState(null, "", libraryHref(next));
  }

  return {
    filters,
    text,
    changeText(value: string) {
      setText(value);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => commit({ q: value.trim(), source: filters.source }), TYPING_PAUSE_MS);
    },
    /** Applies the typed text at once (Enter, leaving the field). */
    flushText: () => commit({ q: text.trim(), source: filters.source }),
    changeSource: (source: LibraryFilters["source"]) => commit({ q: text.trim(), source }),
    clear() {
      setText("");
      commit({ q: "", source: "" });
    },
  };
}
