import { GAP, PITCH, SLIDE, clamp, fitScale, intersects, placeCamera } from "./geometry.ts";
import type { Camera, Insets, Point, Rect, Size } from "./geometry.ts";
import { groupImages } from "./groups.ts";
import type { Arrangement, ColorLookup, SlideGroup, SortableImage } from "./groups.ts";

/** How the table is divided on this screen. */
export interface TableMetrics {
  /** Slides per row in the plain grid. */
  columns: number;
  /** Scale at which that row fills the screen. */
  scale: number;
  /** Slides per row in a band of colour, and across all centres. */
  bandColumns: number;
  /** Slides above one another in a year before it needs a second column. */
  yearRows: number;
  /** Names of colour bands stand in the margin instead of above the band. */
  sideLabels: boolean;
  /** Arrangements other than the grid never start smaller than this. */
  minHomeScale: number;
}

/** Margin between slides and the edge of the glass, in pixels. */
const EDGE = 32;
export const EDGE_NARROW = 16;

export function tableMetrics(viewport: Size): TableMetrics {
  const narrow = viewport.width < 640;
  const width = viewport.width - 2 * (narrow ? EDGE_NARROW : EDGE);
  const gapShare = GAP / SLIDE;
  // A larger screen shows more slides, and larger ones too.
  const target = clamp(viewport.width / 9.5, 190, 240);
  const columns = Math.max(2, Math.round((width / target + gapShare) / (1 + gapShare)));
  const portrait = viewport.height > viewport.width;
  return {
    columns,
    scale: width / (columns * PITCH - GAP),
    bandColumns: narrow ? 4 : viewport.width < 1100 ? 8 : 12,
    yearRows: portrait ? 6 : 5,
    sideLabels: viewport.width >= 900,
    minHomeScale: (narrow ? 64 : 72) / SLIDE,
  };
}

/** A named part of the table. The rectangle covers its slides, not the label. */
export interface PlacedGroup extends SlideGroup, Rect {}

export interface TableLayout {
  arrangement: Arrangement;
  columns: number;
  positions: ReadonlyMap<number, Point>;
  groups: PlacedGroup[];
  /** All ids in reading order; also the order in the DOM and in the projection. */
  order: number[];
  bounds: Rect;
}

export interface LayoutInput {
  images: readonly SortableImage[];
  arrangement: Arrangement;
  metrics: TableMetrics;
  colors?: ColorLookup;
  /** Results that exist, received or not. Fewer than a row makes the grid narrower. */
  total?: number | null;
  /** Slides of the current page still on their way. The grid keeps their places free. */
  awaited?: number;
}

/** Room above a group for its label. */
const LABEL = 76;
const BLOCK_GAP = 24;
const BAND_GAP = 12;
/** Between years; a break in the timeline adds a little for every year without photos. */
const YEAR_GAP = 14;
const MISSING_YEAR = 9;
const MAX_MISSING = 14;

export function layoutTable(input: LayoutInput): TableLayout {
  return placeGroups(groupImages(input.images, input.arrangement, input.colors), input);
}

function placeGroups(
  groups: readonly SlideGroup[],
  { images, arrangement, metrics, total, awaited = 0 }: Omit<LayoutInput, "colors">,
): TableLayout {
  const positions = new Map<number, Point>();
  const placed: PlacedGroup[] = [];

  const place = (group: SlideGroup, rect: Rect, pointOf: (index: number) => Point) => {
    group.ids.forEach((id, index) => {
      const { x, y } = pointOf(index);
      positions.set(id, { x: rect.x + x * PITCH, y: rect.y + y * PITCH });
    });
    placed.push({ ...group, ...rect });
  };
  const rows = (columns: number) => (index: number) => ({ x: index % columns, y: Math.floor(index / columns) });
  const extent = (count: number) => count * PITCH - GAP;

  let columns = metrics.columns;
  switch (arrangement) {
    case "relevance": {
      if (total && total < columns) columns = Math.max(total, images.length);
      for (const group of groups) {
        place(
          group,
          { x: 0, y: 0, width: extent(columns), height: extent(Math.ceil((group.ids.length + awaited) / columns)) },
          rows(columns),
        );
      }
      break;
    }

    case "year": {
      // Columns hang from the ruler and fill downwards, so a photo added to a
      // year moves only the years after it.
      let x = 0;
      let before: number | null = null;
      for (const group of groups) {
        const year = Number(group.key);
        const missing = before === null ? 0 : Number.isNaN(year) ? MAX_MISSING : year - before - 1;
        if (before !== null) x += YEAR_GAP + Math.min(missing, MAX_MISSING) * MISSING_YEAR;
        const count = group.ids.length;
        const width = extent(Math.ceil(count / metrics.yearRows));
        place(group, { x, y: 0, width, height: extent(Math.min(count, metrics.yearRows)) }, (index) => ({
          x: Math.floor(index / metrics.yearRows),
          y: index % metrics.yearRows,
        }));
        x += width + GAP;
        before = Number.isNaN(year) ? before : year;
      }
      break;
    }

    case "color": {
      columns = metrics.bandColumns;
      let y = 0;
      for (const group of groups) {
        if (!metrics.sideLabels) y += LABEL;
        const height = extent(Math.ceil(group.ids.length / columns));
        place(group, { x: 0, y, width: extent(Math.min(group.ids.length, columns)), height }, rows(columns));
        y += height + GAP + BAND_GAP;
      }
      break;
    }

    case "center": {
      columns = metrics.bandColumns;
      const shelf = createSkyline(columns);
      for (const group of groups) {
        const count = group.ids.length;
        const width = clamp(Math.ceil(Math.sqrt(count * 1.4)), 1, Math.max(4, Math.floor(columns / 2)));
        const height = extent(Math.ceil(count / width));
        const spot = shelf.place(width, LABEL + height + GAP + BLOCK_GAP);
        place(group, { x: spot.x, y: spot.y + LABEL, width: extent(width), height }, rows(width));
      }
      break;
    }
  }

  const bounds = boundsOf(placed, arrangement, metrics);
  return { arrangement, columns, positions, groups: placed, order: placed.flatMap((group) => group.ids), bounds };
}

