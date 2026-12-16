import type { Image } from "../../lib/api.ts";
import { centerName } from "../../lib/centers.ts";
import { formatYear } from "../../lib/format.ts";
import type { ImageColor } from "../../lib/oklch.ts";

/** The four ways the same slides can lie on the table. */
export type Arrangement = "relevance" | "year" | "color" | "center";

export const ARRANGEMENTS: readonly { value: Arrangement; label: string }[] = [
  { value: "relevance", label: "Trafność" },
  { value: "year", label: "Rok" },
  { value: "color", label: "Kolor" },
  { value: "center", label: "Ośrodek" },
];

export type SortableImage = Pick<Image, "id" | "date_created" | "center">;

/** `undefined` = not sampled yet, `null` = cannot be sampled. */
export type ColorLookup = ReadonlyMap<number, ImageColor | null>;

export interface SlideGroup {
  key: string;
  label: string;
  /** What the label stands for, e.g. the full name of a centre. */
  note: string | null;
  /** In the order the slides lie. */
  ids: number[];
}

// OKLCH hue where each band begins, in degrees. Red starts after pink.
const HUES: readonly { from: number; key: string; label: string }[] = [
  { from: 12, key: "red", label: "Czerwienie" },
  { from: 42, key: "orange", label: "Pomarańcze i brązy" },
  { from: 80, key: "yellow", label: "Żółcie" },
  { from: 115, key: "green", label: "Zielenie" },
  { from: 168, key: "teal", label: "Turkusy" },
  { from: 225, key: "blue", label: "Błękity" },
  { from: 285, key: "violet", label: "Fiolety" },
  { from: 325, key: "pink", label: "Róże" },
];
const GREY = { key: "grey", label: "Szarości" };
const NO_COLOR = { key: "none", label: "Bez koloru" };
const PENDING = { key: "pending", label: "Przed wczytaniem" };
const COLOR_ORDER = [...HUES, GREY, NO_COLOR, PENDING];

export function colorBand(color: ImageColor | null | undefined): { key: string; label: string } {
  if (color === undefined) return PENDING;
  if (color === null) return NO_COLOR;
  if (color.achromatic) return GREY;
  let band = HUES[HUES.length - 1]; // pink wraps around 0 degrees
  for (const hue of HUES) if (color.hue >= hue.from) band = hue;
  return band;
}

function collect<T extends SortableImage>(images: readonly T[], keyOf: (image: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const image of images) {
    const key = keyOf(image);
    const group = groups.get(key);
    if (group) group.push(image);
    else groups.set(key, [image]);
  }
  return groups;
}

const ids = (images: readonly SortableImage[]) => images.map((image) => image.id);

/**
 * Splits the results into named groups, in the order they lie on the table.
 * Relevance is one unnamed group in NASA's order; inside the other groups the
 * order of relevance decides unless the arrangement has its own.
 */
export function groupImages(
  images: readonly SortableImage[],
  arrangement: Arrangement,
  colors: ColorLookup = new Map(),
): SlideGroup[] {
  if (images.length === 0) return [];
  switch (arrangement) {
    case "relevance":
      return [{ key: "all", label: "", note: null, ids: ids(images) }];

    case "year": {
      const groups = collect(images, (image) => formatYear(image.date_created) ?? "");
      return [...groups]
        .sort(([a], [b]) => (a === "" ? 1 : b === "" ? -1 : Number(a) - Number(b)))
        .map(([year, members]) => ({ key: year || "none", label: year || "Bez daty", note: null, ids: ids(members) }));
    }

    case "color": {
      const groups = collect(images, (image) => colorBand(colors.get(image.id)).key);
      return COLOR_ORDER.filter(({ key }) => groups.has(key)).map(({ key, label }) => {
        const members = groups.get(key) ?? [];
        // Stable sort: equally light photos keep the order of relevance.
        const sorted = [...members].sort(
          (a, b) => (colors.get(b.id)?.lightness ?? 0) - (colors.get(a.id)?.lightness ?? 0),
        );
        return { key, label, note: null, ids: ids(sorted) };
      });
    }

    case "center": {
      const groups = collect(images, (image) => image.center?.trim() ?? "");
      return [...groups]
        .sort(([a, as], [b, bs]) => (a === "" ? 1 : b === "" ? -1 : bs.length - as.length))
        .map(([center, members]) => ({
          key: center || "none",
          label: center || "Bez ośrodka",
          note: centerName(center),
          ids: ids(members),
        }));
    }
  }
}
