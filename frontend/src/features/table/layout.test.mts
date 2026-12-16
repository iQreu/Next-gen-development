import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GAP, PITCH, SLIDE, intersects } from "./geometry.ts";
import type { Rect, Size } from "./geometry.ts";
import { colorBand, groupImages } from "./groups.ts";
import type { Arrangement, SortableImage } from "./groups.ts";
import {
  homeCamera,
  keepPlace,
  layoutTable,
  neighbour,
  overviewCamera,
  overviewMetrics,
  slideRect,
  slidesIn,
  tableMetrics,
} from "./layout.ts";
import type { TableLayout } from "./layout.ts";

const desktop = { width: 1440, height: 817 };
const phone = { width: 390, height: 760 };
const metrics = tableMetrics(desktop);
const insets = { top: 24, right: 32, bottom: 120, left: 32 };

const image = (id: number, year: number | null, center: string | null): SortableImage => ({
  id,
  center,
  date_created: year === null ? null : `${year}-06-01T00:00:00Z`,
});
const CENTERS = ["JPL", "GSFC", "JPL", null, "JPL", "MSFC"];
const many = Array.from({ length: 300 }, (_, i) => image(i + 1, i % 17 === 0 ? null : 1990 + ((i * 7) % 23), CENTERS[i % 6]));
const color = (hue: number, lightness: number, achromatic = false) => ({ hue, chroma: 0.1, lightness, achromatic });
const colors = new Map(many.slice(0, 250).map(({ id }) => [id, id % 9 === 0 ? null : color((id * 37) % 360, (id % 10) / 10, id % 4 === 0)]));

const arrange = (images: SortableImage[], arrangement: Arrangement, total: number | null = null) =>
  layoutTable({ images, arrangement, metrics, colors, total });

function rects(layout: TableLayout): Rect[] {
  return layout.order.map((id) => slideRect(layout, id) as Rect);
}

describe("layoutTable", () => {
  for (const arrangement of ["relevance", "year", "color", "center"] as const) {
    it(`${arrangement}: places every slide once, without overlaps, inside the bounds`, () => {
      const layout = arrange(many, arrangement);
      assert.equal(layout.positions.size, many.length);
      assert.deepEqual([...layout.order].sort((a, b) => a - b), many.map(({ id }) => id));
      const all = rects(layout);
      const { bounds } = layout;
      all.forEach((rect, i) => {
        assert.ok(rect.x >= bounds.x && rect.y >= bounds.y);
        assert.ok(rect.x + SLIDE <= bounds.x + bounds.width && rect.y + SLIDE <= bounds.y + bounds.height);
        const grown = { ...rect, width: SLIDE + GAP - 1, height: SLIDE + GAP - 1 };
        for (let j = i + 1; j < all.length; j += 1) assert.ok(!intersects(grown, all[j]), `${i} and ${j} overlap`);
      });
    });

    it(`${arrangement}: survives an empty set`, () => {
      const layout = arrange([], arrangement);
      assert.equal(layout.positions.size, 0);
      assert.ok(Number.isFinite(homeCamera(layout, metrics, desktop, insets).k));
    });
  }

  it("grid: later results never move the ones already on the table", () => {
    const before = arrange(many.slice(0, 24), "relevance", 300);
    const after = arrange(many.slice(0, 72), "relevance", 300);
    for (const [id, point] of before.positions) assert.deepEqual(after.positions.get(id), point);
  });

  it("grid: fewer results than a row make a narrower grid, known from the first slide on", () => {
    assert.equal(arrange(many.slice(0, 1), "relevance", 3).bounds.width, 3 * PITCH - GAP);
    assert.equal(arrange(many.slice(0, 3), "relevance", 3).bounds.width, 3 * PITCH - GAP);
  });

  it("years run from left to right, undated ones last, with a wider break where years are missing", () => {
    const layout = arrange([image(1, 2010, null), image(2, null, null), image(3, 1969, null), image(4, 2011, null)], "year");
    assert.deepEqual(layout.groups.map((group) => group.label), ["1969", "2010", "2011", "Bez daty"]);
    const [a, b, c] = layout.groups.map((group) => group.x);
    assert.ok(b - a > c - b);
  });

  it("a photo added to a year moves only the years after it", () => {
    const base = [image(1, 2000, null), image(2, 2001, null), image(3, 2002, null)];
    const before = arrange(base, "year");
    const after = arrange([...base, ...Array.from({ length: 5 }, (_, i) => image(10 + i, 2001, null))], "year");
    assert.deepEqual(after.positions.get(1), before.positions.get(1));
    assert.deepEqual(after.positions.get(2), before.positions.get(2));
    assert.ok((after.positions.get(3)?.x ?? 0) > (before.positions.get(3)?.x ?? 0));
  });
});

