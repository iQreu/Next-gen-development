import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PENCIL_COUNT, collectionPencil } from "./collection-pencil.ts";

describe("collectionPencil", () => {
  it("is stable per id and cycles through all pencils", () => {
    assert.deepEqual(collectionPencil(9), collectionPencil(9));
    const colors = new Set(Array.from({ length: PENCIL_COUNT }, (_, id) => collectionPencil(id + 1).color));
    assert.equal(colors.size, PENCIL_COUNT);
    assert.equal(collectionPencil(6).index, 0);
  });
});
