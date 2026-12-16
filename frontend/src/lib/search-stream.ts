"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  ApiError,
  NetworkError,
  isAbortError,
  streamSearch,
  type Image,
  type SearchSource,
  type SearchStreamEvent,
} from "./api.ts";

const SEARCH_PAGE_SIZE = 24;

/** Tiles that arrive in the same tick are revealed one after another. */
const STAGGER_MS = 45;
const MAX_STAGGER_MS = 700;

export interface StreamedImage {
  image: Image;
  /** Entrance animation delay, so a burst of cached results still lands one by one. */
  delay: number;
  /** performance.now() on arrival: a slide first shown much later did not just land. */
  arrivedAt: number;
}

export interface PageInfo {
  page: number;
  source: SearchSource;
  /** Index in `items` where this page starts. */
  startIndex: number;
}

export type SearchStatus = "idle" | "streaming" | "done" | "error";

export interface SearchError {
  kind: "network" | "api" | "stream";
  message: string;
  status?: number;
}

export interface SearchState {
  query: string;
  status: SearchStatus;
  items: StreamedImage[];
  pages: PageInfo[];
  total: number | null;
  hasMore: boolean;
  /** Page being streamed, or the last page requested. */
  page: number;
  /** Items announced by the current page's meta line (null until it arrives). */
  expected: number | null;
  /** Item lines received in the current page request. */
  received: number;
  error: SearchError | null;
}

export const INITIAL_SEARCH_STATE: SearchState = {
  query: "",
  status: "idle",
  items: [],
  pages: [],
  total: null,
  hasMore: false,
  page: 0,
  expected: null,
  received: 0,
  error: null,
};

/**
 * How many slides of the page being streamed are still on their way. Zero when
 * nothing is being loaded. A resumed page starts over, so slides received
 * before the break are taken into account.
 */
export function awaitedCount(state: SearchState): number {
  if (state.status !== "streaming") return 0;
  const { items, pages, page, total, received } = state;
  const start = pages.find((info) => info.page === page)?.startIndex ?? items.length;
  const expected = state.expected ?? Math.min(SEARCH_PAGE_SIZE, (total ?? Infinity) - start);
  return Math.max(0, Math.min(expected - received, start + expected - items.length));
}

function toSearchError(error: unknown): SearchError {
  if (error instanceof NetworkError) return { kind: "network", message: error.message };
  if (error instanceof ApiError) {
    return { kind: "api", message: error.detail, status: error.status };
  }
  return { kind: "stream", message: "Nie udało się odczytać wyników wyszukiwania." };
}

/**
 * Client-side store for the streamed search grid. It lives at module level so
 * results survive route changes, and it is driven by `useSearchStream`.
 */
class SearchStreamStore {
  private state: SearchState = INITIAL_SEARCH_STATE;
  private readonly listeners = new Set<() => void>();
  private controller: AbortController | null = null;
  private seen = new Set<number>();
  private nextSlot = 0;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = () => this.state;

  getServerSnapshot = () => INITIAL_SEARCH_STATE;

  /** Make the store reflect `query`. Idempotent, safe to call on every effect run. */
  sync = (rawQuery: string) => {
    const query = rawQuery.trim();
    if (!query) {
      this.abort();
      if (this.state !== INITIAL_SEARCH_STATE) {
        this.seen = new Set();
        this.replace(INITIAL_SEARCH_STATE);
      }
      return;
    }
    if (query === this.state.query) {
      // Same query: resume a page whose stream was cut by unmount/hide.
      if (this.state.status === "streaming" && !this.controller) {
        void this.load(this.state.page);
      }
      return;
    }
    this.abort();
    this.seen = new Set();
    this.replace({ ...INITIAL_SEARCH_STATE, query, status: "streaming", page: 1 });
    void this.load(1);
  };

  /** Stop network activity but keep results, so `sync` can resume later. */
  suspend = () => {
    this.abort();
  };

  loadMore = () => {
    const { status, hasMore, page } = this.state;
    if (status === "done" && hasMore && !this.controller) void this.load(page + 1);
  };

  /** Goes on past what is loaded, also after a reload, when the store starts empty. One page per call. */
  reach = (query: string, count: number) => {
    this.sync(query);
    if (this.state.items.length < count) this.loadMore();
  };

  retry = () => {
    if (this.state.status === "error" && this.state.query) void this.load(this.state.page);
  };

  private abort() {
    this.controller?.abort();
    this.controller = null;
  }

