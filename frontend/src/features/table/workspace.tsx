"use client";

import dynamic from "next/dynamic";
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { requestImageColors } from "@/lib/image-color";
import { useImageOverrides } from "@/lib/image-overrides";
import { isTyping } from "@/lib/keyboard";
import { awaitedCount, useSearchStream, type StreamedImage } from "@/lib/search-stream";
import { setSequence } from "@/lib/sequence";
import { Dock } from "./dock.tsx";
import type { Size } from "./geometry.ts";
import { Glass, glassInsets } from "./glass.tsx";
import type { Arrangement } from "./groups.ts";
import { layoutTable, overviewMetrics, tableMetrics, type TableMetrics } from "./layout.ts";
import { receiveSearchField } from "./search-flight.ts";
import { TableMessage } from "./table-message.tsx";
import { TableSelection } from "./table-selection.tsx";
import {
  refreshColorWave,
  setTableMode,
  tableSession,
  useColorWaves,
  useGlassView,
  useTableMode,
} from "./table-session.ts";
import styles from "./dock.module.css";

const TableList = dynamic(() => import("./table-list.tsx"), { ssr: false });

/** Between the dock and the last row of slides: room for the line saying that this was everything. */
const DOCK_CLEARANCE = 56;
const ZOOM_STEP = 1.35;

export interface WorkspaceProps {
  query: string;
  onSearch: (query: string) => void;
  /** The slide the user comes back to from the projection. */
  returning: number | null;
}

