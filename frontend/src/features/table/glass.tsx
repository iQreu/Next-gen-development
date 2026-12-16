"use client";

import dynamic from "next/dynamic";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { flushSync } from "react-dom";
import { SlidePlaceholder } from "@/components/ui/states";
import type { SlidePrint } from "@/components/ui/slide-mount";
import { IMAGE_FORMS, countLabel } from "@/lib/format";
import { prefersReducedMotion } from "@/lib/motion";
import { settleReturn } from "@/lib/navigation";
import { awaitedCount, type SearchState, type StreamedImage } from "@/lib/search-stream";
import { FLIGHT_TOTAL, flySlides } from "./flights.ts";
import {
  PITCH,
  SLIDE,
  intersects,
  renderWindow,
  revealCamera,
  sameRect,
  visibleWorld,
  type Camera,
  type Insets,
  type Rect,
  type Size,
} from "./geometry.ts";
import type { GlassCamera, Pose } from "./glass-camera.ts";
import { attachGlassInput } from "./glass-input.ts";
import type { Arrangement } from "./groups.ts";
import { RULER, SIDE_LABEL, labelStyle, measureLabels, positionLabels, rulerPaths, type LabelMeasure } from "./labels.ts";
import {
  homeCamera,
  keepPlace,
  neighbour,
  overviewCamera,
  slideRect,
  slidesIn,
  type Direction,
  type Sight,
  type TableLayout,
  type TableMetrics,
} from "./layout.ts";
import { handleSlideClick, handleSlideSpace, slideIdOf } from "./slide-actions.ts";
import { getGlassView, setGlassView, type GlassView } from "./table-session.ts";
import { TableSlide } from "./table-slide.tsx";
import styles from "./glass.module.css";

const Loupe = dynamic(() => import("./loupe.tsx"), { ssr: false });

/** Distance from the last row to the edge of the screen at which the next page is requested: pixels at full size, less from afar. */
const LOAD_AHEAD = 700;

const ARROWS: Record<string, Direction> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
};

/** From afar only the picture, closer the title, closest also the centre and source. */
function printFor(k: number): SlidePrint {
  const width = SLIDE * k;
  if (width < 100) return "none";
  if (width < 140) return "line";
  return width < 250 ? "title" : "full";
}

export interface GlassProps {
  camera: GlassCamera;
  /** Query and arrangement. */
  scene: string;
  view: GlassView | null;
  pose: Pose;
  items: readonly StreamedImage[];
  layout: TableLayout;
  /** The usual division of the table for this screen, whatever the layout uses now. */
  metrics: TableMetrics;
  viewport: Size;
  state: SearchState;
  /** More results come when the last row is near. Otherwise the user asks for them. */
  automatic: boolean;
  /** The slide the user comes back to from the projection. */
  returning: number | null;
  /** Clicking marks slides instead of opening them. */
  marking: boolean;
  loupe: boolean;
  onOpen: (order: readonly number[]) => void;
  onNearEnd: () => void;
}

/**
 * The glass: slides in world coordinates under one transformed element. The
 * camera writes that transform directly; React renders only when slides enter
 * or leave the neighbourhood of the screen.
 */