  private replace(next: SearchState) {
    this.state = next;
    for (const listener of this.listeners) listener();
  }

  private patch(patch: Partial<SearchState>) {
    this.replace({ ...this.state, ...patch });
  }

  private async load(page: number) {
    const controller = new AbortController();
    this.controller = controller;
    const query = this.state.query;
    const isCurrent = () => this.controller === controller;
    let terminated = false;

    this.patch({ status: "streaming", page, expected: null, received: 0, error: null });

    try {
      await streamSearch(
        { q: query, page, page_size: SEARCH_PAGE_SIZE },
        (event) => {
          if (!isCurrent()) return;
          if (this.handle(event, page)) terminated = true;
        },
        controller.signal,
      );
      // A stream that ends without a "done" line is treated as complete.
      if (isCurrent() && !terminated) this.patch({ status: "done" });
    } catch (error) {
      if (!isCurrent() || isAbortError(error)) return;
      this.patch({ status: "error", error: toSearchError(error) });
    } finally {
      if (this.controller === controller) this.controller = null;
    }
  }

  /** Applies one NDJSON event. Returns true for terminal events (done / error). */
  private handle(event: SearchStreamEvent, page: number): boolean {
    switch (event.type) {
      case "meta": {
        const existing = this.state.pages.find((p) => p.page === page);
        const pages = existing
          ? this.state.pages.map((p) => (p.page === page ? { ...p, source: event.source } : p))
          : [
              ...this.state.pages,
              { page, source: event.source, startIndex: this.state.items.length },
            ];
        const remaining = event.total - (event.page - 1) * event.page_size;
        this.patch({
          pages,
          total: event.total,
          hasMore: event.has_more,
          expected: Math.max(0, Math.min(event.page_size, remaining)),
        });
        return false;
      }
      case "item": {
        const received = this.state.received + 1;
        const image = event.item;
        if (this.seen.has(image.id)) {
          this.patch({ received });
          return false;
        }
        this.seen.add(image.id);
        const now = performance.now();
        const start = Math.max(now, this.nextSlot);
        const delay = Math.min(MAX_STAGGER_MS, start - now);
        this.nextSlot = now + delay + STAGGER_MS;
        this.patch({ items: [...this.state.items, { image, delay, arrivedAt: now }], received });
        return false;
      }
      case "done":
        this.patch({ status: "done" });
        return true;
      case "error":
        this.patch({
          status: "error",
          error: {
            kind: "stream",
            message: event.detail || "Wyszukiwanie przerwano z powodu błędu serwera.",
          },
        });
        return true;
      default:
        return false;
    }
  }
}

const store = new SearchStreamStore();

/** "/?q=<last query>" while results are held, otherwise "/". */
export function useLastSearchHref(): string {
  const query = useSyncExternalStore(
    store.subscribe,
    () => store.getSnapshot().query,
    () => "",
  );
  return query ? `/?q=${encodeURIComponent(query)}` : "/";
}

/** An image already received by the search stream (used as placeholder data). */
export function findStreamedImage(id: number): Image | undefined {
  return store.getSnapshot().items.find((entry) => entry.image.id === id)?.image;
}

/**
 * The results of `query` for a view that walks through them one by one:
 * loads the next page whenever fewer than `count` are here.
 */
export function useSearchReach(query: string | null, count: number): SearchState | null {
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  const state = query !== null && snapshot.query === query ? snapshot : null;
  const status = state?.status;
  const loaded = state?.items.length ?? 0;
  useEffect(() => {
    if (query !== null && status !== "error") store.reach(query, count);
  }, [query, count, status, loaded]);
  return state;
}

export interface SearchStream {
  state: SearchState;
  loadMore: () => void;
  retry: () => void;
}

/** Streams results for `query` (from ?q=). Aborts on query change, unmount and hide. */
export function useSearchStream(query: string): SearchStream {
  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );
  const normalized = query.trim();

  useEffect(() => {
    store.sync(normalized);
    return () => store.suspend();
  }, [normalized]);

  // Until the effect re-syncs the store, don't flash results of a previous query.
  const state =
    snapshot.query === normalized
      ? snapshot
      : {
          ...INITIAL_SEARCH_STATE,
          query: normalized,
          status: normalized ? ("streaming" as const) : ("idle" as const),
          page: normalized ? 1 : 0,
        };

  return { state, loadMore: store.loadMore, retry: store.retry };
}