function boundsOf(groups: readonly PlacedGroup[], arrangement: Arrangement, metrics: TableMetrics): Rect {
  if (groups.length === 0) return { x: 0, y: 0, width: metrics.columns * PITCH - GAP, height: SLIDE };
  const labelled = arrangement === "center" || (arrangement === "color" && !metrics.sideLabels);
  let right = 0;
  let bottom = 0;
  for (const group of groups) {
    right = Math.max(right, group.x + group.width);
    bottom = Math.max(bottom, group.y + group.height);
  }
  const top = labelled ? Math.min(...groups.map((group) => group.y)) - LABEL : 0;
  return { x: 0, y: top, width: right, height: bottom - top };
}

/**
 * Packs blocks into a strip: each goes to the highest free place, leftmost on
 * a tie. Works on half slides horizontally and leaves half a slide between blocks.
 */
function createSkyline(columns: number) {
  const tops = new Array<number>(columns * 2 + 1).fill(0);
  return {
    place(width: number, height: number): Point {
      const span = Math.min(width * 2 + 1, tops.length);
      let best = { index: 0, y: Infinity };
      for (let index = 0; index + span <= tops.length; index += 1) {
        const y = Math.max(...tops.slice(index, index + span));
        if (y < best.y) best = { index, y };
      }
      tops.fill(best.y + height, best.index, best.index + span);
      return { x: (best.index * PITCH) / 2, y: best.y };
    },
  };
}

export function slideRect(layout: TableLayout, id: number): Rect | null {
  const position = layout.positions.get(id);
  return position ? { ...position, width: SLIDE, height: SLIDE } : null;
}

/** Ids of slides that touch `rect` (world units), in reading order. */
export function slidesIn(layout: TableLayout, rect: Rect): number[] {
  return layout.order.filter((id) => {
    const point = layout.positions.get(id) as Point;
    return intersects({ ...point, width: SLIDE, height: SLIDE }, rect);
  });
}

/** Arrangements that do not fit on the screen start zoomed out to at least this, to show more groups at once. */
const OVERVIEW_SCALE = 0.6;

/**
 * Where the camera starts in each arrangement. The grid fills the width from
 * the top. The others show everything if the slides stay readable; if not, a
 * timeline fills the height and the rest fills the width.
 */
export function homeCamera(layout: TableLayout, metrics: TableMetrics, viewport: Size, insets: Insets): Camera {
  const { bounds, arrangement } = layout;
  if (arrangement === "relevance") {
    const home = placeCamera(bounds, viewport, insets, metrics.scale);
    return { ...home, y: insets.top - bounds.y * metrics.scale };
  }
  const all = fitScale(bounds, viewport, insets);
  const oneAxis =
    arrangement === "year"
      ? fitScale({ ...bounds, width: 1 }, viewport, insets)
      : fitScale({ ...bounds, height: 1 }, viewport, insets);
  const k = clamp(all >= metrics.minHomeScale ? all : Math.min(oneAxis, OVERVIEW_SCALE), metrics.minHomeScale, metrics.scale);
  const home = placeCamera(bounds, viewport, insets, k);
  // Years hang from the ruler.
  return arrangement === "year" ? { ...home, y: insets.top - bounds.y * k } : home;
}

