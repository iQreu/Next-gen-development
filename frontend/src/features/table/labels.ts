import { EDGE_NARROW } from "./layout.ts";
import type { PlacedGroup, TableLayout } from "./layout.ts";
import { SLIDE, clamp, toScreen } from "./geometry.ts";
import type { Camera, Size } from "./geometry.ts";

/** Height of the ruler above the timeline, pixels. */
export const RULER = 56;
/** Left margin kept free for the names of colour bands. */
export const SIDE_LABEL = 208;

/** How the names of groups are drawn. */
export type LabelStyle = "none" | "ruler" | "side" | "top";

export function labelStyle(layout: Pick<TableLayout, "arrangement">, sideLabels: boolean): LabelStyle {
  if (layout.arrangement === "relevance") return "none";
  if (layout.arrangement === "year") return "ruler";
  return layout.arrangement === "color" && sideLabels ? "side" : "top";
}

export interface LabelMeasure {
  element: HTMLElement;
  group: PlacedGroup;
  /** Full and short width (without the note), pixels. */
  full: number;
  short: number;
  height: number;
}

/** Reads sizes once per layout, in one go, so that positioning never forces a reflow. */
export function measureLabels(layer: HTMLElement, groups: readonly PlacedGroup[]): LabelMeasure[] {
  const byKey = new Map(groups.map((group) => [group.key, group]));
  const elements = [...layer.querySelectorAll<HTMLElement>("[data-group]")];
  for (const element of elements) delete element.dataset.short;
  return elements.flatMap((element) => {
    const group = byKey.get(element.dataset.group ?? "");
    if (!group) return [];
    const [name, note] = element.children as unknown as HTMLElement[];
    const full = element.offsetWidth;
    // The padding is the same on both sides of a name that has a note.
    const short = note ? name.offsetLeft * 2 + name.offsetWidth : full;
    return [{ element, group, full, short, height: element.offsetHeight }];
  });
}

/** Names follow the camera but keep their size and stay on screen while any part of their group is. */
export function positionLabels(labels: readonly LabelMeasure[], style: LabelStyle, camera: Camera, viewport: Size) {
  let freeFrom = -Infinity;
  for (const { element, group, full, short, height } of labels) {
    const start = toScreen(camera, group);
    const end = { x: start.x + group.width * camera.k, y: start.y + group.height * camera.k };
    let x: number;
    let y: number;
    let scale = 1;
    let visible = end.x > 0 && start.x < viewport.width && end.y > 0 && start.y - height < viewport.height;

    if (style === "ruler") {
      x = Math.max(start.x, Math.min(EDGE_NARROW, end.x - short));
      y = 0;
      visible = x < viewport.width && end.x > 0 && x >= freeFrom;
      if (visible) freeFrom = x + short + 10;
    } else if (style === "side") {
      x = Math.max(12, start.x - short - 16);
      y = clamp(start.y + (SLIDE * camera.k - height) / 2, 8, Math.max(8, end.y - height));
    } else {
      const fits = end.x - start.x >= full;
      if (fits === "short" in element.dataset) {
        if (fits) delete element.dataset.short;
        else element.dataset.short = "";
      }
      const width = fits ? full : short;
      scale = clamp(camera.k / 0.42, 0.75, 1);
      x = clamp(12, start.x, Math.max(start.x, end.x - width * scale));
      y = clamp(8, start.y - (height + 8) * scale, Math.max(start.y, end.y - height));
    }
    element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)${scale === 1 ? "" : ` scale(${scale.toFixed(3)})`}`;
    element.style.visibility = visible ? "visible" : "hidden";
  }
}

/**
 * Ticks of the ruler: a long one where a year begins, a line over all of its
 * columns, and a short one for every year without photos.
 */
export function rulerPaths(groups: readonly PlacedGroup[], camera: Camera, viewport: Size): { years: string; gaps: string } {
  let years = "";
  let gaps = "";
  groups.forEach((group, index) => {
    const start = group.x * camera.k + camera.x;
    const end = (group.x + group.width) * camera.k + camera.x;
    const next = groups[index + 1];
    if (end > 0 && start < viewport.width) {
      years += `M${start.toFixed(1)} ${RULER - 13}V${RULER - 0.5}H${end.toFixed(1)}`;
    }
    if (!next) return;
    const missing = Math.min(Number(next.key) - Number(group.key) - 1, 14);
    const nextStart = next.x * camera.k + camera.x;
    if (!(missing > 0) || nextStart < 0 || end > viewport.width) return;
    const step = (nextStart - end) / (missing + 1);
    if (step < 2.5) return;
    for (let i = 1; i <= missing; i += 1) gaps += `M${(end + step * i).toFixed(1)} ${RULER - 6}V${RULER - 0.5}`;
  });
  return { years, gaps };
}
