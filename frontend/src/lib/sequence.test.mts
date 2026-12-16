import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getSequence, neighboursOf, setSequence } from "./sequence.ts";

describe("neighboursOf", () => {
  const ids = [10, 20, 30, 40];

  it("finds both neighbours and the position", () => {
    assert.deepEqual(neighboursOf(ids, 20), { prev: 10, next: 30, index: 1, total: 4 });
  });

  it("has no neighbour past either end", () => {
    assert.equal(neighboursOf(ids, 10).prev, null);
    assert.equal(neighboursOf(ids, 40).next, null);
  });

  it("reports an image from outside the sequence", () => {
    assert.deepEqual(neighboursOf(ids, 99), { prev: null, next: null, index: -1, total: 4 });
  });

  it("skips deleted images but still finds the neighbours of a deleted one", () => {
    assert.deepEqual(neighboursOf(ids, 20, new Set([30])), { prev: 10, next: 40, index: 1, total: 3 });
    assert.deepEqual(neighboursOf(ids, 30, new Set([30])), { prev: 20, next: 40, index: 2, total: 4 });
  });
});

describe("sequence store", () => {
  it("works without sessionStorage (as here, in Node)", () => {
    assert.equal(getSequence(), null);
    setSequence({ kind: "library", label: "Biblioteka", href: "/library", ids: [1, 2] });
    assert.deepEqual(getSequence()?.ids, [1, 2]);
    setSequence(null);
    assert.equal(getSequence(), null);
  });
});
