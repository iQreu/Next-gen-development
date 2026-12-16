import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Image } from "../../../lib/api.ts";
import { pickStartSlides, samplePages } from "./start-slides.ts";

const image = (id: number, title = `Slajd ${id}`): Image =>
  ({ id, title, thumb_url: `https://example.org/${id}.jpg`, thumb_src: `/api/images/${id}/file` }) as Image;
const page = (from: number, count: number, title?: string) => Array.from({ length: count }, (_, i) => image(from + i, title));

describe("samplePages", () => {
  it("looks at the beginning, the middle and the end", () => {
    assert.deepEqual(samplePages(301, 48), [1, 4, 7]);
    assert.deepEqual(samplePages(60, 48), [1, 2]);
    assert.deepEqual(samplePages(10, 48), [1]);
    assert.deepEqual(samplePages(0, 48), [1]);
  });
});

describe("pickStartSlides", () => {
  it("takes from every page and is stable", () => {
    const pages = [page(1, 40), page(101, 40), page(201, 5)];
    const picked = pickStartSlides(pages, 9);
    assert.equal(picked.length, 9);
    assert.equal(new Set(picked.map((item) => Math.floor(item.id / 100))).size, 3);
    assert.deepEqual(pickStartSlides(pages, 9), picked);
  });

  it("does not repeat a title", () => {
    const same = pickStartSlides([page(1, 20, "Apollo 11"), page(101, 3)], 10);
    assert.equal(same.filter((item) => item.title === "Apollo 11").length, 1);
    assert.equal(same.length, 4);
  });

  it("prefers real titles to catalogue numbers", () => {
    const mixed = [image(1, "ARC-2002-ACD02-0139-003"), image(2, "PIA01973"), image(3, "Saturn at Night"), image(4, "APOLLO 11")];
    assert.deepEqual(
      pickStartSlides([mixed], 4).map((item) => item.id),
      [3, 4, 1, 2],
    );
  });

  it("leaves out images without a thumbnail and copes with an empty library", () => {
    assert.deepEqual(pickStartSlides([[{ ...image(1), thumb_src: null }]], 5), []);
    assert.deepEqual(pickStartSlides([], 5), []);
  });
});