export function Glass({
  camera,
  scene,
  view,
  pose,
  items,
  layout,
  metrics,
  viewport,
  state,
  automatic,
  returning,
  marking,
  loupe,
  onOpen,
  onNearEnd,
}: GlassProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const rulerRef = useRef<HTMLDivElement>(null);
  const yearTicksRef = useRef<SVGPathElement>(null);
  const gapTicksRef = useRef<SVGPathElement>(null);
  const endRef = useRef<HTMLParagraphElement>(null);
  /** The last layout that was shown, and where the camera was when it was replaced. */
  const sightRef = useRef<(Omit<Sight, "camera"> & { scene: string; pose: Pose }) | null>(null);
  const measuresRef = useRef<LabelMeasure[]>([]);
  const [focused, setFocused] = useState<number | null>(null);

  // --- what is in the DOM ---------------------------------------------------

  const grid = `${metrics.columns}|${metrics.bandColumns}`;
  const insets = glassInsets(layout.arrangement, metrics);
  // Until the user moves the glass, the camera follows the layout.
  const free = pose === "free" && view?.grid === grid ? view : null;
  const followed = free
    ? null
    : pose === "all"
      ? overviewCamera(layout, metrics, viewport, insets)
      : homeCamera(layout, metrics, viewport, insets);
  const windowRect = followed ? renderWindow(followed, viewport) : (free as GlassView).window;
  const print = followed ? printFor(followed.k) : (free as GlassView).print;

  // Slides that were on screen before the last change of layout stay in the DOM
  // until they have flown to their new places.
  const [leaving, setLeaving] = useState<{ layout: TableLayout; ids: number[] }>({ layout, ids: [] });
  if (leaving.layout !== layout) {
    const seen = view ? slidesIn(leaving.layout, view.window) : [];
    setLeaving({ layout, ids: [...new Set([...leaving.ids, ...seen])] });
  }
  useEffect(() => {
    if (leaving.ids.length === 0) return;
    const timer = window.setTimeout(() => setLeaving((value) => ({ ...value, ids: [] })), FLIGHT_TOTAL + 60);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  const mounted = new Set([...slidesIn(layout, windowRect), ...leaving.ids]);
  // In the page from the first moment, so the picture has a slide to fly back to.
  if (returning !== null) mounted.add(returning);
  if (focused !== null) {
    // Focus must not fall out of the page, and Tab needs somewhere to go.
    const index = layout.order.indexOf(focused);
    if (index !== -1) for (const id of layout.order.slice(Math.max(0, index - 1), index + 2)) mounted.add(id);
  }
  const byId = new Map(items.map((item) => [item.image.id, item]));
  const imageOf = (id: number) => byId.get(id)?.image;
  const style = labelStyle(layout, metrics.sideLabels);
  const developing = useUndeveloped(state, items);
  const ended = automatic && state.status === "done" && !state.hasMore && items.length > 0;

  // --- camera to DOM --------------------------------------------------------

  const nearEnd = useEffectEvent(() => {
    if (!automatic || layout.order.length === 0) return;
    const { y, k } = camera.current;
    const end = (layout.bounds.y + layout.bounds.height) * k + y;
    if (end < viewport.height + LOAD_AHEAD * Math.min(1, k)) onNearEnd();
  });

  const draw = useEffectEvent((position: Camera) => {
    const world = worldRef.current;
    if (!world) return;
    world.style.transform = `translate(${position.x}px, ${position.y}px) scale(${position.k})`;
    positionLabels(measuresRef.current, style, position, viewport);
    if (endRef.current) {
      const { x, y, width, height } = layout.bounds;
      const middle = (x + width / 2) * position.k + position.x;
      const below = (y + height) * position.k + position.y + 18;
      endRef.current.style.transform = `translate(${middle.toFixed(1)}px, ${below.toFixed(1)}px) translateX(-50%)`;
    }
    if (style === "ruler") {
      const { years, gaps } = rulerPaths(layout.groups, position, viewport);
      yearTicksRef.current?.setAttribute("d", years);
      gapTicksRef.current?.setAttribute("d", gaps);
    }
  });

  const follow = useEffectEvent((position: Camera, settled: boolean) => {
    draw(position);
    const world = worldRef.current;
    if (world) {
      // Scaling reuses the painted layer while it lasts and repaints sharp at the end.
      if (settled) {
        delete world.dataset.moving;
        world.style.setProperty("--k", position.k.toFixed(3));
      } else if (!world.dataset.moving) world.dataset.moving = "";
    }
    const next: GlassView = {
      scene,
      grid,
      window: renderWindow(position, viewport),
      print: printFor(position.k),
      pose: camera.pose,
    };
    const last = getGlassView();
    if (
      !last ||
      last.scene !== next.scene ||
      last.grid !== next.grid ||
      last.print !== next.print ||
      last.pose !== next.pose ||
      !sameRect(last.window, next.window)
    ) {
      setGlassView(next);
    }
    nearEnd();
  });

  useLayoutEffect(() => camera.subscribe((position, settled) => follow(position, settled)), [camera]);

  // A new layout or another view of it: put the camera where it belongs and let the slides fly.
  const settle = useEffectEvent(() => {
    const world = worldRef.current;
    if (!world) return;
    const before = sightRef.current && { ...sightRef.current, camera: camera.current };
    const now = { scene, pose, layout, metrics, viewport };
    camera.frameTable({ viewport, bounds: layout.bounds, insets });
    // Everything is written first and measured after, so the browser computes styles once.
    measuresRef.current = [];
    if (!followed) {
      camera.refresh();
    } else if (pose === "free" && before && before.scene === scene && before.viewport !== viewport) {
      // Only the screen has changed, e.g. a phone was turned: the user keeps their place.
      camera.jump(keepPlace(before, now), "free");
    } else if (before && before.layout === layout && before.viewport === viewport && before.pose !== pose) {
      camera.travelTo(followed, { pose });
    } else {
      camera.jump(followed, pose === "all" ? "all" : "home");
    }
    if (labelsRef.current) {
      measuresRef.current = measureLabels(labelsRef.current, layout.groups);
      draw(camera.current);
    }
    if (before && before.layout !== layout) {
      flySlides(world, before, { layout, camera: camera.current }, viewport);
    }
    if (before && before.layout.arrangement !== layout.arrangement) {
      // After most slides have left their old places. Not in CSS: that would replay on every return to this route.
      for (const element of [rulerRef.current, labelsRef.current]) {
        element?.animate(
          [{ opacity: 0 }, { opacity: 1 }],
          prefersReducedMotion() ? 120 : { duration: 260, delay: 220, easing: "ease-out", fill: "backwards" },
        );
      }
    }
    sightRef.current = now;
  });
  useLayoutEffect(() => settle(), [layout, viewport, metrics, pose]);

  // Back from the projection, maybe from a photo further down. A layout effect:
  // the view transition has to find the slide in its final place.
  const welcome = useEffectEvent((id: number) => {
    const rect = slideRect(layout, id);
    if (rect) {
      const shown = revealCamera(camera.current, rect, viewport, camera.insets, 28);
      if (shown.x !== camera.current.x || shown.y !== camera.current.y) camera.jump(shown, "free");
      worldRef.current?.querySelector<HTMLElement>(`[data-slide="${id}"] a`)?.focus({ preventScroll: true });
    }
    settleReturn();
  });
  useLayoutEffect(() => {
    if (returning !== null) welcome(returning);
  }, [returning]);
  useLayoutEffect(() => draw(camera.current), [camera, ended]);

  useEffect(() => () => camera.dispose(), [camera]);
  // A moment after a page is complete, so its own thumbnails get a head start.
  useEffect(() => {
    const timer = window.setTimeout(() => nearEnd(), 300);
    return () => window.clearTimeout(timer);
  }, [state.status, state.hasMore, layout]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    return attachGlassInput(stage, camera, {
      onGrab: (grabbing) => {
        if (grabbing) stage.dataset.grabbing = "";
        else delete stage.dataset.grabbing;
      },
    });
  }, [camera]);

  // --- slides as links ------------------------------------------------------

  function reveal(id: number) {
    const rect = slideRect(layout, id);
    if (!rect) return;
    const target = revealCamera(camera.current, rect, viewport, camera.insets, 28);
    if (target.x !== camera.current.x || target.y !== camera.current.y) camera.travelTo(target, { duration: 240 });
  }

  function focusSlide(id: number) {
    flushSync(() => setFocused(id)); // the slide may not be in the DOM yet
    worldRef.current?.querySelector<HTMLElement>(`[data-slide="${id}"] a`)?.focus({ preventScroll: true });
  }

  function handleFocus(event: FocusEvent) {
    const id = slideIdOf(event.target);
    if (id === null) return;
    setFocused(id);
    if (event.target.matches(":focus-visible")) reveal(id);
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const id = slideIdOf(event.target as Element);
    const direction = ARROWS[event.key];
    if (!direction || id === null) {
      handleSlideSpace(event, imageOf);
      return;
    }
    event.preventDefault();
    const next = neighbour(layout, id, direction);
    if (next !== null) focusSlide(next);
  }

  // With nothing focused, an arrow key picks up the first slide on the screen.
  const enterSlides = useEffectEvent((event: globalThis.KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || !(event.key in ARROWS)) return;
    const active = document.activeElement;
    if (active && !active.contains(stageRef.current)) return;
    const first = slidesIn(layout, visibleWorld(camera.current, viewport))[0];
    if (first === undefined) return;
    event.preventDefault();
    focusSlide(first);
  });
  useEffect(() => {
    const listener = (event: globalThis.KeyboardEvent) => enterSlides(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  function handleClick(event: MouseEvent) {
    if (handleSlideClick(event, marking, imageOf)) onOpen(layout.order);
  }

  // React moves DOM nodes when the order changes, and a moved node loses focus.
  useLayoutEffect(() => {
    if (focused === null || document.activeElement !== document.body) return;
    worldRef.current?.querySelector<HTMLElement>(`[data-slide="${focused}"] a`)?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new order can move nodes
  }, [layout]);

  return (
    <div
      ref={stageRef}
      className={styles.stage}
      data-marking={marking ? "" : undefined}
      data-loupe={loupe ? "" : undefined}
      onKeyDown={handleKeyDown}
    >
      <div
        ref={worldRef}
        className={styles.world}
        data-far={print === "none" ? "" : undefined}
        data-arrangement={layout.arrangement}
        onFocus={handleFocus}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocused(null);
        }}
        onClickCapture={handleClick}
      >
        {developing && layout.arrangement === "relevance" && (
          <Undeveloped {...developing} layout={layout} window={windowRect} print={print} />
        )}
        {layout.order.map((id) => {
          const item = mounted.has(id) ? byId.get(id) : undefined;
          const point = layout.positions.get(id);
          if (!item || !point) return null;
          return (
            <TableSlide
              key={id}
              image={item.image}
              x={point.x}
              y={point.y}
              print={print}
              delay={item.delay}
              arrivedAt={item.arrivedAt}
            />
          );
        })}
      </div>

      {ended && (
        <p ref={endRef} className={styles.end}>
          To już wszystko: {countLabel(items.length, IMAGE_FORMS)}.
        </p>
      )}

      {style === "ruler" && (
        <div ref={rulerRef} className={styles.ruler} style={{ height: RULER }} aria-hidden="true">
          <svg width={viewport.width} height={RULER}>
            <path ref={gapTicksRef} className={styles.gapTicks} />
            <path ref={yearTicksRef} className={styles.yearTicks} />
          </svg>
        </div>
      )}
      {style !== "none" && (
        <div
          key={style + layout.arrangement}
          ref={labelsRef}
          className={styles.labels}
          data-style={style}
          data-tight={style === "ruler" && print === "none" ? "" : undefined}
        >
          {layout.groups.map((group) => (
            <p key={group.key} data-group={group.key} className={styles.label}>
              <span className={styles.labelName}>{group.label}</span>
              {group.note && <span className={styles.labelNote}>{group.note}</span>}
            </p>
          ))}
        </div>
      )}
      {loupe && <Loupe camera={camera} layout={layout} items={byId} stage={stageRef} />}
    </div>
  );
}

/** Where the slides start on the screen; the dock is counted at its usual height, whatever is open on it. */
export function glassInsets(arrangement: Arrangement, metrics: TableMetrics): Insets {
  const edge = metrics.columns <= 3 ? 16 : 32;
  const style = labelStyle({ arrangement }, metrics.sideLabels);
  return {
    top: style === "ruler" ? RULER + 20 : style === "side" ? 28 : edge,
    right: edge,
    bottom: 136,
    left: style === "side" ? SIDE_LABEL : edge,
  };
}

interface PlaceRange {
  from: number;
  to: number;
}

/** Time for the last slide of a page to land. */
const LANDING_MS = 1100;

/** Places of the page that is on its way. They stay under its slides until all have landed. */
function useUndeveloped(state: SearchState, items: readonly StreamedImage[]): PlaceRange | null {
  const range = undevelopedRange(state, items);
  const [last, setLast] = useState(range);
  if (range && (range.from !== last?.from || range.to !== last.to)) setLast(range);
  const done = range === null && last !== null;
  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(() => setLast(null), LANDING_MS);
    return () => window.clearTimeout(timer);
  }, [done]);
  return range ?? last;
}

function undevelopedRange(state: SearchState, items: readonly StreamedImage[]): PlaceRange | null {
  if (state.status !== "streaming") return null;
  // `items` may be shorter than what the stream has received: deleted images are gone from the table.
  const start = state.pages.find((page) => page.page === state.page)?.startIndex ?? state.items.length;
  const landed = new Set(state.items.slice(start).map((item) => item.image.id));
  const from = items.filter((item) => !landed.has(item.image.id)).length;
  return { from, to: items.length + awaitedCount(state) };
}

function Undeveloped({
  from,
  to,
  layout,
  window: visible,
  print,
}: PlaceRange & { layout: TableLayout; window: Rect; print: SlidePrint }) {
  const places = [];
  for (let index = from; index < to; index += 1) {
    const x = (index % layout.columns) * PITCH;
    const y = Math.floor(index / layout.columns) * PITCH;
    if (!intersects({ x, y, width: SLIDE, height: SLIDE }, visible)) continue;
    places.push(
      <div key={index} className={styles.undeveloped} style={{ transform: `translate(${x}px, ${y}px)` }}>
        <SlidePlaceholder print={print} />
      </div>,
    );
  }
  return places;
}
