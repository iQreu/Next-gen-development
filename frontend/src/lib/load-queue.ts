/**
 * A small FIFO work queue with a concurrency limit. Used to load images one by
 * one (at most `concurrency` at the same time) instead of all at once.
 *
 * Aborting a job removes it from the queue if it has not started yet. If it is
 * already running, its slot is released at once and the job rejects with an
 * AbortError; the loader receives the same signal so it can cancel the work
 * (e.g. stop the download). Hidden routes and images that left the viewport
 * therefore never hold slots that a visible image is waiting for.
 */

export type Loader<T = void> = (url: string, signal?: AbortSignal) => Promise<T>;

export interface EnqueueOptions {
  signal?: AbortSignal;
  /**
   * High-priority jobs jump ahead of the waiting ones (e.g. the projected
   * photo). Low-priority ones start only when nothing else waits (e.g. images
   * that are not on the screen).
   */
  priority?: "high" | "normal" | "low";
}

export interface LoadQueue<T = void> {
  /** Resolves with whatever the loader returned for this URL. */
  enqueue(url: string, options?: EnqueueOptions): Promise<T>;
  readonly activeCount: number;
  readonly pendingCount: number;
}

interface Job<T> {
  url: string;
  signal?: AbortSignal;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
  onAbort?: () => void;
}

export function abortError(): Error {
  const error = new Error("Image load aborted");
  error.name = "AbortError";
  return error;
}

export function createLoadQueue<T = void>(loader: Loader<T>, concurrency = 4): LoadQueue<T> {
  if (concurrency < 1) throw new RangeError("concurrency must be >= 1");
  let active = 0;
  const waiting: Job<T>[] = [];
  const background: Job<T>[] = [];

  const run = (job: Job<T>) => {
    active += 1;
    let finished = false;
    const finish = (settle: () => void) => {
      if (finished) return;
      finished = true;
      job.signal?.removeEventListener("abort", onRunningAbort);
      active -= 1;
      settle();
      pump();
    };
    const onRunningAbort = () => finish(() => job.reject(abortError()));
    job.signal?.addEventListener("abort", onRunningAbort, { once: true });

    let settled: Promise<T>;
    try {
      settled = loader(job.url, job.signal);
    } catch (error) {
      settled = Promise.reject(error);
    }
    settled.then(
      (value) => finish(() => job.resolve(value)),
      (error: unknown) => finish(() => job.reject(error)),
    );
  };

  const pump = () => {
    while (active < concurrency) {
      const job = waiting.shift() ?? background.shift();
      if (!job) return;
      if (job.onAbort) job.signal?.removeEventListener("abort", job.onAbort);
      if (job.signal?.aborted) {
        job.reject(abortError());
        continue;
      }
      run(job);
    }
  };

  return {
    enqueue(url, options = {}) {
      const { signal, priority = "normal" } = options;
      if (signal?.aborted) return Promise.reject(abortError());
      return new Promise<T>((resolve, reject) => {
        const job: Job<T> = { url, signal, resolve, reject };
        const line = priority === "low" ? background : waiting;
        if (signal) {
          job.onAbort = () => {
            const index = line.indexOf(job);
            if (index !== -1) {
              line.splice(index, 1);
              reject(abortError());
            }
          };
          signal.addEventListener("abort", job.onAbort, { once: true });
        }
        if (priority === "high") line.unshift(job);
        else line.push(job);
        pump();
      });
    },
    get activeCount() {
      return active;
    },
    get pendingCount() {
      return waiting.length + background.length;
    },
  };
}