/** The table with results: the glass (or the list) and the dock below it. */
export function Workspace({ query, onSearch, returning }: WorkspaceProps) {
  const { state, loadMore, retry } = useSearchStream(query);
  const { updated, deleted } = useImageOverrides();
  const { camera } = tableSession;

  const [arrangement, setArrangement] = useState<Arrangement>(() => tableSession.arrangement);
  const mode = useTableMode();
  const [marking, setMarking] = useState(false);
  const [loupe, setLoupe] = useState(false);

  const rootRef = useRef<HTMLElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLFormElement>(null);
  const [viewport, setViewport] = useState<Size | null>(() => tableSession.viewport);

  // Edited and deleted images; untouched entries keep their identity, so their slides do not render again.
  const items = useMemo<readonly StreamedImage[]>(() => {
    if (updated.size === 0 && deleted.size === 0) return state.items;
    return state.items.flatMap((item) => {
      if (deleted.has(item.image.id)) return [];
      const image = updated.get(item.image.id);
      return [image ? { ...item, image } : item];
    });
  }, [state.items, updated, deleted]);

  const colors = useColorWaves(arrangement === "color");
  // One signal for as long as the colours are needed: new results must not cancel what is being loaded.
  const samplingRef = useRef<AbortController | null>(null);
  useEffect(() => {
    if (arrangement !== "color") return;
    const controller = new AbortController();
    samplingRef.current = controller;
    return () => controller.abort();
  }, [arrangement]);
  useEffect(() => {
    if (arrangement !== "color" || !samplingRef.current) return;
    requestImageColors(
      items.map((item) => item.image),
      samplingRef.current.signal,
    );
  }, [arrangement, items]);

  const scene = `${query}|${arrangement}`;
  const view = useGlassView();
  const pose = view?.scene === scene ? view.pose : "home";

  // Memoized by hand: slides fly whenever the layout is a different object.
  const metrics = useMemo(() => viewport && tableMetrics(viewport), [viewport]);
  const awaited = awaitedCount(state);
  const contents = useMemo(
    () => ({ images: items.map((item) => item.image), arrangement, colors, total: state.total, awaited }),
    [items, arrangement, colors, state.total, awaited],
  );

  // The whole table in sight needs a division of its own. It follows the table
  // while it is in sight and then stays: zooming in must not move the slides.
  const [overview, setOverview] = useState<TableMetrics | null>(() => tableSession.overview);
  const incoming = arrangement !== "relevance" && state.status === "streaming";
  const whole = useMemo(
    () =>
      pose === "all" && metrics && viewport && !incoming
        ? overviewMetrics({ ...contents, metrics }, viewport, glassInsets(arrangement, metrics))
        : null,
    [pose, contents, metrics, viewport, arrangement, incoming],
  );
  const division = pose === "home" ? null : (whole ?? overview);
  if (!sameDivision(division, overview)) setOverview(division);
  useEffect(() => {
    tableSession.overview = overview;
  }, [overview]);

  const layout = useMemo(() => {
    if (!metrics) return null;
    const { columns, yearRows, bandColumns } = overview ?? metrics;
    return layoutTable({ ...contents, metrics: { ...metrics, columns, yearRows, bandColumns } });
  }, [contents, metrics, overview]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const stack = stackRef.current;
    if (!root || !stack) return;
    const measure = () => {
      const { width, height } = root.getBoundingClientRect();
      if (width === 0 || height === 0) return; // hidden route
      const last = tableSession.viewport;
      if (last?.width !== width || last.height !== height) tableSession.viewport = { width, height };
      setViewport(tableSession.viewport);
      camera.setBottomInset(stack.offsetHeight + DOCK_CLEARANCE);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(stack);
    return () => observer.disconnect();
  }, [camera]);

  useLayoutEffect(() => {
    if (!dockRef.current || !searchRef.current) return;
    if (!receiveSearchField(dockRef.current, searchRef.current)) return;
    // The field that had focus is gone: continue from the results, where the arrow keys work.
    rootRef.current?.focus({ preventScroll: true });
  }, []);

  function arrange(next: Arrangement) {
    if (next === arrangement) return;
    if (next === "color") refreshColorWave();
    tableSession.arrangement = next;
    setArrangement(next);
  }

  function openSlide(order: readonly number[]) {
    setSequence({
      kind: "search",
      label: `wyniki „${query}”`,
      href: `/?q=${encodeURIComponent(query)}`,
      ids: order,
      search: arrangement === "relevance" && state.total !== null ? { query, total: state.total } : undefined,
    });
  }

  /** The whole table, and back to its beginning. */
  const showAll = () => camera.follow(pose === "all" ? "home" : "all");
  const zoom = (direction: 1 | -1) => camera.glideZoom(direction === 1 ? ZOOM_STEP : 1 / ZOOM_STEP);

  const failed = state.status === "error" && items.length === 0;
  const empty = state.status === "done" && items.length === 0;
  // Nothing on the table, nothing to do with it.
  const bare = failed || empty;
  // From afar the end of the table is always near, so there the next page waits for a word.
  const automatic = arrangement === "relevance" && (mode === "list" || overview === null);

  const onShortcut = useEffectEvent((event: KeyboardEvent) => {
    if (bare) return;
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
    if (document.querySelector("dialog:modal")) return;
    const key = event.key.toLowerCase();
    if (key === "o") setMarking(!marking);
    else if (key === "escape" && (loupe || marking)) {
      setLoupe(false);
      setMarking(false);
    } else if (mode !== "table") return;
    else if (key === "+" || key === "=") zoom(1);
    else if (key === "-") zoom(-1);
    else if (key === "0") showAll();
    else if (key === "l" && window.matchMedia("(hover: hover) and (pointer: fine)").matches) setLoupe(!loupe);
    else return;
    event.preventDefault();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onShortcut(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  return (
    <section
      ref={rootRef}
      tabIndex={-1}
      aria-label="Stół z wynikami"
      className={styles.workspace}
      data-mode={mode}
    >
      <h1 className="sr-only">Zdjęcia NASA: {query}</h1>
      <div ref={stackRef} className={styles.stack}>
        <TableSelection />
        <Dock
          query={query}
          onSearch={onSearch}
          dockRef={dockRef}
          searchRef={searchRef}
          state={state}
          count={items.length}
          onLoadMore={loadMore}
          onRetry={retry}
          automatic={automatic}
          bare={bare}
          arrangement={arrangement}
          onArrange={arrange}
          mode={mode}
          onMode={setTableMode}
          onZoom={zoom}
          whole={pose === "all"}
          onShowAll={showAll}
          marking={marking}
          onMarking={setMarking}
          loupe={loupe}
          onLoupe={setLoupe}
        />
      </div>
      {bare ? (
        <TableMessage query={query} error={failed ? state.error : null} onRetry={retry} onSearch={onSearch} />
      ) : mode === "list" ? (
        <TableList
          query={query}
          items={items}
          arrangement={arrangement}
          colors={colors}
          state={state}
          marking={marking}
          returning={returning}
          onOpen={openSlide}
          onLoadMore={loadMore}
        />
      ) : (
        viewport &&
        metrics &&
        layout && (
          <Glass
            camera={camera}
            scene={scene}
            view={view}
            pose={pose}
            items={items}
            layout={layout}
            metrics={metrics}
            viewport={viewport}
            state={state}
            automatic={automatic}
            returning={returning}
            marking={marking}
            loupe={loupe}
            onOpen={openSlide}
            onNearEnd={loadMore}
          />
        )
      )}
    </section>
  );
}

/** Scales do not count: they come from the size of the screen. */
function sameDivision(a: TableMetrics | null, b: TableMetrics | null): boolean {
  if (a === null || b === null) return a === b;
  return a.columns === b.columns && a.yearRows === b.yearRows && a.bandColumns === b.bandColumns;
}
