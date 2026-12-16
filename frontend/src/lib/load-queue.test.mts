import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createLoadQueue } from "./load-queue.ts";

/** A loader whose jobs finish only when the test says so. */
function controllableLoader() {
  const started: string[] = [];
  const pending = new Map<string, { resolve: () => void; reject: (e: Error) => void }>();
  let running = 0;
  let maxRunning = 0;
  const loader = (url: string) =>
    new Promise<void>((resolve, reject) => {
      started.push(url);
      running += 1;
      maxRunning = Math.max(maxRunning, running);
      pending.set(url, {
        resolve: () => {
          running -= 1;
          resolve();
        },
        reject: (error) => {
          running -= 1;
          reject(error);
        },
      });
    });
  return {
    loader,
    started,
    finish: (url: string) => pending.get(url)?.resolve(),
    fail: (url: string) => pending.get(url)?.reject(new Error(`failed ${url}`)),
    get maxRunning() {
      return maxRunning;
    },
  };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("createLoadQueue", () => {
  it("runs at most `concurrency` jobs at once, in FIFO order", async () => {
    const ctl = controllableLoader();
    const queue = createLoadQueue(ctl.loader, 4);
    const urls = Array.from({ length: 10 }, (_, i) => `img-${i}`);
    const all = Promise.all(urls.map((url) => queue.enqueue(url)));

    assert.deepEqual(ctl.started, urls.slice(0, 4));
    assert.equal(queue.activeCount, 4);
    assert.equal(queue.pendingCount, 6);

    for (const url of urls) {
      ctl.finish(url);
      await tick();
    }
    await all;
    assert.deepEqual(ctl.started, urls);
    assert.equal(ctl.maxRunning, 4);
    assert.equal(queue.activeCount, 0);
  });

  it("drops a queued job when its signal aborts", async () => {
    const ctl = controllableLoader();
    const queue = createLoadQueue(ctl.loader, 1);
    const first = queue.enqueue("a");
    const controller = new AbortController();
    const second = queue.enqueue("b", { signal: controller.signal });
    const third = queue.enqueue("c");

    controller.abort();
    await assert.rejects(second, { name: "AbortError" });
    assert.equal(queue.pendingCount, 1);

    ctl.finish("a");
    await first;
    await tick();
    assert.deepEqual(ctl.started, ["a", "c"]);
    ctl.finish("c");
    await third;
  });

  it("frees the slot at once when a running job aborts and passes the signal to the loader", async () => {
    const signals = new Map<string, AbortSignal | undefined>();
    const loader = (url: string, signal?: AbortSignal) =>
      new Promise<void>((resolve, reject) => {
        signals.set(url, signal);
        // Like the image loader: cancel the work when the signal aborts.
        signal?.addEventListener("abort", () => reject(new Error(`cancelled ${url}`)), { once: true });
        if (url === "detail") resolve();
      });
    const queue = createLoadQueue(loader, 1);
    const controller = new AbortController();
    const thumb = queue.enqueue("thumb", { signal: controller.signal });
    const detail = queue.enqueue("detail", { priority: "high" });
    assert.equal(queue.activeCount, 1);
    assert.deepEqual([...signals.keys()], ["thumb"]);
    assert.equal(signals.get("thumb"), controller.signal);

    controller.abort(); // e.g. the route with the thumbnail was hidden
    await assert.rejects(thumb, { name: "AbortError" });
    await detail; // started without waiting for the cancelled download
    assert.deepEqual([...signals.keys()], ["thumb", "detail"]);
    await tick();
    assert.equal(queue.activeCount, 0);
  });

  it("does not count an aborted job twice when its loader settles later", async () => {
    const ctl = controllableLoader(); // ignores the signal
    const queue = createLoadQueue(ctl.loader, 1);
    const controller = new AbortController();
    const first = queue.enqueue("a", { signal: controller.signal });
    const second = queue.enqueue("b");
    controller.abort();
    await assert.rejects(first, { name: "AbortError" });
    await tick();
    assert.deepEqual(ctl.started, ["a", "b"]);
    assert.equal(queue.activeCount, 1);
    ctl.finish("a"); // late completion of the aborted job must not free b's slot
    await tick();
    assert.equal(queue.activeCount, 1);
    ctl.finish("b");
    await second;
    await tick();
    assert.equal(queue.activeCount, 0);
  });

  it("rejects immediately for an already aborted signal", async () => {
    const ctl = controllableLoader();
    const queue = createLoadQueue(ctl.loader, 2);
    await assert.rejects(queue.enqueue("a", { signal: AbortSignal.abort() }), { name: "AbortError" });
    assert.deepEqual(ctl.started, []);
  });

  it("puts high-priority jobs ahead of waiting ones", async () => {
    const ctl = controllableLoader();
    const queue = createLoadQueue(ctl.loader, 1);
    void queue.enqueue("running");
    void queue.enqueue("thumb-1");
    void queue.enqueue("thumb-2");
    void queue.enqueue("hero", { priority: "high" });
    ctl.finish("running");
    await tick();
    assert.deepEqual(ctl.started, ["running", "hero"]);
  });

  it("starts low-priority jobs only when nothing else waits", async () => {
    const ctl = controllableLoader();
    const queue = createLoadQueue(ctl.loader, 1);
    void queue.enqueue("running");
    void queue.enqueue("background-1", { priority: "low" });
    const controller = new AbortController();
    const dropped = queue.enqueue("background-2", { priority: "low", signal: controller.signal });
    void queue.enqueue("visible");
    assert.equal(queue.pendingCount, 3);
    controller.abort();
    await assert.rejects(dropped, { name: "AbortError" });
    ctl.finish("running");
    await tick();
    ctl.finish("visible");
    await tick();
    assert.deepEqual(ctl.started, ["running", "visible", "background-1"]);
    assert.equal(queue.pendingCount, 0);
  });

  it("propagates loader failures and frees the slot", async () => {
    const ctl = controllableLoader();
    const queue = createLoadQueue(ctl.loader, 1);
    const failing = queue.enqueue("bad");
    const next = queue.enqueue("good");
    ctl.fail("bad");
    await assert.rejects(failing, /failed bad/);
    await tick();
    assert.deepEqual(ctl.started, ["bad", "good"]);
    ctl.finish("good");
    await next;
  });
});
