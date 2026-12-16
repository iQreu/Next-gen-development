/**
 * Coordinates of the light table. Slides live in world units (one slide is
 * SLIDE units wide); the camera maps them to pixels: screen = world * k + (x, y).
 * Pure functions, no DOM.
 */

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Rect extends Point, Size {}

export interface Camera extends Point {
  /** Scale: pixels per world unit. */
  k: number;
}

/** Space at the edges of the viewport that slides should keep clear of (dock, ruler, labels). */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Width and height of a slide. */
export const SLIDE = 200;
/** Between slides; wide enough for the pencil mark, which overflows the mount by 9%. */
export const GAP = 28;
export const PITCH = SLIDE + GAP;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function toScreen(camera: Camera, point: Point): Point {
  return { x: point.x * camera.k + camera.x, y: point.y * camera.k + camera.y };
}

export function toWorld(camera: Camera, point: Point): Point {
  return { x: (point.x - camera.x) / camera.k, y: (point.y - camera.y) / camera.k };
}

/** Changes the scale and keeps the world point under `point` where it is. */
export function zoomAround(camera: Camera, point: Point, k: number): Camera {
  const ratio = k / camera.k;
  return { x: point.x - (point.x - camera.x) * ratio, y: point.y - (point.y - camera.y) * ratio, k };
}

export function mixCameras(from: Camera, to: Camera, t: number): Camera {
  // The same weight for all three keeps the fixed point of a zoom fixed.
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, k: from.k + (to.k - from.k) * t };
}

/** Part of the viewport left for slides. */
function freeArea(viewport: Size, insets: Insets): Rect {
  return {
    x: insets.left,
    y: insets.top,
    width: Math.max(1, viewport.width - insets.left - insets.right),
    height: Math.max(1, viewport.height - insets.top - insets.bottom),
  };
}

function clampAxis(offset: number, start: number, size: number, k: number, low: number, high: number): number {
  const startAtLow = low - start * k;
  const endAtHigh = high - (start + size) * k;
  // Larger than the area: it always covers the area. Smaller: it always stays inside.
  return clamp(offset, Math.min(startAtLow, endAtHigh), Math.max(startAtLow, endAtHigh));
}

/** Keeps the slides within reach: the glass stops at their outer edge. */
export function clampCamera(camera: Camera, bounds: Rect, viewport: Size, insets: Insets): Camera {
  const area = freeArea(viewport, insets);
  return {
    k: camera.k,
    x: clampAxis(camera.x, bounds.x, bounds.width, camera.k, area.x, area.x + area.width),
    y: clampAxis(camera.y, bounds.y, bounds.height, camera.k, area.y, area.y + area.height),
  };
}

/** True when the glass can move along the axis at all. */
export function canPan(camera: Camera, bounds: Rect, viewport: Size, insets: Insets): { x: boolean; y: boolean } {
  const area = freeArea(viewport, insets);
  return {
    x: bounds.width * camera.k > area.width + 1,
    y: bounds.height * camera.k > area.height + 1,
  };
}

/** Scale at which all of `bounds` is visible. */
export function fitScale(bounds: Rect, viewport: Size, insets: Insets): number {
  const area = freeArea(viewport, insets);
  return Math.min(area.width / Math.max(1, bounds.width), area.height / Math.max(1, bounds.height));
}

/**
 * Camera at scale `k`: centred on an axis where everything fits, otherwise at
 * the start of the content. Small content sits slightly above the middle.
 */
export function placeCamera(bounds: Rect, viewport: Size, insets: Insets, k: number): Camera {
  const area = freeArea(viewport, insets);
  const restX = area.width - bounds.width * k;
  const restY = area.height - bounds.height * k;
  return {
    k,
    x: area.x - bounds.x * k + Math.max(0, restX) / 2,
    y: area.y - bounds.y * k + Math.max(0, restY) * 0.42,
  };
}

/** Smallest pan that brings `rect` (world units) into the free area, with a margin in pixels. */
export function revealCamera(camera: Camera, rect: Rect, viewport: Size, insets: Insets, margin: number): Camera {
  const area = freeArea(viewport, insets);
  const shift = (start: number, size: number, low: number, length: number) => {
    const room = Math.min(margin, Math.max(0, (length - size) / 2));
    if (start < low + room) return low + room - start;
    if (start + size > low + length - room) return low + length - room - (start + size);
    return 0;
  };
  const topLeft = toScreen(camera, rect);
  return {
    k: camera.k,
    x: camera.x + shift(topLeft.x, rect.width * camera.k, area.x, area.width),
    y: camera.y + shift(topLeft.y, rect.height * camera.k, area.y, area.height),
  };
}

export function visibleWorld(camera: Camera, viewport: Size): Rect {
  return {
    x: -camera.x / camera.k,
    y: -camera.y / camera.k,
    width: viewport.width / camera.k,
    height: viewport.height / camera.k,
  };
}

/**
 * What should be in the DOM for this camera: the visible part plus one slide
 * around it, snapped to the slide pitch. It changes only every so often, so
 * most frames of a pan need no React render.
 */
export function renderWindow(camera: Camera, viewport: Size): Rect {
  const view = visibleWorld(camera, viewport);
  const left = Math.floor(view.x / PITCH) - 1;
  const top = Math.floor(view.y / PITCH) - 1;
  const right = Math.ceil((view.x + view.width) / PITCH) + 1;
  const bottom = Math.ceil((view.y + view.height) / PITCH) + 1;
  return { x: left * PITCH, y: top * PITCH, width: (right - left) * PITCH, height: (bottom - top) * PITCH };
}

export function sameRect(a: Rect, b: Rect): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

export function intersects(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}
