"use client";

import { Fragment, useEffect, useId, useState } from "react";
import type { SearchSource } from "@/lib/api";
import { applyOverrides, useImageOverrides } from "@/lib/image-overrides";
import {
  RESULT_FORMS,
  SEARCH_SOURCE_LABELS,
  SEARCH_SOURCE_NOTES,
  countLabel,
  formatNumber,
} from "@/lib/format";
import type { SearchState, StreamedImage } from "@/lib/search-stream";
import { useNearViewport } from "@/lib/viewport";
import { ImageGrid, ImageTile, TileSkeletons } from "./image-tile";
import { SourceBadge, SourceDots } from "./source-badge";
import { SpectrumProgress } from "./spectrum";
import { EmptyState, ErrorState, UnreachableNotice } from "./states";

interface Group {
  page: number;
  source: SearchSource | null;
  items: StreamedImage[];
}

function groupByPage(state: SearchState): Group[] {
  if (state.pages.length === 0) {
    return state.items.length ? [{ page: 1, source: null, items: state.items }] : [];
  }
  return state.pages.map((info, index) => ({
    page: info.page,
    source: info.source,
    items: state.items.slice(info.startIndex, state.pages[index + 1]?.startIndex ?? state.items.length),
  }));
}

export interface SearchResultsProps {
  state: SearchState;
  onLoadMore: () => void;
  onRetry: () => void;
}

export function SearchResults({ state, onLoadMore, onRetry }: SearchResultsProps) {
  const overrides = useImageOverrides();
  const headingId = useId();
  const [sentinel, setSentinel] = useState<HTMLDivElement | null>(null);
  const nearEnd = useNearViewport(sentinel, "600px");

  const { status, hasMore } = state;
  useEffect(() => {
    if (nearEnd && status === "done" && hasMore) onLoadMore();
  }, [nearEnd, status, hasMore, onLoadMore]);

  const groups = groupByPage(state).map((group) => ({
    ...group,
    visible: applyOverrides(
      group.items.map((entry) => entry.image),
      overrides,
    ),
  }));
  const delays = new Map(state.items.map((entry) => [entry.image.id, entry.delay]));
  const shown = groups.reduce((sum, group) => sum + group.visible.length, 0);
  const firstSource = state.pages[0]?.source ?? null;
  const streaming = status === "streaming";
  const nothingYet = state.items.length === 0;

  // Fatal errors before anything arrived replace the grid.
  if (status === "error" && nothingYet && state.error) {
    if (state.error.kind === "network") return <UnreachableNotice onRetry={onRetry} />;
    return (
      <ErrorState
        error={new Error(state.error.message)}
        title={state.error.status === 502 ? "NASA nie odpowiada" : "Wyszukiwanie nie powiodło się"}
        onRetry={onRetry}
      />
    );
  }

  if (status === "done" && nothingYet && (state.total ?? 0) === 0) {
    return (
      <EmptyState title={`Brak wyników dla „${state.query}”`}>
        Spróbuj ogólniejszego lub angielskiego hasła, na przykład „nebula” zamiast „mgławica”.
      </EmptyState>
    );
  }

  const progressValue =
    status === "done" ? 1 : state.expected === null ? null : state.expected === 0 ? 1 : state.received / state.expected;

  const announcement =
    status === "done"
      ? `Wczytano ${countLabel(shown, RESULT_FORMS)}${state.total !== null ? ` z ${formatNumber(state.total)}` : ""}.`
      : status === "error" && state.error
        ? state.error.message
        : "";

  return (
    <section aria-labelledby={headingId} aria-busy={streaming}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 id={headingId} className="font-display text-h2 font-light">
          Wyniki dla „{state.query}”
        </h2>
        <p className="text-small text-mist">
          {streaming && state.page <= 1
            ? state.expected === null
              ? "Łączenie ze źródłem…"
              : `Odbieranie wyników: ${state.received} z ${state.expected}`
            : state.total !== null
              ? `${formatNumber(shown)} z ${formatNumber(state.total)} ${state.total === 1 ? "wyniku" : "wyników"}`
              : null}
        </p>
      </div>

      <SpectrumProgress
        className="mt-3"
        value={progressValue}
        label={streaming ? "Postęp odbierania wyników" : "Wyniki odebrane"}
      />

      {firstSource && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <SourceBadge source={firstSource} />
          <p className="text-small text-mist">{SEARCH_SOURCE_NOTES[firstSource]}</p>
        </div>
      )}

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <ImageGrid className="mt-8" label={`Wyniki wyszukiwania dla ${state.query}`}>
        {groups.map((group, index) => (
          <Fragment key={group.page}>
            {index > 0 && (
              <li className="col-span-full flex items-center gap-4 pt-2 text-caption text-mist">
                <span className="font-bold text-paper">Strona {group.page}</span>
                <span className="h-px flex-1 bg-rule" aria-hidden="true" />
                {group.source && (
                  <span className="inline-flex items-center gap-2">
                    <SourceDots source={group.source} />z: {SEARCH_SOURCE_LABELS[group.source]}
                  </span>
                )}
              </li>
            )}
            {group.visible.map((image) => (
              <ImageTile key={image.id} image={image} animateIn delay={delays.get(image.id) ?? 0} />
            ))}
          </Fragment>
        ))}
        {streaming && nothingYet && <TileSkeletons count={8} />}
      </ImageGrid>

      <div ref={setSentinel} className="mt-12 flex min-h-12 flex-col items-start gap-3">
        {status === "error" && !nothingYet && state.error && (
          <div role="alert" className="border-l-2 border-halpha pl-4">
            <p className="text-paper">{state.error.message}</p>
            <button type="button" className="btn btn-quiet mt-3" onClick={onRetry}>
              Spróbuj ponownie
            </button>
          </div>
        )}
        {streaming && state.page > 1 && (
          <p role="status" className="text-small text-mist">
            Wczytywanie strony {state.page}…
          </p>
        )}
        {status === "done" && hasMore && (
          <button type="button" className="btn btn-quiet" onClick={onLoadMore}>
            Wczytaj więcej wyników
          </button>
        )}
        {status === "done" && !hasMore && shown > 0 && (
          <p className="text-small text-mist">To wszystkie dostępne wyniki dla tego hasła.</p>
        )}
      </div>
    </section>
  );
}
