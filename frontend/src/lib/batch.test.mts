import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiError, NetworkError } from "./api.ts";
import { runEach } from "./batch.ts";

describe("runEach", () => {
  it("goes on after a failure and keeps the first reason", async () => {
    const progress: number[] = [];
    const result = await runEach(
      [1, 2, 3, 4],
      async (item) => {
        if (item % 2 === 0) throw new ApiError(500, `Błąd ${item}`);
      },
      (done) => progress.push(done),
    );
    assert.deepEqual(result, { done: [1, 3], failed: [2, 4], reason: "Błąd 2." });
    assert.deepEqual(progress, [0, 1, 2, 3]);
  });

  it("stops when the server is gone and reports the rest as failed", async () => {
    const tried: number[] = [];
    const result = await runEach([1, 2, 3], async (item) => {
      tried.push(item);
      if (item === 2) throw new NetworkError();
    });
    assert.deepEqual(tried, [1, 2]);
    assert.deepEqual([result.done, result.failed], [[1], [2, 3]]);
  });
});