/** Slides get no smaller than 24 px: many years on a phone still have to be moved through. */
const MIN_OVERVIEW_SCALE = 0.12;

/**
 * The table divided so that all slides fit on the screen and are as large as
 * possible: a wider grid, higher columns of years, longer bands.
 */
export function overviewMetrics(input: LayoutInput, viewport: Size, insets: Insets): TableMetrics {
  const { metrics, arrangement } = input;
  const groups = groupImages(input.images, arrangement, input.colors);
  const key = arrangement === "relevance" ? "columns" : arrangement === "year" ? "yearRows" : "bandColumns";
  const [from, to] = arrangement === "year" ? [4, 16] : [metrics[key], 64];
  const scaleFor = (candidate: TableMetrics) =>
    fitScale(placeGroups(groups, { ...input, metrics: candidate }).bounds, viewport, insets);
  let best = metrics;
  // Slides stay where they are unless moving them makes them visibly larger.
  let bestScale = scaleFor(metrics) * 1.08;
  for (let value = from; value <= to; value += 1) {
    const candidate = { ...metrics, [key]: value };
    const scale = scaleFor(candidate);
    if (scale > bestScale + 1e-6) {
      best = candidate;
      bestScale = scale;
    }
  }
  return best;
}

/** The camera from which the whole table is in sight. */
export function overviewCamera(layout: TableLayout, metrics: TableMetrics, viewport: Size, insets: Insets): Camera {
  const { bounds, arrangement } = layout;
  const k = clamp(fitScale(bounds, viewport, insets), MIN_OVERVIEW_SCALE, metrics.scale);
  const camera = placeCamera(bounds, viewport, insets, k);
  // Years hang from the ruler.
  return arrangement === "year" ? { ...camera, y: insets.top - bounds.y * k } : camera;
}

/** The table as it was seen: what lay where, on how big a screen. */
export interface Sight {
  layout: TableLayout;
  metrics: TableMetrics;
  viewport: Size;
  camera: Camera;
}

/**
 * The same arrangement on a screen of another size (a turned phone, a resized
 * window): the slide that was in the middle stays there, as large in relation
 * to a row as before.
 */
export function keepPlace(before: Sight, after: Omit<Sight, "camera">): Camera {
  const middle = { x: before.viewport.width / 2, y: before.viewport.height / 2 };
  const k = (before.camera.k / before.metrics.scale) * after.metrics.scale;
  let nearest: { id: number; x: number; y: number } | null = null;
  let closest = Infinity;
  for (const [id, point] of before.layout.positions) {
    const x = (point.x + SLIDE / 2) * before.camera.k + before.camera.x;
    const y = (point.y + SLIDE / 2) * before.camera.k + before.camera.y;
    const distance = Math.hypot(x - middle.x, y - middle.y);
    if (distance < closest && after.layout.positions.has(id)) {
      closest = distance;
      nearest = { id, x, y };
    }
  }
  const target = nearest && after.layout.positions.get(nearest.id);
  if (!nearest || !target) return { ...before.camera, k };
  return {
    k,
    x: (nearest.x / before.viewport.width) * after.viewport.width - (target.x + SLIDE / 2) * k,
    y: (nearest.y / before.viewport.height) * after.viewport.height - (target.y + SLIDE / 2) * k,
  };
}

export type Direction = "left" | "right" | "up" | "down";

/**
 * The slide an arrow key leads to: the closest one in that direction,
 * preferring the same row or column. Past the end of a row, left and right
 * continue in reading order.
 */
export function neighbour(layout: TableLayout, id: number, direction: Direction): number | null {
  const from = layout.positions.get(id);
  if (!from) return null;
  const horizontal = direction === "left" || direction === "right";
  const sign = direction === "right" || direction === "down" ? 1 : -1;
  let best: number | null = null;
  let bestScore = Infinity;
  for (const [other, point] of layout.positions) {
    const dx = point.x - from.x;
    const dy = point.y - from.y;
    const ahead = (horizontal ? dx : dy) * sign;
    const aside = Math.abs(horizontal ? dy : dx);
    // Left and right stay in the row; up and down may drift to a ragged neighbour.
    if (ahead <= SLIDE / 4 || (horizontal ? aside > SLIDE / 2 : aside > ahead * 2)) continue;
    const score = ahead + aside * 2.5;
    if (score < bestScore) {
      bestScore = score;
      best = other;
    }
  }
  if (best !== null || !horizontal) return best;
  return layout.order[layout.order.indexOf(id) + sign] ?? null;
}
