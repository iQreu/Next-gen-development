import assert from "node:assert/strict";
import { test } from "node:test";
import { INITIAL_SEARCH_STATE, awaitedCount, type SearchState, type StreamedImage } from "./search-stream.ts";

const items = (count: number) => Array.from({ length: count }, () => ({}) as StreamedImage);
const streaming = (state: Partial<SearchState>): SearchState => ({
  ...INITIAL_SEARCH_STATE,
  query: "nebula",
  status: "streaming",
  page: 1,
  ...state,
});
const page = (number: number, startIndex: number) => ({ page: number, startIndex, source: "database" as const });

test("awaitedCount: nothing is expected unless a page is being streamed", () => {
  assert.equal(awaitedCount(INITIAL_SEARCH_STATE), 0);
  assert.equal(awaitedCount(streaming({ status: "done", expected: 24, received: 20 })), 0);
});

test("awaitedCount: a full page until the server says how many there are", () => {
  assert.equal(awaitedCount(streaming({})), 24);
  assert.equal(awaitedCount(streaming({ page: 3, pages: [page(1, 0), page(2, 24)], items: items(48), total: 50 })), 2);
});

test("awaitedCount: goes down with every slide, also with one that was already there", () => {
  const second = { page: 2, pages: [page(1, 0), page(2, 24)], total: 100, expected: 24 };
  assert.equal(awaitedCount(streaming({ ...second, items: items(34), received: 10 })), 14);
  assert.equal(awaitedCount(streaming({ ...second, items: items(33), received: 10 })), 14);
});

test("awaitedCount: a page that is streamed again after a break does not count its slides twice", () => {
  const resumed = { pages: [page(1, 0)], total: 100, expected: 24, items: items(10) };
  assert.equal(awaitedCount(streaming({ ...resumed, received: 0 })), 14);
  assert.equal(awaitedCount(streaming({ ...resumed, received: 12, items: items(12) })), 12);
});