describe("groupImages", () => {
  it("sorts a colour band from light to dark and keeps the unknown apart", () => {
    const images = [1, 2, 3, 4, 5].map((id) => image(id, 2000, "JPL"));
    const lookup = new Map([[1, color(250, 0.2)], [2, color(250, 0.8)], [3, color(0, 0.5, true)], [4, null]] as const);
    const groups = groupImages(images, "color", lookup);
    assert.deepEqual(groups.map(({ key, ids }) => [key, ids]), [
      ["blue", [2, 1]],
      ["grey", [3]],
      ["none", [4]],
      ["pending", [5]],
    ]);
  });

  it("red and pink meet at 12 degrees, across zero", () => {
    assert.equal(colorBand(color(5, 0.5)).key, "pink");
    assert.equal(colorBand(color(350, 0.5)).key, "pink");
    assert.equal(colorBand(color(20, 0.5)).key, "red");
  });

  it("puts the largest centre first and photos without one last", () => {
    const groups = groupImages([image(1, 2000, null), image(2, 2000, "KSC"), image(3, 2000, "JPL"), image(4, 2000, "JPL")], "center");
    assert.deepEqual(groups.map((group) => group.label), ["JPL", "KSC", "Bez ośrodka"]);
  });
});

describe("the view", () => {
  it("has readable slides by default on a desktop and on a phone", () => {
    assert.ok(metrics.columns >= 5 && SLIDE * metrics.scale > 170);
    const small = tableMetrics(phone);
    assert.equal(small.columns, 2);
    assert.ok(SLIDE * small.scale > 150);
  });

  it("shows larger slides on a larger screen", () => {
    const large = tableMetrics({ width: 1920, height: 997 });
    assert.ok(large.columns > metrics.columns && large.scale >= metrics.scale * 0.98);
  });

  for (const arrangement of ["relevance", "year", "color", "center"] as const) {
    it(`overview, ${arrangement}: the whole table fits, with larger slides than in the usual division`, () => {
      // Two decades side by side would be specks on a phone; there the smallest slide decides.
      for (const viewport of arrangement === "year" ? [desktop] : [desktop, phone]) {
        const base = { images: many.slice(0, 120), arrangement, metrics: tableMetrics(viewport), colors };
        const wide = overviewMetrics(base, viewport, insets);
        const layout = layoutTable({ ...base, metrics: wide });
        const camera = overviewCamera(layout, base.metrics, viewport, insets);
        const { bounds } = layout;
        assert.ok(camera.x + bounds.x * camera.k >= insets.left - 0.5);
        assert.ok(camera.y + bounds.y * camera.k >= insets.top - 0.5);
        assert.ok(camera.x + (bounds.x + bounds.width) * camera.k <= viewport.width - insets.right + 0.5);
        assert.ok(camera.y + (bounds.y + bounds.height) * camera.k <= viewport.height - insets.bottom + 0.5);
        const usual = overviewCamera(layoutTable(base), base.metrics, viewport, insets);
        assert.ok(camera.k >= usual.k);
        if (arrangement === "relevance") assert.ok(camera.k > usual.k * 1.2);
      }
    });
  }

  it("grid: keeps room for slides that are on their way", () => {
    const waiting = layoutTable({ images: many.slice(0, 1), arrangement: "relevance", metrics, awaited: 23 });
    assert.equal(waiting.bounds.height, arrange(many.slice(0, 24), "relevance").bounds.height);
  });

  it("finds slides in a rectangle", () => {
    const layout = arrange(many, "relevance");
    assert.deepEqual(slidesIn(layout, { x: 0, y: 0, width: PITCH * 2 - GAP, height: SLIDE }), [1, 2]);

  });

  it("keeps the middle slide in place when the screen changes", () => {
    const sight = (viewport: Size) => {
      const metrics = tableMetrics(viewport);
      return { metrics, viewport, layout: layoutTable({ images: many, arrangement: "relevance", metrics }) };
    };
    const wide = sight({ width: 1440, height: 816 });
    const tall = sight({ width: 390, height: 760 });
    const { x, y } = wide.layout.positions.get(15) as { x: number; y: number };
    const { scale } = wide.metrics;
    const camera = { k: scale, x: 720 - (x + SLIDE / 2) * scale, y: 408 - (y + SLIDE / 2) * scale };
    const kept = keepPlace({ ...wide, camera }, tall);
    const place = tall.layout.positions.get(15) as { x: number; y: number };
    assert.equal(kept.k, tall.metrics.scale);
    assert.ok(Math.abs((place.x + SLIDE / 2) * kept.k + kept.x - 195) < 1e-6);
    assert.ok(Math.abs((place.y + SLIDE / 2) * kept.k + kept.y - 380) < 1e-6);
  });

  it("arrow keys move along rows and columns and wrap at the end of a row", () => {
    const layout = arrange(many, "relevance");
    const { columns } = layout;
    assert.equal(neighbour(layout, 1, "right"), 2);
    assert.equal(neighbour(layout, 1, "down"), 1 + columns);
    assert.equal(neighbour(layout, columns, "right"), columns + 1);
    assert.equal(neighbour(layout, columns + 1, "left"), columns);
    assert.equal(neighbour(layout, 1, "up"), null);
    assert.equal(neighbour(layout, 1, "left"), null);
  });

  it("every slide can be reached with the arrows in every arrangement", () => {
    for (const arrangement of ["relevance", "year", "color", "center"] as const) {
      const layout = arrange(many, arrangement);
      const seen = new Set([layout.order[0]]);
      const queue = [layout.order[0]];
      for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
        for (const direction of ["left", "right", "up", "down"] as const) {
          const next = neighbour(layout, id, direction);
          if (next !== null && !seen.has(next)) {
            seen.add(next);
            queue.push(next);
          }
        }
      }
      assert.equal(seen.size, many.length, arrangement);
    }
  });
});
